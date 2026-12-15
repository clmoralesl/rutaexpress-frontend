import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { obtenerApiUrl } from '../../core/config/config-ejecucion';
import type { EventoAuditoria, PaginaAuditoria } from '../../core/services/auditoria.service';
import type { ServicioCatalogo } from '../../core/services/catalogo.service';
import { Envio, EnviosService } from '../../core/services/envios.service';
import type { KpisResumen } from '../../core/services/reportes.service';

export type KpisDashboard = Pick<
  KpisResumen,
  'totalEnvios' | 'totalActivos' | 'totalEntregados' | 'leadTimePromedioHoras'
>;

function exigirLista<T>(respuesta: T[] | null): T[] {
  if (respuesta === null) return [];
  if (!Array.isArray(respuesta)) throw new Error('Respuesta inesperada del servidor');
  return respuesta;
}

/**
 * Lecturas del Dashboard (issue #25).
 * Consulta directamente el BFF porque los servicios de reportes, catalogo y auditoria
 * reemplazan los errores y las respuestas vacias por datos de contingencia (issue #72).
 * Aqui los errores HTTP siempre se propagan al bloque que los solicito.
 */
@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly enviosService = inject(EnviosService);
  private readonly baseUrl = `${obtenerApiUrl()}/api/bff`;

  /** Devuelve null cuando no hay movimientos en las ultimas 24 horas. */
  obtenerKpis24h(): Observable<KpisDashboard | null> {
    const params = new HttpParams().set('rango', 'ultimas24h');
    return this.http.get<KpisDashboard | null>(`${this.baseUrl}/reportes/kpis`, { params }).pipe(
      map((kpis) => {
        if (kpis === null) return null;
        const cifras = [kpis.totalEnvios, kpis.totalActivos, kpis.totalEntregados];
        if (!cifras.every((cifra) => Number.isFinite(cifra))) {
          throw new Error('Respuesta inesperada del servidor');
        }
        return cifras.some((cifra) => cifra > 0) ? kpis : null;
      })
    );
  }

  listarServiciosActivos(): Observable<ServicioCatalogo[]> {
    return this.http
      .get<ServicioCatalogo[] | null>(`${this.baseUrl}/catalogo/servicios`)
      .pipe(map((servicios) => exigirLista(servicios).filter((servicio) => servicio.activo)));
  }

  listarUltimosEventos(cantidad: number): Observable<EventoAuditoria[]> {
    const params = new HttpParams().set('size', cantidad);
    return this.http
      .get<PaginaAuditoria | null>(`${this.baseUrl}/auditoria/eventos`, { params })
      .pipe(map((pagina) => exigirLista(pagina && pagina.content).slice(0, cantidad)));
  }

  /** El backend no garantiza un orden, por lo que se ordena por fecha de creacion. */
  listarEnvios(orden: 'antiguos' | 'recientes', estado?: string): Observable<Envio[]> {
    const signo = orden === 'antiguos' ? 1 : -1;
    return this.enviosService
      .listar({ estado })
      .pipe(
        map((envios) =>
          [...exigirLista(envios)].sort(
            (a, b) => signo * (Date.parse(a.fechaCreacion) - Date.parse(b.fechaCreacion))
          )
        )
      );
  }
}
