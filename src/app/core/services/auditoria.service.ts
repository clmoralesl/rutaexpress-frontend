import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { obtenerApiUrl } from '../config/config-ejecucion';

export interface EventoAuditoria {
  id: number;
  eventoId: string;
  envioId: number;
  codigoSeguimiento: string;
  estadoAnterior: string | null;
  estadoNuevo: string;
  usuarioEmail: string;
  usuarioRol: string;
  fechaEvento: string;
  fechaRegistro: string;
  detalles: Record<string, unknown>;
}

export interface TimelineEnvio {
  envioId: number;
  codigoSeguimiento: string;
  totalEventos: number;
  timeline: EventoAuditoria[];
}

export interface PaginaAuditoria {
  content: EventoAuditoria[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

export interface FiltrosConsultaAuditoria {
  usuario?: string;
  fechaDesde?: string;
  fechaHasta?: string;
  estadoNuevo?: string;
  page?: number;
  size?: number;
}

/** El servicio de auditoria exige fecha y hora ISO; los filtros de pantalla entregan solo la fecha. */
function completarHora(fecha: string, hora: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? `${fecha}T${hora}` : fecha;
}

@Injectable({
  providedIn: 'root'
})
export class AuditoriaService {

  private readonly baseUrl = `${obtenerApiUrl()}/api/bff/auditoria`;

  constructor(private readonly http: HttpClient) {}

  /**
   * Consulta el flujo paginado de eventos de auditoria con filtros opcionales.
   * La autenticacion HTTP es gestionada por MsalInterceptor.
   */
  listarEventos(filtros?: FiltrosConsultaAuditoria): Observable<PaginaAuditoria> {
    let params = new HttpParams();

    if (filtros) {
      if (filtros.usuario) params = params.set('usuario', filtros.usuario.trim());
      if (filtros.fechaDesde) params = params.set('fechaDesde', completarHora(filtros.fechaDesde, '00:00:00'));
      if (filtros.fechaHasta) params = params.set('fechaHasta', completarHora(filtros.fechaHasta, '23:59:59.999'));
      if (filtros.estadoNuevo && filtros.estadoNuevo !== 'TODOS') params = params.set('estadoNuevo', filtros.estadoNuevo);
      if (filtros.page !== undefined) params = params.set('page', filtros.page.toString());
      if (filtros.size !== undefined) params = params.set('size', filtros.size.toString());
    }

    return this.http.get<PaginaAuditoria>(`${this.baseUrl}/eventos`, { params });
  }

  /**
   * Obtiene la linea de tiempo cronologica inmutable de un envio especifico.
   */
  obtenerTimelinePorEnvio(envioId: number): Observable<TimelineEnvio> {
    return this.http.get<TimelineEnvio>(`${this.baseUrl}/envios/${envioId}`);
  }

  /**
   * Resuelve el envioId asociado a un codigo de seguimiento consultando al servidor.
   * Devuelve null si no hay eventos y propaga los errores HTTP.
   */
  buscarEnvioIdPorCodigo(codigoSeguimiento: string): Observable<number | null> {
    const params = new HttpParams()
      .set('codigoSeguimiento', codigoSeguimiento.trim())
      .set('size', '1');
    return this.http.get<PaginaAuditoria>(`${this.baseUrl}/eventos`, { params }).pipe(
      map(pagina => (pagina?.content?.length ? pagina.content[0].envioId : null))
    );
  }

  /**
   * Obtiene el historial de un envio identificado por el par (envioId, codigoSeguimiento).
   * Los errores HTTP se propagan al componente.
   */
  obtenerTimelinePorEnvioYCodigo(envioId: number, codigoSeguimiento: string): Observable<TimelineEnvio> {
    const params = new HttpParams().set('codigoSeguimiento', codigoSeguimiento.trim());
    return this.http.get<TimelineEnvio>(`${this.baseUrl}/envios/${envioId}`, { params });
  }
}
