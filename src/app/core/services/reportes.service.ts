import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { obtenerApiUrl } from '../config/config-ejecucion';

export type RangoTemporal = 'ultimas24h' | 'ultimos7dias' | 'ultimomes' | 'historico';

export interface VolumenHoraItem {
  hora: string;
  cantidad: number;
}

export interface KpisResumen {
  /** null cuando el periodo no tiene entregas. */
  leadTimePromedioHoras: number | null;
  /** null cuando el periodo no tiene envios cerrados (entregados o cancelados). */
  tasaCumplimiento: number | null;
  totalEnvios: number;
  totalActivos: number;
  totalEntregados: number;
  totalCancelados: number;
  distribucionPorEstado: Record<string, number>;
  volumenPorHora: VolumenHoraItem[];
}

export interface TopServicio {
  servicioNombre: string;
  cantidadEnvios: number;
  porcentajeTotal: number;
}

export interface RendimientoCourier {
  usuarioEmail: string;
  usuarioRol: string;
  totalGestionados: number;
  totalEntregados: number;
  totalCancelados: number;
  tasaEfectividad: number;
}

@Injectable({
  providedIn: 'root'
})
export class ReportesService {

  private readonly baseUrl = `${obtenerApiUrl()}/api/bff/reportes`;

  constructor(private readonly http: HttpClient) {}

  /**
   * Obtiene los KPIs de resumen operacional y volumen horario.
   * La autenticacion HTTP es gestionada por MsalInterceptor y los errores se propagan al componente.
   */
  obtenerKpis(rango: RangoTemporal = 'ultimas24h'): Observable<KpisResumen> {
    const params = new HttpParams().set('rango', rango);

    return this.http.get<KpisResumen>(`${this.baseUrl}/kpis`, { params });
  }

  /**
   * Obtiene el ranking de servicios mas demandados.
   */
  obtenerTopServicios(rango: RangoTemporal = 'ultimos7dias'): Observable<TopServicio[]> {
    const params = new HttpParams().set('rango', rango);

    return this.http.get<TopServicio[]>(`${this.baseUrl}/top-servicios`, { params });
  }

  /**
   * Obtiene el rendimiento y efectividad de entrega por operador / courier.
   */
  obtenerRendimientoCouriers(): Observable<RendimientoCourier[]> {
    return this.http.get<RendimientoCourier[]>(`${this.baseUrl}/rendimiento-couriers`);
  }
}
