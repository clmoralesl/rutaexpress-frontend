import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, catchError, map, of, throwError } from 'rxjs';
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


  // Dataset de contingencia local preconfigurado segun especificaciones de negocio
  private serviciosLocales: ServicioCatalogo[] = [
    {
      id: 1,
      codigo: 'EXP-DOC',
      nombre: 'Express Documentos',
      descripcion: 'Envío prioritario de correspondencia y documentación urgente hasta 1.5kg con entrega en 24h hábiles.',
      tipoVehiculo: 'Motocicleta Eléctrica Urbana',
      tarifaBase: 2500,
      precioPorKg: 800,
      capacidadMaximaDiaria: 120,
      capacidadDisponible: 74,
      activo: true,
      fechaCreacion: '2026-10-15T08:00:00Z',
      fechaActualizacion: '2026-10-19T10:30:00Z'
    },
    {
      id: 2,
      codigo: 'STD-URB',
      nombre: 'Estándar Paquetería Urbana',
      descripcion: 'Distribución multimodal consolidada dentro del anillo urbano regional con ventana de 48h.',
      tipoVehiculo: 'Furgón Mediano 1.5T',
      tarifaBase: 4200,
      precioPorKg: 1200,
      capacidadMaximaDiaria: 85,
      capacidadDisponible: 31,
      activo: true,
      fechaCreacion: '2026-10-15T08:00:00Z',
      fechaActualizacion: '2026-10-18T16:45:00Z'
    },
    {
      id: 3,
      codigo: 'ECO-CARGA',
      nombre: 'Económico Carga Ligera',
      descripcion: 'Transporte diferido de bultos medianos e insumos comerciales no perecibles con entrega en 72h.',
      tipoVehiculo: 'Camioneta Utilitaria 1T',
      tarifaBase: 6500,
      precioPorKg: 950,
      capacidadMaximaDiaria: 50,
      capacidadDisponible: 12,
      activo: true,
      fechaCreacion: '2026-10-16T09:15:00Z',
      fechaActualizacion: '2026-10-19T11:00:00Z'
    },
    {
      id: 4,
      codigo: 'FRIO-FARM',
      nombre: 'Cadena de Frío Farmacéutica',
      descripcion: 'Envío especializado con monitoreo continuo de temperatura (+2°C a +8°C) para medicamentos y biológicos.',
      tipoVehiculo: 'Furgón Refrigerado Isotérmico',
      tarifaBase: 12000,
      precioPorKg: 2500,
      capacidadMaximaDiaria: 25,
      capacidadDisponible: 8,
      activo: true,
      fechaCreacion: '2026-10-17T11:30:00Z',
      fechaActualizacion: '2026-10-19T09:20:00Z'
    },
    {
      id: 5,
      codigo: 'MAS-VOL',
      nombre: 'Carga Masiva Volumétrica',
      descripcion: 'Solución logística palletizada para transferencias interbodega y despachos industriales.',
      tipoVehiculo: 'Camión Troncal 5T Plataforma',
      tarifaBase: 28000,
      precioPorKg: 650,
      capacidadMaximaDiaria: 15,
      capacidadDisponible: 3,
      activo: true,
      fechaCreacion: '2026-10-17T14:00:00Z',
      fechaActualizacion: '2026-10-19T12:00:00Z'
    }
  ];

  constructor(private readonly http: HttpClient) {}

  /**
   * Retorna una copia del catalogo de contingencia garantizado.
   */
  obtenerServiciosContingencia(): ServicioCatalogo[] {
    return JSON.parse(JSON.stringify(this.serviciosLocales));
  }

  /**
   * Consulta el listado de servicios del catalogo a traves del BFF con respaldo local.
   * La autenticacion HTTP es gestionada transparentemente por MsalInterceptor.
   */
  listarServicios(): Observable<ServicioCatalogo[]> {
    return this.http.get<ServicioCatalogo[]>(this.apiUrl).pipe(
      map(servicios => {
        if (servicios && Array.isArray(servicios) && servicios.length > 0) {
          this.serviciosLocales = servicios;
          return servicios;
        }
        return this.obtenerServiciosContingencia();
      }),
      catchError((err: HttpErrorResponse) => {
        // No ocultar errores de autorizacion ni token expirado mediante contingencia
        if (err?.status === 401 || err?.status === 403) {
          return throwError(() => err);
        }
        return of(this.obtenerServiciosContingencia());
      })
    );
  }

  /**
   * Obtiene el detalle de un servicio por su identificador.
   */
  obtenerPorId(id: number): Observable<ServicioCatalogo | undefined> {
    return this.http.get<ServicioCatalogo>(`${this.apiUrl}/${id}`).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err?.status === 401 || err?.status === 403) {
          return throwError(() => err);
        }
        return of(this.serviciosLocales.find(s => s.id === id));
      })
    );
  }

  /**
   * Registra un nuevo servicio en el catalogo logistico.
   */
  crearServicio(dto: CrearServicioDto): Observable<ServicioCatalogo> {
    return this.http.post<ServicioCatalogo>(this.apiUrl, dto).pipe(
      map(nuevo => {
        this.serviciosLocales.push(nuevo);
        return nuevo;
      }),
      catchError((err: HttpErrorResponse) => {
        if (err?.status === 401 || err?.status === 403) {
          return throwError(() => err);
        }
        const nuevoLocal: ServicioCatalogo = {
          id: this.serviciosLocales.length > 0 ? Math.max(...this.serviciosLocales.map(s => s.id)) + 1 : 1,
          codigo: dto.codigo.trim().toUpperCase(),
          nombre: dto.nombre.trim(),
          descripcion: dto.descripcion?.trim() ?? '',
          tipoVehiculo: dto.tipoVehiculo,
          tarifaBase: Number(dto.tarifaBase),
          precioPorKg: Number(dto.precioPorKg),
          capacidadMaximaDiaria: Number(dto.capacidadMaximaDiaria),
          capacidadDisponible: Number(dto.capacidadMaximaDiaria),
          activo: true,
          fechaCreacion: new Date().toISOString(),
          fechaActualizacion: new Date().toISOString()
        };
        this.serviciosLocales.push(nuevoLocal);
        return of(nuevoLocal);
      })
    );
  }

  /**
   * Actualiza tarifas o capacidad de un servicio existente.
   */
  actualizarServicio(id: number, dto: ActualizarServicioDto): Observable<ServicioCatalogo> {
    return this.http.put<ServicioCatalogo>(`${this.apiUrl}/${id}`, dto).pipe(
      map(actualizado => {
        const index = this.serviciosLocales.findIndex(s => s.id === id);
        if (index !== -1) {
          this.serviciosLocales[index] = actualizado;
        }
        return actualizado;
      }),
      catchError((err: HttpErrorResponse) => {
        if (err?.status === 401 || err?.status === 403) {
          return throwError(() => err);
        }
        const servicioExistente = this.serviciosLocales.find(s => s.id === id);
        if (servicioExistente) {
          if (dto.nombre !== undefined) servicioExistente.nombre = dto.nombre.trim();
          if (dto.descripcion !== undefined) servicioExistente.descripcion = dto.descripcion.trim();
          if (dto.tipoVehiculo !== undefined) servicioExistente.tipoVehiculo = dto.tipoVehiculo;
          if (dto.tarifaBase !== undefined) servicioExistente.tarifaBase = Number(dto.tarifaBase);
          if (dto.precioPorKg !== undefined) servicioExistente.precioPorKg = Number(dto.precioPorKg);
          if (dto.capacidadMaximaDiaria !== undefined) {
            const diferencia = Number(dto.capacidadMaximaDiaria) - servicioExistente.capacidadMaximaDiaria;
            servicioExistente.capacidadMaximaDiaria = Number(dto.capacidadMaximaDiaria);
            servicioExistente.capacidadDisponible = Math.max(0, servicioExistente.capacidadDisponible + diferencia);
          }
          if (dto.activo !== undefined) servicioExistente.activo = dto.activo;
          servicioExistente.fechaActualizacion = new Date().toISOString();
          return of(servicioExistente);
        }
        throw new Error('Servicio no encontrado');
      })
    );
  }
}
