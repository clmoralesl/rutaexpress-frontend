import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { obtenerApiUrl } from '../config/config-ejecucion';

export type EstadoSeguimiento = 'CREADO' | 'ACEPTADO' | 'EN_BODEGA' | 'EN_RUTA' | 'ENTREGADO' | 'CANCELADO';

export type TipoErrorSeguimiento = 'NO_ENCONTRADO' | 'CONEXION' | 'CONSULTA';

export class ErrorSeguimiento extends Error {
  constructor(
    public readonly tipo: TipoErrorSeguimiento,
    message: string
  ) {
    super(message);
    this.name = 'ErrorSeguimiento';
  }
}

export interface SucursalOrigenPublica {
  nombre: string;
  direccion: string | null;
  comuna: string | null;
}

export interface EventoSeguimiento {
  estado: EstadoSeguimiento;
  descripcion?: string;
  fecha: string | null;
}

export interface SeguimientoEnvio {
  codigoSeguimiento: string;
  estadoActual: EstadoSeguimiento;
  ciudadOrigen: string;
  ciudadDestino: string;
  fechaEstimadaEntrega: string | null;
  servicioContratado: string | null;
  courierAsignado: string | null;
  pesoKg: number;
  fechaCreacion: string;
  fechaActualizacion: string;
  historial: EventoSeguimiento[];
  sucursalOrigen?: SucursalOrigenPublica | null;
}

@Injectable({
  providedIn: 'root'
})
export class RastreoService {

  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${obtenerApiUrl()}/api/publico/seguimiento`;

  /**
   * Consulta el seguimiento publico y convierte los errores HTTP en mensajes amigables.
   */
  public consultarSeguimiento(codigo: string): Observable<SeguimientoEnvio> {
    const codigoNormalizado = codigo.trim().toUpperCase();
    const url = `${this.baseUrl}/${encodeURIComponent(codigoNormalizado)}`;

    return this.http.get<SeguimientoEnvio>(url).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.status === 404) {
          return throwError(() => new ErrorSeguimiento(
            'NO_ENCONTRADO',
            'No se encontró el envío.'
          ));
        }

        if (error.status === 0) {
          return throwError(() => new ErrorSeguimiento(
            'CONEXION',
            'No fue posible conectar con el servidor de seguimiento.'
          ));
        }

        return throwError(() => new ErrorSeguimiento(
          'CONSULTA',
          'Ocurrió un error al consultar el seguimiento.'
        ));
      })
    );
  }

  /**
   * Consulta el seguimiento publico sin transformar errores HTTP.
   */
  public consultarSeguimientoReal(codigo: string): Observable<SeguimientoEnvio> {
    const codigoNormalizado = codigo.trim().toUpperCase();
    const url = `${this.baseUrl}/${encodeURIComponent(codigoNormalizado)}`;
    return this.http.get<SeguimientoEnvio>(url);
  }
}
