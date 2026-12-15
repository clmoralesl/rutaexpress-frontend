import { PERMISOS } from '../../core/auth/roles';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { Observable, Subscription } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import {
  AuditoriaService,
  EventoAuditoria,
  FiltrosConsultaAuditoria,
  TimelineEnvio
} from '../../core/services/auditoria.service';
import { ErrorVista, describirErrorConsulta } from '../../core/utils/errores-http.util';
import { EmptyStateComponent } from '../../shared/feedback/empty-state.component';
import { NotificationService } from '../../shared/feedback/notification.service';
import { SkeletonComponent } from '../../shared/feedback/skeleton.component';
import { LineaTiempoEnvioComponent } from '../../shared/components/linea-tiempo-envio/linea-tiempo-envio.component';
import { hitosDesdeAuditoria } from '../../shared/components/linea-tiempo-envio/hitos-linea-tiempo';

/**
 * El servicio de auditoria responde 404 con 'mensaje' cuando el envio no tiene historial.
 * Un 404 sin ese cuerpo proviene de la infraestructura (gateway o ruta) y es un fallo.
 */
function esEnvioSinHistorial(err: unknown): boolean {
  return err instanceof HttpErrorResponse && err.status === 404 && typeof err.error?.mensaje === 'string';
}

function describirErrorTimeline(err: unknown): ErrorVista {
  if (err instanceof HttpErrorResponse && err.status === 409) {
    return {
      titulo: 'Historial ambiguo',
      mensaje: 'Este ID está asociado a más de un código de seguimiento. Consulta el envío por su código.'
    };
  }
  return describirErrorConsulta(err);
}

@Component({
  selector: 'app-auditoria',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    SkeletonComponent,
    EmptyStateComponent,
    LineaTiempoEnvioComponent
  ],
  templateUrl: './auditoria.component.html',
  styleUrls: ['./auditoria.component.scss']
})
export class AuditoriaComponent implements OnInit, OnDestroy {

  private static readonly PATRON_CODIGO = /^[A-Za-z0-9-]{1,50}$/;

  // Modo de visualizacion: 'GLOBAL' para el flujo completo paginado, 'ENVIO' para trazabilidad forense
  readonly modoVista = signal<'GLOBAL' | 'ENVIO'>('GLOBAL');

  // Estado del flujo global
  readonly eventos = signal<EventoAuditoria[]>([]);
  readonly hitosGlobales = computed(() => hitosDesdeAuditoria(this.eventos()));
  readonly cargando = signal<boolean>(true);
  readonly errorCarga = signal<ErrorVista | null>(null);

  // Paginacion
  readonly paginaActual = signal<number>(0);
  readonly tamanoPagina = signal<number>(20);
  readonly totalElementos = signal<number>(0);
  readonly totalPaginas = signal<number>(1);

  // Filtros de busqueda
  readonly filtroUsuario = signal<string>('');
  readonly filtroEstadoNuevo = signal<string>('TODOS');
  readonly filtroFechaDesde = signal<string>('');
  readonly filtroFechaHasta = signal<string>('');
  readonly busquedaEnvio = signal<string>('');

  // Estado de vista forense por envio especifico
  readonly timelineEnvio = signal<TimelineEnvio | null>(null);
  readonly hitosForense = computed(() => hitosDesdeAuditoria(this.timelineEnvio()?.timeline));
  readonly envioSeleccionadoId = signal<number | null>(null);
  readonly cargandoTimeline = signal<boolean>(false);
  readonly errorTimeline = signal<ErrorVista | null>(null);

  // La insignia solo afirma "En Linea" tras una respuesta del servidor en la vista activa
  readonly estadoDatos = computed<{ texto: string; enLinea: boolean }>(() => {
    const global = this.modoVista() === 'GLOBAL';
    if (!global && this.envioSeleccionadoId() === null && !this.errorTimeline()) {
      return { texto: 'Sin consulta activa', enLinea: false };
    }
    if (global ? this.cargando() : this.cargandoTimeline()) {
      return { texto: 'Consultando servidor...', enLinea: false };
    }
    if (global ? this.errorCarga() : this.errorTimeline()) {
      return { texto: 'Datos no disponibles', enLinea: false };
    }
    return { texto: 'Oracle Cloud ATP (En Linea)', enLinea: true };
  });

  private consultaEventos?: Subscription;
  private consultaTimeline?: Subscription;
  private busquedaCodigo?: Subscription;
  private repetirConsultaEnvio: (() => void) | null = null;

  // Control de expansion de detalles tecnicos y visor JSON
  readonly detallesExpandidos = signal<Set<number>>(new Set());
  readonly modoJsonCrudo = signal<Set<number>>(new Set());

  // KPIs computados en tiempo real
  readonly totalEventosKPI = computed(() =>
    this.totalElementos() > 0 ? this.totalElementos() : this.eventos().length
  );

  readonly totalEnviosUnicos = computed(() => {
    const ids = new Set(this.eventos().map(e => e.envioId));
    return ids.size;
  });

  readonly totalUsuariosAuditados = computed(() => {
    const usuarios = new Set(this.eventos().map(e => e.usuarioEmail));
    return usuarios.size;
  });

  readonly totalEntregados = computed(() =>
    this.eventos().filter(e => e.estadoNuevo === 'ENTREGADO').length
  );

  readonly totalCancelados = computed(() =>
    this.eventos().filter(e => e.estadoNuevo === 'CANCELADO').length
  );

  constructor(
    private readonly auditoriaService: AuditoriaService,
    readonly authService: AuthService,
    private readonly notificationService: NotificationService,
    private readonly route: ActivatedRoute
  ) {}

  puedeVerFlujoGlobal(): boolean {
    return this.authService.tieneRol(...PERMISOS.AUDITORIA);
  }

  ngOnInit(): void {
    // Verificar si se paso un parametro de ruta :envioId
    this.route.paramMap.subscribe(params => {
      const envioIdParam = params.get('envioId');
      if (envioIdParam) {
        const id = parseInt(envioIdParam, 10);
        if (!isNaN(id)) {
          this.inspeccionarEnvio(id);
          return;
        }
      }
      this.cargarEventos();
    });
  }

  ngOnDestroy(): void {
    this.consultaEventos?.unsubscribe();
    this.cancelarConsultaEnvio();
  }

  /**
   * Carga la lista paginada de eventos aplicando los filtros actuales.
   */
  cargarEventos(pagina: number = 0): void {
    if (!this.puedeVerFlujoGlobal()) {
      this.eventos.set([]);
      this.cargando.set(false);
      return;
    }
    this.consultaEventos?.unsubscribe();
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.paginaActual.set(pagina);

    const filtros: FiltrosConsultaAuditoria = {
      usuario: this.filtroUsuario().trim() || undefined,
      fechaDesde: this.filtroFechaDesde() || undefined,
      fechaHasta: this.filtroFechaHasta() || undefined,
      estadoNuevo: this.filtroEstadoNuevo() !== 'TODOS' ? this.filtroEstadoNuevo() : undefined,
      page: pagina,
      size: this.tamanoPagina()
    };

    this.consultaEventos = this.auditoriaService.listarEventos(filtros).subscribe({
      next: respuesta => {
        this.eventos.set(respuesta?.content ?? []);
        this.totalElementos.set(respuesta?.totalElements ?? 0);
        this.totalPaginas.set(respuesta?.totalPages ?? 0);
        this.cargando.set(false);
      },
      error: (err: unknown) => {
        this.eventos.set([]);
        this.totalElementos.set(0);
        this.totalPaginas.set(0);
        this.errorCarga.set(describirErrorConsulta(err));
        this.cargando.set(false);
      }
    });
  }

  /**
   * Limpia todos los filtros y reinicia la consulta en pagina 0.
   */
  limpiarFiltros(): void {
    this.filtroUsuario.set('');
    this.filtroEstadoNuevo.set('TODOS');
    this.filtroFechaDesde.set('');
    this.filtroFechaHasta.set('');
    this.busquedaEnvio.set('');
    this.cargarEventos(0);
  }

  /**
   * Abre la vista forense. Sin un envio seleccionado espera a que el usuario indique cual consultar.
   */
  abrirInspeccionForense(): void {
    this.modoVista.set('ENVIO');
  }

  /**
   * Cambia a la inspeccion forense de un envio particular.
   */
  inspeccionarEnvio(envioId: number): void {
    this.repetirConsultaEnvio = () => this.inspeccionarEnvio(envioId);
    this.consultarTimeline(envioId, this.auditoriaService.obtenerTimelinePorEnvio(envioId));
  }

  private consultarTimeline(envioId: number, consulta: Observable<TimelineEnvio>): void {
    this.cancelarConsultaEnvio();
    this.modoVista.set('ENVIO');
    this.envioSeleccionadoId.set(envioId);
    this.timelineEnvio.set(null);
    this.errorTimeline.set(null);
    this.cargandoTimeline.set(true);

    this.consultaTimeline = consulta.subscribe({
      next: timeline => {
        this.timelineEnvio.set(timeline);
        this.cargandoTimeline.set(false);
      },
      error: (err: unknown) => {
        if (!esEnvioSinHistorial(err)) this.errorTimeline.set(describirErrorTimeline(err));
        this.cargandoTimeline.set(false);
      }
    });
  }

  /**
   * Repite la ultima consulta de la vista forense con los mismos datos (ID, par ID/codigo o codigo).
   */
  reintentarConsultaEnvio(): void {
    this.repetirConsultaEnvio?.();
  }

  private cancelarConsultaEnvio(): void {
    this.consultaTimeline?.unsubscribe();
    this.busquedaCodigo?.unsubscribe();
    this.cargandoTimeline.set(false);
  }

  /**
   * Retorna a la vista del flujo global de eventos.
   */
  volverAlFlujoGlobal(): void {
    if (!this.puedeVerFlujoGlobal()) {
      this.notificationService.warning('No tienes permisos para acceder a la auditoria global.');
      return;
    }
    this.cancelarConsultaEnvio();
    this.repetirConsultaEnvio = null;
    this.modoVista.set('GLOBAL');
    this.errorTimeline.set(null);
    this.timelineEnvio.set(null);
    this.envioSeleccionadoId.set(null);
    if (this.eventos().length === 0) {
      this.cargarEventos(0);
    }
  }

  /**
   * Cambia a la inspeccion forense de un envio identificandolo por el par (envioId, codigoSeguimiento).
   */
  inspeccionarEnvioPorCodigo(envioId: number, codigoSeguimiento: string): void {
    this.repetirConsultaEnvio = () => this.inspeccionarEnvioPorCodigo(envioId, codigoSeguimiento);
    this.consultarTimeline(
      envioId,
      this.auditoriaService.obtenerTimelinePorEnvioYCodigo(envioId, codigoSeguimiento)
    );
  }

  /**
   * Permite ver la trazabilidad forense de un evento usando el par (envioId, codigoSeguimiento).
   */
  verTrazabilidad(evento: EventoAuditoria): void {
    this.inspeccionarEnvioPorCodigo(evento.envioId, evento.codigoSeguimiento);
  }

  /**
   * Ejecuta busqueda de un envio por ID o codigo de seguimiento consultando al servidor.
   */
  buscarEnvioPorInput(): void {
    const valor = this.busquedaEnvio().trim();
    if (!valor) return;

    // Si es un numero entero, buscar por envioId directamente
    const posibleId = parseInt(valor, 10);
    if (!isNaN(posibleId) && posibleId.toString() === valor) {
      this.inspeccionarEnvio(posibleId);
      return;
    }

    if (!AuditoriaComponent.PATRON_CODIGO.test(valor)) {
      this.notificationService.info('El codigo de seguimiento solo admite letras, digitos y guiones (maximo 50).');
      return;
    }

    this.buscarEnvioPorCodigo(valor);
  }

  private buscarEnvioPorCodigo(codigo: string): void {
    this.busquedaCodigo?.unsubscribe();
    this.busquedaCodigo = this.auditoriaService.buscarEnvioIdPorCodigo(codigo).subscribe({
      next: envioId => {
        if (envioId === null) {
          this.notificationService.info(`No se encontro ningun envio con el codigo o ID: ${codigo}`);
          return;
        }
        this.inspeccionarEnvioPorCodigo(envioId, codigo);
      },
      error: (err: unknown) => this.mostrarErrorBusqueda(err, codigo)
    });
  }

  private mostrarErrorBusqueda(err: unknown, codigo: string): void {
    this.cancelarConsultaEnvio();
    this.repetirConsultaEnvio = () => this.buscarEnvioPorCodigo(codigo);
    this.modoVista.set('ENVIO');
    this.envioSeleccionadoId.set(null);
    this.timelineEnvio.set(null);

    const error = describirErrorConsulta(err);
    const sinPermiso = err instanceof HttpErrorResponse && err.status === 403;
    this.errorTimeline.set(sinPermiso
      ? { ...error, mensaje: 'Su rol no permite buscar por codigo de seguimiento. Use el ID del envio.' }
      : error);
  }

  /**
   * Alterna la visualizacion expandida de metadatos tecnicos de un evento.
   */
  alternarDetalles(eventoId: number): void {
    const actuales = new Set(this.detallesExpandidos());
    if (actuales.has(eventoId)) {
      actuales.delete(eventoId);
    } else {
      actuales.add(eventoId);
    }
    this.detallesExpandidos.set(actuales);
  }

  /**
   * Alterna entre vista estructurada y visor JSON crudo.
   */
  alternarJsonCrudo(eventoId: number): void {
    const actuales = new Set(this.modoJsonCrudo());
    if (actuales.has(eventoId)) {
      actuales.delete(eventoId);
    } else {
      actuales.add(eventoId);
    }
    this.modoJsonCrudo.set(actuales);
  }

  /**
   * Copia texto al portapapeles con confirmacion en pantalla.
   */
  copiarAlPortapapeles(texto: string, mensajeConfirmacion: string): void {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(texto).then(() => {
        this.notificationService.success(mensajeConfirmacion);
      });
    }
  }

  /**
   * Determina la clase CSS para el badge de un estado logistico.
   */
  obtenerClaseEstado(estado: string | null): string {
    if (!estado) return 'estado-inicio';
    switch (estado.toUpperCase()) {
      case 'CREADO':
        return 'estado-creado';
      case 'ACEPTADO':
        return 'estado-aceptado';
      case 'EN_BODEGA':
        return 'estado-en-bodega';
      case 'EN_RUTA':
        return 'estado-en-ruta';
      case 'ENTREGADO':
        return 'estado-entregado';
      case 'CANCELADO':
        return 'estado-cancelado';
      default:
        return 'estado-generico';
    }
  }

  /**
   * Retorna una descripcion legible en espanol de un estado logistico.
   */
  obtenerEtiquetaEstado(estado: string | null): string {
    if (!estado) return 'Inicio';
    switch (estado.toUpperCase()) {
      case 'CREADO':
        return 'Creado';
      case 'ACEPTADO':
        return 'Aceptado';
      case 'EN_BODEGA':
        return 'En Bodega';
      case 'EN_RUTA':
        return 'En Ruta';
      case 'ENTREGADO':
        return 'Entregado';
      case 'CANCELADO':
        return 'Cancelado';
      default:
        return estado;
    }
  }

  /**
   * Formatea un timestamp ISO a formato legible en espanol sin librerias externas.
   */
  formatearFecha(fechaIso: string): string {
    if (!fechaIso) return 'Sin fecha';
    try {
      const d = new Date(fechaIso);
      if (isNaN(d.getTime())) return fechaIso;

      const opciones: Intl.DateTimeFormatOptions = {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      };
      return d.toLocaleDateString('es-CL', opciones);
    } catch {
      return fechaIso;
    }
  }

  /**
   * Valida si el evento contiene detalles tecnicos para mostrar.
   */
  tieneDetalles(evento: EventoAuditoria): boolean {
    return !!evento.detalles && Object.keys(evento.detalles).length > 0;
  }

  /**
   * Transforma los campos del mapa de detalles a pares legibles clave-valor.
   */
  obtenerClavesDetalle(evento: EventoAuditoria): { clave: string; etiqueta: string; valor: string }[] {
    if (!this.tieneDetalles(evento)) return [];

    const etiquetasAmigables: Record<string, string> = {
      pesoKg: 'Peso del envio',
      direccionOrigen: 'Direccion de Origen',
      direccionDestino: 'Direccion de Destino',
      rutRemitente: 'RUT Remitente',
      rutDestinatario: 'RUT Destinatario',
      firmaReceptor: 'Firma de Recepcion',
      tiempoTransitoMinutos: 'Tiempo en Transito (minutos)',
      vehiculoAsignado: 'Vehiculo Asignado',
      patente: 'Patente del Vehiculo',
      conductor: 'Conductor Asignado',
      rutaPlanificada: 'Ruta Planificada',
      ubicacionAlmacen: 'Ubicacion en Bodega',
      operadorTurno: 'Operador de Turno',
      temperaturaControlada: 'Temperatura de Control',
      motivoCancelacion: 'Motivo de Cancelacion',
      solicitante: 'Usuario Solicitante',
      penalidadCobrada: 'Penalidad de Cancelacion',
      notificacionClienteEnviada: 'Notificacion al Cliente'
    };

    return Object.entries(evento.detalles).map(([clave, valor]) => {
      let valorFormateado = String(valor);
      if (typeof valor === 'boolean') {
        valorFormateado = valor ? 'Si' : 'No';
      } else if (clave === 'pesoKg') {
        valorFormateado = `${valor} kg`;
      }
      return {
        clave,
        etiqueta: etiquetasAmigables[clave] || clave,
        valor: valorFormateado
      };
    });
  }

  /**
   * Serializa los detalles a formato JSON con sangria limpia.
   */
  obtenerJsonFormateado(evento: EventoAuditoria): string {
    return JSON.stringify(evento.detalles, null, 2);
  }


  /**
   * Cambia de pagina en la paginacion del flujo global.
   */
  cambiarPagina(nuevaPagina: number): void {
    if (nuevaPagina >= 0 && nuevaPagina < this.totalPaginas()) {
      this.cargarEventos(nuevaPagina);
    }
  }
}
