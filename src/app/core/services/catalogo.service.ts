import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { obtenerApiUrl } from '../config/config-ejecucion';

export interface ServicioCatalogo {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string;
  tipoVehiculo: string;
  tarifaBase: number;
  precioPorKg: number;
  capacidadMaximaDiaria: number;
  capacidadDisponible: number;
  activo: boolean;
  fechaCreacion?: string;
  fechaActualizacion?: string;
}

export interface CrearServicioDto {
  codigo: string;
  nombre: string;
  descripcion?: string;
  tipoVehiculo: string;
  tarifaBase: number;
  precioPorKg: number;
  capacidadMaximaDiaria: number;
}

export interface ActualizarServicioDto {
  nombre?: string;
  descripcion?: string;
  tipoVehiculo?: string;
  tarifaBase?: number;
  precioPorKg?: number;
  capacidadMaximaDiaria?: number;
  activo?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class CatalogoService {

  private readonly apiUrl = `${obtenerApiUrl()}/api/bff/catalogo/servicios`;

  constructor(private readonly http: HttpClient) {}

  /**
   * Consulta el listado de servicios del catalogo a traves del BFF. Una lista vacia es una respuesta valida
   * y los errores HTTP se propagan al componente.
   * La autenticacion HTTP es gestionada transparentemente por MsalInterceptor.
   */
  listarServicios(): Observable<ServicioCatalogo[]> {
    return this.http.get<ServicioCatalogo[]>(this.apiUrl);
  }

  /**
   * Obtiene el detalle de un servicio por su identificador.
   */
  obtenerPorId(id: number): Observable<ServicioCatalogo> {
    return this.http.get<ServicioCatalogo>(`${this.apiUrl}/${id}`);
  }

  /**
   * Registra un nuevo servicio. Solo emite si el servidor responde 2xx; no se reintenta.
   */
  crearServicio(dto: CrearServicioDto): Observable<ServicioCatalogo> {
    return this.http.post<ServicioCatalogo>(this.apiUrl, dto);
  }

  /**
   * Actualiza un servicio existente. Solo emite si el servidor responde 2xx.
   */
  actualizarServicio(id: number, dto: ActualizarServicioDto): Observable<ServicioCatalogo> {
    return this.http.put<ServicioCatalogo>(`${this.apiUrl}/${id}`, dto);
  }
}
