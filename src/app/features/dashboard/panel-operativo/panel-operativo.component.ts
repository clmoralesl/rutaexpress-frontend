import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  untracked
} from '@angular/core';
import { Params, RouterLink } from '@angular/router';

import { PERMISOS, ROLES, normalizarRol } from '../../../core/auth/roles';
import { SesionService } from '../../../core/auth/sesion.service';
import type { EventoAuditoria } from '../../../core/services/auditoria.service';
import type { ServicioCatalogo } from '../../../core/services/catalogo.service';
import { Envio } from '../../../core/services/envios.service';
import { claseEstado, etiquetaEstado } from '../../../core/utils/acciones-envio';
import { SkeletonComponent } from '../../../shared/feedback/skeleton.component';
import { DashboardService, KpisDashboard } from '../dashboard.service';
import { BloqueDatos } from './bloque-datos';

type Rol = (typeof ROLES)[keyof typeof ROLES];

const MAXIMO_FILAS = 5;

interface BloqueEnvios {
  readonly id: string;
  readonly titulo: string;
  readonly descripcion: string;
  readonly vacio: string;
  readonly textoEnlace: string;
  readonly estado?: string;
  readonly datos: BloqueDatos<Envio[]>;
}

interface VistaRol {
  readonly kpis?: BloqueDatos<KpisDashboard | null>;
  readonly capacidad?: BloqueDatos<ServicioCatalogo[]>;
  readonly eventos?: BloqueDatos<EventoAuditoria[]>;
  readonly envios: readonly BloqueEnvios[];
}

interface Acceso {
  readonly texto: string;
  readonly ruta: string;
  readonly fragmento?: string;
  readonly permiso?: readonly string[];
}

const ACCESO_REPORTES: Acceso = { texto: 'Ver reportes', ruta: '/reportes', permiso: PERMISOS.REPORTES };

const ACCESOS: Record<Rol, readonly Acceso[]> = {
  ADMIN: [
    ACCESO_REPORTES,
    { texto: 'Gestionar catálogo', ruta: '/catalogo' },
    { texto: 'Gestionar envíos', ruta: '/envios', permiso: PERMISOS.ENVIOS }
  ],
  DESPACHADOR: [{ texto: 'Gestionar envíos', ruta: '/envios', permiso: PERMISOS.ENVIOS }],
  OPERADOR: [ACCESO_REPORTES],
  AUDITOR: [{ texto: 'Ver auditoría', ruta: '/auditoria', permiso: PERMISOS.AUDITORIA }],
  CLIENTE: [
    { texto: 'Crear envío', ruta: '/envios', permiso: PERMISOS.ENVIOS },
    { texto: 'Ver mis envíos', ruta: '/envios', fragmento: 'titulo-listado', permiso: PERMISOS.ENVIOS },
    { texto: 'Rastrear', ruta: '/rastreo' }
  ]
};

/** Contenido del Dashboard segun el rol activo: pendientes, cifras breves y accesos rapidos. */
@Component({
  selector: 'app-panel-operativo',
  standalone: true,
  imports: [DatePipe, NgTemplateOutlet, RouterLink, SkeletonComponent],
  templateUrl: './panel-operativo.component.html',
  styleUrl: './panel-operativo.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PanelOperativoComponent {
  private readonly sesion = inject(SesionService);
  private readonly dashboard = inject(DashboardService);
  private readonly formatoHoras = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });

  readonly maximoFilas = MAXIMO_FILAS;
  readonly etiquetaEstado = etiquetaEstado;
  readonly claseEstado = claseEstado;

  readonly rol = computed<Rol | null>(() => {
    const activo = normalizarRol(this.sesion.rolActivo());
    return Object.values(ROLES).find((rol) => rol === activo) ?? null;
  });

  readonly accesos = computed<readonly Acceso[]>(() => {
    const rol = this.rol();
    return rol
      ? ACCESOS[rol].filter((acceso) => !acceso.permiso || this.sesion.tieneRol(...acceso.permiso))
      : [];
  });

  readonly vista = computed<VistaRol>(() => this.crearVista(this.rol()));

  constructor() {
    let bloquesActuales: readonly BloqueDatos<unknown>[] = [];
    const cancelarTodos = () => bloquesActuales.forEach((bloque) => bloque.cancelar());

    effect(() => {
      const { kpis, capacidad, eventos, envios } = this.vista();
      untracked(() => {
        cancelarTodos();
        bloquesActuales = [kpis, capacidad, eventos, ...envios.map((bloque) => bloque.datos)].filter(
          (bloque) => bloque !== undefined
        );
        bloquesActuales.forEach((bloque) => bloque.cargar());
      });
    });
    inject(DestroyRef).onDestroy(cancelarTodos);
  }

  formatearLeadTime(horas: number | null): string {
    // El backend informa null cuando ningun envio del periodo ha sido entregado.
    return horas === null ? 'Sin datos' : `${this.formatoHoras.format(horas)} h`;
  }

  parametrosDetalle(bloque: BloqueEnvios, envio: Envio): Params {
    return { ...this.parametrosFiltro(bloque), detalle: envio.codigoSeguimiento };
  }

  parametrosFiltro(bloque: BloqueEnvios): Params {
    return bloque.estado ? { estado: bloque.estado } : {};
  }

  private crearVista(rol: Rol | null): VistaRol {
    switch (rol) {
      case ROLES.ADMIN:
        return {
          kpis: this.crearBloqueKpis(),
          capacidad: new BloqueDatos(() => this.dashboard.listarServiciosActivos()),
          envios: []
        };
      case ROLES.DESPACHADOR:
        return {
          envios: [
            this.crearPendientes(
              'CREADO',
              'Por aceptar',
              'Envíos creados que esperan su aceptación.',
              'No hay envíos por aceptar.'
            ),
            this.crearPendientes(
              'EN_BODEGA',
              'En bodega',
              'Envíos listos para despachar a ruta.',
              'No hay envíos en bodega.'
            ),
            this.crearEnRuta()
          ]
        };
      case ROLES.OPERADOR:
        return {
          kpis: this.crearBloqueKpis(),
          envios: [
            this.crearPendientes(
              'EN_BODEGA',
              'En bodega',
              'Verifica que cada envío tenga su etiqueta de despacho.',
              'No hay envíos en bodega.'
            ),
            this.crearEnRuta()
          ]
        };
      case ROLES.AUDITOR:
        return {
          eventos: new BloqueDatos(() => this.dashboard.listarUltimosEventos(MAXIMO_FILAS)),
          envios: []
        };
      case ROLES.CLIENTE: {
        // Con un rol de personal adicional, el backend devuelve los envios de toda la red.
        const soloPropios = !this.sesion.tieneRol(ROLES.ADMIN, ROLES.DESPACHADOR, ROLES.OPERADOR);
        return {
          envios: [
            {
              id: 'ultimos',
              titulo: soloPropios ? 'Mis últimos envíos' : 'Últimos envíos',
              descripcion: 'Los envíos más recientes y su estado actual.',
              vacio: soloPropios ? 'Aún no tienes envíos registrados.' : 'No hay envíos registrados.',
              textoEnlace: 'Ver todos los envíos',
              datos: new BloqueDatos(() => this.dashboard.listarEnvios('recientes'))
            }
          ]
        };
      }
      default:
        return { envios: [] };
    }
  }

  private crearBloqueKpis(): BloqueDatos<KpisDashboard | null> {
    return new BloqueDatos(() => this.dashboard.obtenerKpis24h());
  }

  private crearEnRuta(): BloqueEnvios {
    return this.crearPendientes(
      'EN_RUTA',
      'En ruta',
      'Envíos en camino a su destino.',
      'No hay envíos en ruta.'
    );
  }

  private crearPendientes(
    estado: string,
    titulo: string,
    descripcion: string,
    vacio: string
  ): BloqueEnvios {
    return {
      id: estado.toLowerCase(),
      titulo,
      descripcion,
      vacio,
      textoEnlace: `Ver envíos: ${titulo.toLowerCase()}`,
      estado,
      datos: new BloqueDatos(() => this.dashboard.listarEnvios('antiguos', estado))
    };
  }
}
