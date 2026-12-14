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


  // Catalogo de contingencia inicial para ejecucion resiliente offline o en entornos de prueba
  private serviciosLocales: ServicioCatalogo[] = [
    {
      id: 1,
      codigo: 'EXPRESS-24H',
      nombre: 'Envio Express 24 Horas',
      descripcion: 'Entrega garantizada en menos de 24 horas habiles en radio urbano metropolitano.',
      tipoVehiculo: 'FURGON',
      tarifaBase: 5000,
      precioPorKg: 1200,
      capacidadMaximaDiaria: 100,
      capacidadDisponible: 99,
      activo: true,
      fechaCreacion: '2026-10-19T04:41:50',
      fechaActualizacion: '2026-10-19T04:41:54'
    },
    {
      id: 2,
      codigo: 'ESTANDAR',
      nombre: 'Envio Estandar 48-72 Horas',
      descripcion: 'Distribucion economica para encomiendas no urgentes con cobertura interurbana.',
      tipoVehiculo: 'FURGON',
      tarifaBase: 2490,
      precioPorKg: 490,
      capacidadMaximaDiaria: 120,
      capacidadDisponible: 120,
      activo: true,
      fechaCreacion: '2026-10-20T01:41:02',
      fechaActualizacion: '2026-10-20T01:41:02'
    },
    {
      id: 3,
      codigo: 'MISMO_DIA',
      nombre: 'Entrega Mismo Dia (Same Day)',
      descripcion: 'Despacho prioritario para compras realizadas antes de las 13:00 horas.',
      tipoVehiculo: 'MOTO',
      tarifaBase: 5490,
      precioPorKg: 1190,
      capacidadMaximaDiaria: 30,
      capacidadDisponible: 30,
      activo: true,
      fechaCreacion: '2026-10-20T01:41:12',
      fechaActualizacion: '2026-10-20T01:41:12'
    },
    {
      id: 4,
      codigo: 'CARGA_PESADA',
      nombre: 'Transporte de Carga Pesada y Paletizada',
      descripcion: 'Transporte especializado para bultos mayores a 30 kg o mercaderia volumetrica.',
      tipoVehiculo: 'CAMION',
      tarifaBase: 14990,
      precioPorKg: 350,
      capacidadMaximaDiaria: 15,
      capacidadDisponible: 15,
      activo: true,
      fechaCreacion: '2026-10-20T01:41:12',
      fechaActualizacion: '2026-10-20T01:41:12'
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
