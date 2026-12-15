import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { AuditoriaComponent } from './auditoria.component';
import {
  AuditoriaService,
  EventoAuditoria,
  PaginaAuditoria,
  TimelineEnvio
} from '../../core/services/auditoria.service';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../shared/feedback/notification.service';

describe('AuditoriaComponent', () => {
  let component: AuditoriaComponent;
  let fixture: ComponentFixture<AuditoriaComponent>;
  let auditoriaService: jasmine.SpyObj<AuditoriaService>;
  let authService: jasmine.SpyObj<AuthService>;
  let notificationService: jasmine.SpyObj<NotificationService>;

  const mockEventos: EventoAuditoria[] = [
    {
      id: 101,
      eventoId: 'uuid-101',
      envioId: 4,
      codigoSeguimiento: 'RE-LIVE-001',
      estadoAnterior: 'EN_RUTA',
      estadoNuevo: 'ENTREGADO',
      usuarioEmail: 'courier_santiago@rutaexpress.cl',
      usuarioRol: 'COURIER',
      fechaEvento: '2026-10-18T21:52:18',
      fechaRegistro: '2026-10-20T02:37:31',
      detalles: {
        pesoKg: 3.5,
        firmaReceptor: 'Constanza Morales',
        tiempoTransitoMinutos: 45
      }
    },
    {
      id: 102,
      eventoId: 'uuid-102',
      envioId: 4,
      codigoSeguimiento: 'RE-LIVE-001',
      estadoAnterior: 'EN_BODEGA',
      estadoNuevo: 'EN_RUTA',
      usuarioEmail: 'despachador1@rutaexpress.cl',
      usuarioRol: 'DESPACHADOR',
      fechaEvento: '2026-10-18T18:30:00',
      fechaRegistro: '2026-10-20T02:37:31',
      detalles: {
        vehiculoAsignado: 'FURGON-04',
        conductor: 'Mario Silva'
      }
    },
    {
      id: 103,
      eventoId: 'uuid-103',
      envioId: 5,
      codigoSeguimiento: 'RE-LIVE-002',
      estadoAnterior: 'CREADO',
      estadoNuevo: 'CANCELADO',
      usuarioEmail: 'supervisor@rutaexpress.cl',
      usuarioRol: 'ADMIN',
      fechaEvento: '2026-10-18T12:00:00',
      fechaRegistro: '2026-10-20T02:37:31',
      detalles: {
        motivoCancelacion: 'Cancelado por solicitud del cliente',
        penalidadCobrada: false
      }
    }
  ];

  const mockPagina: PaginaAuditoria = {
    content: mockEventos,
    totalElements: 3,
    totalPages: 1,
    size: 20,
    number: 0
  };

  const mockTimelineEnvio4: TimelineEnvio = {
    envioId: 4,
    codigoSeguimiento: 'RE-LIVE-001',
    totalEventos: 2,
    timeline: [mockEventos[1], mockEventos[0]]
  };

  beforeEach(async () => {
    const audSpy = jasmine.createSpyObj('AuditoriaService', [
      'listarEventos',
      'obtenerTimelinePorEnvio',
      'buscarEnvioIdPorCodigo',
      'obtenerTimelinePorEnvioYCodigo'
    ]);

    audSpy.listarEventos.and.returnValue(of(mockPagina));
    audSpy.obtenerTimelinePorEnvio.and.returnValue(of(mockTimelineEnvio4));
    audSpy.buscarEnvioIdPorCodigo.and.returnValue(of(4));
    audSpy.obtenerTimelinePorEnvioYCodigo.and.returnValue(of(mockTimelineEnvio4));

    const authSpy = jasmine.createSpyObj('AuthService', ['tieneRol', 'obtenerRolActivo']);
    authSpy.tieneRol.and.returnValue(true);
    authSpy.obtenerRolActivo.and.returnValue('ROLE_ADMIN');

    const notifSpy = jasmine.createSpyObj('NotificationService', ['success', 'warning', 'error', 'info', 'dismiss']);
    (notifSpy as any).messages = signal([]);

    await TestBed.configureTestingModule({
      imports: [AuditoriaComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuditoriaService, useValue: audSpy },
        { provide: AuthService, useValue: authSpy },
        { provide: NotificationService, useValue: notifSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({}))
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AuditoriaComponent);
    component = fixture.componentInstance;
    auditoriaService = TestBed.inject(AuditoriaService) as jasmine.SpyObj<AuditoriaService>;
    authService = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    notificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    fixture.detectChanges();
  });

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const insignia = () =>
    (fixture.nativeElement as HTMLElement).querySelector('.origen-datos-badge')?.textContent ?? '';
  const botonReintentar = () =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('app-empty-state button');
  const titulos: Record<number, string> = {
    0: 'Sin conexión', 401: 'Sesión expirada', 403: 'Acceso restringido', 500: 'Servidor no disponible'
  };

  it('debe inicializarse correctamente el componente de auditoria', () => {
    expect(component).toBeTruthy();
    expect(component.modoVista()).toBe('GLOBAL');
  });

  it('debe cargar los eventos globales al inicio y calcular KPIs', () => {
    expect(auditoriaService.listarEventos).toHaveBeenCalled();
    expect(component.eventos().length).toBe(3);
    expect(component.totalElementos()).toBe(3);
    expect(insignia()).toContain('En Linea');

    // Validar KPIs
    expect(component.totalEventosKPI()).toBe(3);
    expect(component.totalEnviosUnicos()).toBe(2); // envios 4 y 5
    expect(component.totalUsuariosAuditados()).toBe(3); // 3 operadores distintos
    expect(component.totalEntregados()).toBe(1);
    expect(component.totalCancelados()).toBe(1);
  });

  it('debe aplicar filtros y consultar eventos al invocar cargarEventos', () => {
    component.filtroUsuario.set('courier');
    component.filtroEstadoNuevo.set('ENTREGADO');
    component.filtroFechaDesde.set('2026-10-18');
    component.filtroFechaHasta.set('2026-10-19');

    component.cargarEventos(0);

    expect(auditoriaService.listarEventos).toHaveBeenCalledWith({
      usuario: 'courier',
      fechaDesde: '2026-10-18',
      fechaHasta: '2026-10-19',
      estadoNuevo: 'ENTREGADO',
      page: 0,
      size: 20
    });
  });

  it('debe restablecer filtros a sus valores predeterminados con limpiarFiltros', () => {
    component.filtroUsuario.set('admin');
    component.filtroEstadoNuevo.set('CANCELADO');
    component.busquedaEnvio.set('RE-LIVE-001');

    component.limpiarFiltros();

    expect(component.filtroUsuario()).toBe('');
    expect(component.filtroEstadoNuevo()).toBe('TODOS');
    expect(component.busquedaEnvio()).toBe('');
    expect(component.paginaActual()).toBe(0);
  });

  it('debe conmutar a la vista forense al inspeccionar un envio especifico', () => {
    component.inspeccionarEnvio(4);

    expect(component.modoVista()).toBe('ENVIO');
    expect(component.envioSeleccionadoId()).toBe(4);
    expect(auditoriaService.obtenerTimelinePorEnvio).toHaveBeenCalledWith(4);
    expect(component.timelineEnvio()).toEqual(mockTimelineEnvio4);
  });

  it('debe volver a la vista de flujo global con volverAlFlujoGlobal', () => {
    component.inspeccionarEnvio(4);
    expect(component.modoVista()).toBe('ENVIO');

    component.volverAlFlujoGlobal();
    expect(component.modoVista()).toBe('GLOBAL');
    expect(component.timelineEnvio()).toBeNull();
    expect(component.envioSeleccionadoId()).toBeNull();
  });

  it('debe buscar envio por ID numerico en buscarEnvioPorInput', () => {
    component.busquedaEnvio.set('4');
    component.buscarEnvioPorInput();

    expect(component.modoVista()).toBe('ENVIO');
    expect(component.envioSeleccionadoId()).toBe(4);
  });

  it('debe buscar envio por codigo de seguimiento en buscarEnvioPorInput', () => {
    component.busquedaEnvio.set('RE-LIVE-001');
    component.buscarEnvioPorInput();

    expect(component.modoVista()).toBe('ENVIO');
    expect(component.envioSeleccionadoId()).toBe(4);
  });

  it('debe alternar la expansion de detalles tecnicos con alternarDetalles', () => {
    expect(component.detallesExpandidos().has(101)).toBeFalse();

    component.alternarDetalles(101);
    expect(component.detallesExpandidos().has(101)).toBeTrue();

    component.alternarDetalles(101);
    expect(component.detallesExpandidos().has(101)).toBeFalse();
  });

  it('debe alternar el modo JSON crudo con alternarJsonCrudo', () => {
    expect(component.modoJsonCrudo().has(101)).toBeFalse();

    component.alternarJsonCrudo(101);
    expect(component.modoJsonCrudo().has(101)).toBeTrue();

    component.alternarJsonCrudo(101);
    expect(component.modoJsonCrudo().has(101)).toBeFalse();
  });

  it('debe formatear claves de detalle a pares legibles', () => {
    const claves = component.obtenerClavesDetalle(mockEventos[0]);
    expect(claves.length).toBe(3);

    const pesoItem = claves.find(c => c.clave === 'pesoKg');
    expect(pesoItem?.etiqueta).toBe('Peso del envio');
    expect(pesoItem?.valor).toBe('3.5 kg');

    const firmaItem = claves.find(c => c.clave === 'firmaReceptor');
    expect(firmaItem?.etiqueta).toBe('Firma de Recepcion');
    expect(firmaItem?.valor).toBe('Constanza Morales');
  });

  it('debe mapear estados a sus clases CSS correspondientes', () => {
    expect(component.obtenerClaseEstado(null)).toBe('estado-inicio');
    expect(component.obtenerClaseEstado('CREADO')).toBe('estado-creado');
    expect(component.obtenerClaseEstado('ACEPTADO')).toBe('estado-aceptado');
    expect(component.obtenerClaseEstado('EN_BODEGA')).toBe('estado-en-bodega');
    expect(component.obtenerClaseEstado('EN_RUTA')).toBe('estado-en-ruta');
    expect(component.obtenerClaseEstado('ENTREGADO')).toBe('estado-entregado');
    expect(component.obtenerClaseEstado('CANCELADO')).toBe('estado-cancelado');
  });

  it('debe mapear estados a sus etiquetas descriptivas en espanol', () => {
    expect(component.obtenerEtiquetaEstado(null)).toBe('Inicio');
    expect(component.obtenerEtiquetaEstado('CREADO')).toBe('Creado');
    expect(component.obtenerEtiquetaEstado('ENTREGADO')).toBe('Entregado');
    expect(component.obtenerEtiquetaEstado('CANCELADO')).toBe('Cancelado');
  });

  it('debe permitir cambiar de pagina dentro del rango valido', () => {
    component.totalPaginas.set(3);
    component.cambiarPagina(1);
    expect(component.paginaActual()).toBe(1);
  });

  it('muestra un resultado sin coincidencias como vacio, no como error', () => {
    auditoriaService.listarEventos.and.returnValue(
      of({ content: [], totalElements: 0, totalPages: 0, size: 20, number: 0 })
    );
    component.cargarEventos(0);
    fixture.detectChanges();

    expect(component.eventos()).toEqual([]);
    expect(texto()).toContain('Sin eventos de auditoria');
    expect(botonReintentar()).toBeNull();
    expect(insignia()).toContain('En Linea');
  });

  for (const status of [0, 401, 403, 500]) {
    it(`flujo global: muestra el error ${status} diferenciado y reintenta la misma pagina`, () => {
      auditoriaService.listarEventos.and.returnValue(throwError(() => new HttpErrorResponse({ status })));
      component.cargarEventos(2);
      fixture.detectChanges();

      expect(component.eventos()).toEqual([]);
      expect(texto()).toContain(titulos[status]);
      expect(texto()).not.toContain('Sin eventos de auditoria');
      expect(insignia()).not.toContain('En Linea');
      expect(fixture.nativeElement.querySelector('.grid-resumen')).toBeNull();

      auditoriaService.listarEventos.and.returnValue(of(mockPagina));
      botonReintentar()!.click();
      fixture.detectChanges();
      expect(auditoriaService.listarEventos.calls.mostRecent().args[0]?.page).toBe(2);
      expect(component.eventos().length).toBe(3);
    });

    it(`timeline: muestra el error ${status} diferenciado y permite reintentar`, () => {
      auditoriaService.obtenerTimelinePorEnvio.and.returnValue(
        throwError(() => new HttpErrorResponse({ status }))
      );
      component.inspeccionarEnvio(4);
      fixture.detectChanges();

      expect(component.timelineEnvio()).toBeNull();
      expect(component.cargandoTimeline()).toBeFalse();
      expect(texto()).toContain(titulos[status]);
      expect(insignia()).not.toContain('En Linea');

      auditoriaService.obtenerTimelinePorEnvio.and.returnValue(of(mockTimelineEnvio4));
      botonReintentar()!.click();
      fixture.detectChanges();
      expect(component.timelineEnvio()).toEqual(mockTimelineEnvio4);
    });
  }

  it('timeline: trata el 404 como envio sin historial', () => {
    auditoriaService.obtenerTimelinePorEnvio.and.returnValue(
      throwError(() => new HttpErrorResponse({
        status: 404, error: { error: 'Recurso No Encontrado', mensaje: 'No se encontro historial' }
      }))
    );
    component.inspeccionarEnvio(999);
    fixture.detectChanges();

    expect(component.errorTimeline()).toBeNull();
    expect(texto()).toContain('Sin historial de eventos');
    expect(botonReintentar()).toBeNull();
  });

  it('un 404 de infraestructura no se presenta como ausencia de historial', () => {
    const error = new HttpErrorResponse({ status: 404, error: { message: 'Not Found' } });
    auditoriaService.obtenerTimelinePorEnvio.and.returnValue(throwError(() => error));
    component.inspeccionarEnvio(4);
    fixture.detectChanges();
    expect(texto()).toContain('Error al consultar');
    expect(texto()).not.toContain('Sin historial de eventos');

    auditoriaService.buscarEnvioIdPorCodigo.and.returnValue(throwError(() => error));
    component.busquedaEnvio.set('RE-LIVE-001');
    component.buscarEnvioPorInput();
    expect(component.errorTimeline()?.titulo).toBe('Error al consultar');
    expect(notificationService.info).not.toHaveBeenCalled();
  });

  it('timeline: un 409 orienta a consultar por codigo de seguimiento', () => {
    auditoriaService.obtenerTimelinePorEnvio.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 409 }))
    );
    component.inspeccionarEnvio(4);
    fixture.detectChanges();
    expect(texto()).toContain('Historial ambiguo');
  });

  it('reintentar conserva el par envio/codigo', () => {
    auditoriaService.obtenerTimelinePorEnvioYCodigo.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 500 }))
    );
    component.verTrazabilidad(mockEventos[0]);
    component.reintentarConsultaEnvio();

    expect(auditoriaService.obtenerTimelinePorEnvioYCodigo).toHaveBeenCalledTimes(2);
    expect(auditoriaService.obtenerTimelinePorEnvioYCodigo.calls.mostRecent().args).toEqual([4, 'RE-LIVE-001']);
    expect(auditoriaService.obtenerTimelinePorEnvio).not.toHaveBeenCalled();
  });

  it('abrir la inspeccion sin envio seleccionado no consulta un envio por defecto', () => {
    component.abrirInspeccionForense();
    fixture.detectChanges();

    expect(auditoriaService.obtenerTimelinePorEnvio).not.toHaveBeenCalled();
    expect(texto()).toContain('Selecciona un envío');
    expect(insignia()).not.toContain('En Linea');
  });

  it('descarta la respuesta tardia de otro envio', () => {
    const lenta = new Subject<TimelineEnvio>();
    auditoriaService.obtenerTimelinePorEnvio.and.returnValue(lenta);
    component.inspeccionarEnvio(5);
    auditoriaService.obtenerTimelinePorEnvio.and.returnValue(of(mockTimelineEnvio4));
    component.inspeccionarEnvio(4);
    lenta.next({ ...mockTimelineEnvio4, envioId: 5 });

    expect(component.timelineEnvio()?.envioId).toBe(4);
  });

  it('C24: busca por codigo en el servidor y consulta el historial por par', () => {
    auditoriaService.buscarEnvioIdPorCodigo.and.returnValue(of(4));
    auditoriaService.obtenerTimelinePorEnvioYCodigo.and.returnValue(of(mockTimelineEnvio4));

    component.busquedaEnvio.set('RTX-2026-000004');
    component.buscarEnvioPorInput();

    expect(auditoriaService.buscarEnvioIdPorCodigo).toHaveBeenCalledWith('RTX-2026-000004');
    expect(auditoriaService.obtenerTimelinePorEnvioYCodigo).toHaveBeenCalledWith(4, 'RTX-2026-000004');
    expect(component.timelineEnvio()).toEqual(mockTimelineEnvio4);
    expect(component.modoVista()).toBe('ENVIO');
  });

  it('C25: codigo inexistente notifica sin inventar historial', () => {
    auditoriaService.buscarEnvioIdPorCodigo.and.returnValue(of(null));

    component.busquedaEnvio.set('INEXISTENTE-123');
    component.buscarEnvioPorInput();

    expect(auditoriaService.buscarEnvioIdPorCodigo).toHaveBeenCalledWith('INEXISTENTE-123');
    expect(notificationService.info).toHaveBeenCalledWith('No se encontro ningun envio con el codigo o ID: INEXISTENTE-123');
    expect(component.timelineEnvio()).toBeNull();
  });

  for (const status of [0, 401, 500]) {
    it(`C26: la busqueda por codigo muestra el error ${status} y reintenta el mismo codigo`, () => {
      auditoriaService.buscarEnvioIdPorCodigo.and.returnValue(
        throwError(() => new HttpErrorResponse({ status }))
      );
      component.busquedaEnvio.set('RE-LIVE-001');
      component.buscarEnvioPorInput();
      fixture.detectChanges();

      expect(auditoriaService.obtenerTimelinePorEnvio).not.toHaveBeenCalled();
      expect(texto()).toContain(titulos[status]);

      component.busquedaEnvio.set('OTRO');
      auditoriaService.buscarEnvioIdPorCodigo.and.returnValue(of(4));
      botonReintentar()!.click();
      expect(auditoriaService.buscarEnvioIdPorCodigo.calls.mostRecent().args).toEqual(['RE-LIVE-001']);
      expect(component.timelineEnvio()).toEqual(mockTimelineEnvio4);
      expect(component.errorTimeline()).toBeNull();
    });
  }

  it('AJ5: servidor con error 403 informa la restriccion de rol para busqueda por codigo', () => {
    auditoriaService.buscarEnvioIdPorCodigo.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 403 }))
    );
    component.busquedaEnvio.set('RTX-2026-000004');
    component.buscarEnvioPorInput();
    fixture.detectChanges();

    expect(texto()).toContain('Acceso restringido');
    expect(texto()).toContain('Su rol no permite buscar por codigo de seguimiento. Use el ID del envio.');
  });

  it('C27: entrada numerica inspecciona por id', () => {
    component.busquedaEnvio.set('4');
    component.buscarEnvioPorInput();

    expect(auditoriaService.obtenerTimelinePorEnvio).toHaveBeenCalledWith(4);
    expect(auditoriaService.buscarEnvioIdPorCodigo).not.toHaveBeenCalled();
  });

  it('C28: muestra el codigo de seguimiento en el encabezado del historial', () => {
    component.timelineEnvio.set(mockTimelineEnvio4);
    component.modoVista.set('ENVIO');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const codigoElem = compiled.querySelector('h2.codigo-envio-forense');
    expect(codigoElem?.textContent?.trim()).toBe('RE-LIVE-001');
  });

  it('verTrazabilidad consulta siempre por el par envio/codigo', () => {
    component.verTrazabilidad(mockEventos[0]);

    expect(auditoriaService.obtenerTimelinePorEnvioYCodigo).toHaveBeenCalledWith(4, 'RE-LIVE-001');
    expect(auditoriaService.obtenerTimelinePorEnvio).not.toHaveBeenCalled();
  });

  it('regresionFlujoGlobalMuestraCodigoYResponsable', () => {
    fixture.detectChanges();
    const articulos = fixture.nativeElement.querySelectorAll('.item-timeline');
    expect(articulos.length).toBe(component.eventos().length);
    const primerTexto = articulos[0].textContent as string;
    expect(primerTexto).toContain(component.eventos()[0].codigoSeguimiento);
    expect(primerTexto).toContain(component.eventos()[0].usuarioEmail);
  });

  it('regresionForenseMuestraPasosUuidYDetalles', () => {
    component.inspeccionarEnvio(4);
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain(`Paso 1 de ${component.timelineEnvio()!.totalEventos}`);
    expect(texto).toContain(component.timelineEnvio()!.timeline[0].eventoId);
    const primerEvento = component.timelineEnvio()!.timeline[0];
    const primerDetalle = component.obtenerClavesDetalle(primerEvento)[0];
    expect(texto).toContain(primerDetalle.etiqueta);
  });

  // ISSUE70_PERMISOS_PARCIALES
  for (const rol of ['OPERADOR', 'DESPACHADOR']) {
    it(`permite trazabilidad individual pero no flujo global a ${rol}`, () => {
      fixture.destroy();

      authService.tieneRol.and.callFake(
        (...roles: string[]) => roles.includes(rol)
      );
      authService.obtenerRolActivo.and.returnValue(rol);

      auditoriaService.listarEventos.calls.reset();
      auditoriaService.obtenerTimelinePorEnvio.calls.reset();

      fixture = TestBed.createComponent(AuditoriaComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();

      expect(auditoriaService.listarEventos).not.toHaveBeenCalled();

      component.cargarEventos(0);
      expect(auditoriaService.listarEventos).not.toHaveBeenCalled();

      component.inspeccionarEnvio(4);
      expect(auditoriaService.obtenerTimelinePorEnvio).toHaveBeenCalledWith(4);
      expect(component.timelineEnvio()).toEqual(mockTimelineEnvio4);

      component.volverAlFlujoGlobal();
      expect(auditoriaService.listarEventos).not.toHaveBeenCalled();
      expect(component.modoVista()).toBe('ENVIO');
    });
  }

});
