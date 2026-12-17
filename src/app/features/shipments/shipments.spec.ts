import { AperturaEnvioService } from '../../core/services/apertura-envio.service';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError, Subject } from 'rxjs';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';

import { Shipments } from './shipments';
import { EnviosService, Envio, Region } from '../../core/services/envios.service';
import { SesionService } from '../../core/auth/sesion.service';
import { NotificationService } from '../../shared/feedback/notification.service';
import { PublicoService, ServicioPublico, SucursalPublica } from '../../core/services/publico.service';
import { AuditoriaService } from '../../core/services/auditoria.service';
import { RastreoService } from '../../core/services/rastreo.service';

describe('Shipments Component', () => {
  let component: Shipments;
  let fixture: ComponentFixture<Shipments>;
  let enviosServiceMock: jasmine.SpyObj<EnviosService>;
  let publicoServiceMock: jasmine.SpyObj<PublicoService>;
  let sesionServiceMock: jasmine.SpyObj<SesionService>;
  let notificationServiceMock: jasmine.SpyObj<NotificationService>;
  let auditoriaServiceMock: jasmine.SpyObj<AuditoriaService>;
  let rastreoServiceMock: jasmine.SpyObj<RastreoService>;
  let router: Router;
  let mockQueryParamMap = convertToParamMap({});

  const mockRegiones: Region[] = [
    {
      idRegion: 13,
      nombre: 'Metropolitana de Santiago',
      comunas: [
        { idComuna: 13101, nombre: 'Santiago' },
        { idComuna: 13123, nombre: 'Providencia' }
      ]
    },
    {
      idRegion: 5,
      nombre: 'Valparaíso',
      comunas: [
        { idComuna: 5101, nombre: 'Valparaíso' },
        { idComuna: 5109, nombre: 'Viña del Mar' }
      ]
    }
  ];

  const mockSucursales: SucursalPublica[] = [
    {
      id: 1,
      nombre: 'Sucursal Central',
      calle: 'Moneda',
      numero: '1150',
      complemento: null,
      idComuna: 13101,
      horario: '09:00 a 18:00'
    },
    {
      id: 2,
      nombre: 'Sucursal Providencia',
      calle: 'Av. Providencia',
      numero: '1234',
      complemento: null,
      idComuna: 13123,
      horario: '09:00 a 19:00'
    }
  ];

  const mockServicios: ServicioPublico[] = [
    {
      id: 1,
      codigo: 'EXPRESS-24H',
      nombre: 'Envío Express 24 Horas',
      descripcion: 'Rápido',
      tarifaBase: 3000,
      precioPorKg: 500,
      plazoMinDias: 1,
      plazoMaxDias: 2
    },
    {
      id: 2,
      codigo: 'ESTANDAR',
      nombre: 'Envío Estándar',
      descripcion: 'Económico',
      tarifaBase: 2000,
      precioPorKg: 400
    }
  ];

  const listaEnviosMock: Envio[] = [
    {
      id: 1,
      codigoSeguimiento: 'RTX-2026-000001',
      rutRemitente: '11111111-1',
      rutDestinatario: '22222222-2',
      direccionOrigen: 'Sucursal Providencia',
      direccionDestino: 'Av. Libertad 500, Viña del Mar, Valparaíso',
      pesoKg: 2.5,
      estado: 'CREADO',
      fechaCreacion: '2026-10-18T10:00:00Z',
      fechaActualizacion: '2026-10-18T10:00:00Z',
      preregistro: {
        sucursalOrigenId: 2,
        servicioId: 1,
        medidasDeclaradas: null,
        precioEstimado: {
          zona: 'URBANA',
          factorZona: 1.0,
          tarifaBase: 3000,
          precioPorKg: 500,
          pesoFacturableKg: 2.5,
          totalClp: 4250
        },
        pesoVerificadoKg: null,
        medidasVerificadas: null,
        precioFinal: null,
        fechaAceptacion: null
      }
    },
    {
      id: 2,
      codigoSeguimiento: 'RTX-2026-000002',
      rutRemitente: '33333333-3',
      rutDestinatario: '44444444-4',
      direccionOrigen: 'Sucursal Central',
      direccionDestino: 'Av. Marina 200, Viña del Mar, Valparaíso',
      pesoKg: 6.0,
      estado: 'ACEPTADO',
      fechaCreacion: '2026-10-19T12:00:00Z',
      fechaActualizacion: '2026-10-19T12:00:00Z',
      preregistro: {
        sucursalOrigenId: 1,
        servicioId: 2,
        medidasDeclaradas: null,
        precioEstimado: {
          zona: 'URBANA',
          factorZona: 1.0,
          tarifaBase: 2000,
          precioPorKg: 400,
          pesoFacturableKg: 6.0,
          totalClp: 4400
        },
        pesoVerificadoKg: 6.0,
        medidasVerificadas: null,
        precioFinal: {
          zona: 'URBANA',
          factorZona: 1.0,
          tarifaBase: 2000,
          precioPorKg: 400,
          pesoFacturableKg: 6.0,
          totalClp: 4400
        },
        fechaAceptacion: '2026-10-19T13:00:00Z'
      }
    }
  ];

  beforeEach(async () => {
    mockQueryParamMap = convertToParamMap({});

    enviosServiceMock = jasmine.createSpyObj('EnviosService', [
      'listar',
      'crear',
      'actualizarEstado',
      'solicitarEtiqueta',
      'obtenerRegiones',
      'cancelar'
    ]);
    publicoServiceMock = jasmine.createSpyObj('PublicoService', [
      'obtenerSucursales',
      'obtenerServicios'
    ]);
    sesionServiceMock = jasmine.createSpyObj('SesionService', ['tieneRol']);
    notificationServiceMock = jasmine.createSpyObj('NotificationService', [
      'info',
      'success',
      'warning',
      'error'
    ]);

    enviosServiceMock.listar.and.returnValue(of(listaEnviosMock));
    enviosServiceMock.solicitarEtiqueta.and.returnValue(of(undefined as unknown as void));
    enviosServiceMock.obtenerRegiones.and.returnValue(of(mockRegiones));
    publicoServiceMock.obtenerSucursales.and.returnValue(of(mockSucursales));
    publicoServiceMock.obtenerServicios.and.returnValue(of(mockServicios));

    auditoriaServiceMock = jasmine.createSpyObj('AuditoriaService', ['obtenerTimelinePorEnvioYCodigo']);
    auditoriaServiceMock.obtenerTimelinePorEnvioYCodigo.and.returnValue(
      of({ envioId: 1, codigoSeguimiento: 'x', totalEventos: 0, timeline: [] })
    );

    rastreoServiceMock = jasmine.createSpyObj('RastreoService', ['consultarSeguimientoReal']);
    rastreoServiceMock.consultarSeguimientoReal.and.returnValue(
      of({
        codigoSeguimiento: 'x',
        estadoActual: 'ACEPTADO',
        ciudadOrigen: 'A',
        ciudadDestino: 'B',
        fechaEstimadaEntrega: null,
        servicioContratado: null,
        courierAsignado: null,
        pesoKg: 1,
        fechaCreacion: '',
        fechaActualizacion: '',
        historial: []
      })
    );

    // Por defecto asume rol ADMIN (acceso completo)
    sesionServiceMock.tieneRol.and.callFake((...r: string[]) => r.some((x) => ['ADMIN'].includes(x)));

    await TestBed.configureTestingModule({
      imports: [Shipments],
      providers: [
        provideRouter([]),
        { provide: EnviosService, useValue: enviosServiceMock },
        { provide: PublicoService, useValue: publicoServiceMock },
        { provide: SesionService, useValue: sesionServiceMock },
        { provide: NotificationService, useValue: notificationServiceMock },
        { provide: AuditoriaService, useValue: auditoriaServiceMock },
        { provide: RastreoService, useValue: rastreoServiceMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              get queryParamMap() {
                return mockQueryParamMap;
              }
            }
          }
        }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);

    fixture = TestBed.createComponent(Shipments);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('debe crearse e inicializar listado de envios y catalogos', () => {
    expect(component).toBeTruthy();
    expect(enviosServiceMock.listar).toHaveBeenCalled();
    expect(enviosServiceMock.obtenerRegiones).toHaveBeenCalled();
    expect(publicoServiceMock.obtenerSucursales).toHaveBeenCalled();
    expect(publicoServiceMock.obtenerServicios).toHaveBeenCalled();
    expect(component.envios.length).toBe(2);
    expect(component.regiones.length).toBe(2);
    expect(component.sucursales.length).toBe(2);
    expect(component.servicios.length).toBe(2);
  });

  it('debe filtrar comunas dependientes al seleccionar una region de destino', () => {
    const mockSelectEvent = {
      target: { value: '13' }
    } as unknown as Event;

    component.onRegionDestinoChange(mockSelectEvent);

    expect(component.comunasDestino.length).toBe(2);
    expect(component.comunasDestino[0].nombre).toBe('Santiago');
    expect(component.formularioEnvio.get('destino.idComuna')?.value).toBe(0);
  });

  it('debe asignar S/N al activar checkbox de sin numero y restaurar vacio al desmarcar en destino', () => {
    const eventChecked = {
      target: { checked: true }
    } as unknown as Event;

    component.toggleSinNumeroDestino(eventChecked);
    expect(component.formularioEnvio.get('destino.numero')?.value).toBe('S/N');

    const eventUnchecked = {
      target: { checked: false }
    } as unknown as Event;

    component.toggleSinNumeroDestino(eventUnchecked);
    expect(component.formularioEnvio.get('destino.numero')?.value).toBe('');
  });

  it('clienteNoVeRemitenteEmail', () => {
    sesionServiceMock.tieneRol.and.callFake((...r: string[]) => r.some((x) => ['CLIENTE'].includes(x)));
    component.configurarValidacionRemitenteEmail();
    fixture.detectChanges();

    const inputEmail = fixture.debugElement.query(By.css('#pre-remitente-email'));
    expect(inputEmail).toBeNull();

    component.formularioEnvio.patchValue({
      rutRemitente: '11111111-1',
      rutDestinatario: '22222222-2',
      sucursalOrigenId: 1,
      servicioId: 2,
      pesoKg: 3.5,
      medidas: { largoCm: null, anchoCm: null, altoCm: null },
      remitenteEmail: '',
      destino: {
        idRegion: 13,
        idComuna: 13101,
        calle: 'Moneda',
        numero: '1150',
        complemento: ''
      }
    });

    expect(component.formularioEnvio.valid).toBeTrue();
  });

  it('personalVeRemitenteEmailObligatorio', () => {
    // Caso 1: ADMIN
    sesionServiceMock.tieneRol.and.callFake((...r: string[]) => r.some((x) => ['ADMIN'].includes(x)));
    component.configurarValidacionRemitenteEmail();
    fixture.detectChanges();
    let inputEmail = fixture.debugElement.query(By.css('#pre-remitente-email'));
    expect(inputEmail).toBeTruthy();
    component.formularioEnvio.get('remitenteEmail')?.setValue('');
    expect(component.formularioEnvio.get('remitenteEmail')?.hasError('required')).toBeTrue();

    // Caso 2: DESPACHADOR
    sesionServiceMock.tieneRol.and.callFake((...r: string[]) => r.some((x) => ['DESPACHADOR'].includes(x)));
    component.configurarValidacionRemitenteEmail();
    fixture.detectChanges();
    inputEmail = fixture.debugElement.query(By.css('#pre-remitente-email'));
    expect(inputEmail).toBeTruthy();
    component.formularioEnvio.get('remitenteEmail')?.setValue('');
    expect(component.formularioEnvio.get('remitenteEmail')?.hasError('required')).toBeTrue();

    // Caso 3: ADMIN y CLIENTE
    sesionServiceMock.tieneRol.and.callFake((...r: string[]) => r.some((x) => ['ADMIN', 'CLIENTE'].includes(x)));
    component.configurarValidacionRemitenteEmail();
    fixture.detectChanges();
    inputEmail = fixture.debugElement.query(By.css('#pre-remitente-email'));
    expect(inputEmail).toBeTruthy();
    component.formularioEnvio.get('remitenteEmail')?.setValue('');
    expect(component.formularioEnvio.get('remitenteEmail')?.hasError('required')).toBeTrue();
  });

  it('botonAceptarSoloPersonalYConServicio', () => {
    // 1. Con ADMIN: envío 1 (CREADO y con servicioId) -> debe tener el botón
    sesionServiceMock.tieneRol.and.callFake((...r: string[]) => r.some((x) => ['ADMIN'].includes(x)));
    fixture.detectChanges();
    const btnAceptar = fixture.debugElement.query(By.css('[data-accion="aceptar"]'));
    expect(btnAceptar).toBeTruthy();

    // 2. Con OPERADOR: no puede gestionar estados -> no debe tener el botón
    sesionServiceMock.tieneRol.and.callFake((...r: string[]) => r.some((x) => ['OPERADOR'].includes(x)));
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('[data-accion="aceptar"]'))).toBeNull();

    // 3. Con ADMIN pero con envío en ACEPTADO o sin servicioId
    sesionServiceMock.tieneRol.and.callFake((...r: string[]) => r.some((x) => ['ADMIN'].includes(x)));
    const enviosSinServicio: Envio[] = [
      {
        ...listaEnviosMock[0],
        estado: 'CREADO',
        preregistro: null
      }
    ];
    enviosServiceMock.listar.and.returnValue(of(enviosSinServicio));
    component.cargarEnvios();
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('[data-accion="aceptar"]'))).toBeNull();
    const aviso = fixture.debugElement.query(By.css('.aviso-sin-servicio'));
    expect(aviso).toBeTruthy();
    expect(aviso.nativeElement.textContent).toContain('Envío anterior al pre-registro');
  });

  for (const rol of ['CLIENTE', 'ADMIN'] as const) {
    it(`preregistroNavegaAGuia como ${rol}`, () => {
      sesionServiceMock.tieneRol.and.callFake((...r: string[]) => r.includes(rol));
      component.configurarValidacionRemitenteEmail();

      const envioCreadoMock: Envio = {
        id: 10,
        codigoSeguimiento: 'RTX-2026-NUEVO1',
        rutRemitente: '11111111-1',
        rutDestinatario: '22222222-2',
        direccionOrigen: 'Sucursal Central',
        direccionDestino: 'Moneda 1150',
        pesoKg: 3.5,
        estado: 'CREADO',
        fechaCreacion: '2026-11-21T10:00:00Z',
        fechaActualizacion: '2026-11-21T10:00:00Z',
        preregistro: {
          sucursalOrigenId: 1,
          servicioId: 2,
          medidasDeclaradas: null,
          precioEstimado: {
            zona: 'URBANA',
            factorZona: 1.0,
            tarifaBase: 3000,
            precioPorKg: 500,
            pesoFacturableKg: 3.5,
            totalClp: 5700
          },
          pesoVerificadoKg: null,
          medidasVerificadas: null,
          precioFinal: null,
          fechaAceptacion: null
        }
      };

      enviosServiceMock.crear.and.returnValue(of(envioCreadoMock));

      component.formularioEnvio.setValue({
        rutRemitente: '11111111-1',
        rutDestinatario: '22222222-2',
        sucursalOrigenId: 1,
        servicioId: 2,
        pesoKg: 3.5,
        medidas: { largoCm: null, anchoCm: null, altoCm: null },
        remitenteEmail: rol === 'CLIENTE' ? '' : 'admin@rutaexpress.cl',
        destinatarioEmail: '',
        destino: {
          idRegion: 13,
          idComuna: 13101,
          calle: 'Moneda',
          numero: '1150',
          complemento: ''
        }
      });

      component.crearEnvio();

      expect(enviosServiceMock.crear).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(
        ['/envios/preregistro', envioCreadoMock.codigoSeguimiento],
        { state: { envio: envioCreadoMock } }
      );
    });
  }


  it('servicioIdDeLaConsultaSePreselecciona', () => {
    mockQueryParamMap = convertToParamMap({ servicioId: '2' });
    component.ngOnInit();
    expect(component.formularioEnvio.get('servicioId')?.value).toBe(2);
  });

  it('debe permitir filtrar envios por estado y fechas', () => {
    component.estado = 'CREADO';
    component.fechaDesde = '2026-10-01';
    component.fechaHasta = '2026-10-20';
    component.cargarEnvios();

    expect(enviosServiceMock.listar).toHaveBeenCalledWith({
      estado: 'CREADO',
      fechaDesde: '2026-10-01',
      fechaHasta: '2026-10-20'
    });
  });

  it('debe limpiar filtros y recargar', () => {
    component.estado = 'CREADO';
    component.limpiarFiltros();

    expect(component.estado).toBe('');
    expect(component.fechaDesde).toBe('');
    expect(component.fechaHasta).toBe('');
    expect(enviosServiceMock.listar).toHaveBeenCalled();
  });

  it('debe abrir modal de etiqueta y notificar asincronamente a RabbitMQ', () => {
    const envio = listaEnviosMock[0];
    component.abrirEtiqueta(envio);

    expect(component.etiquetaModalVisible).toBeTrue();
    expect(component.envioSeleccionadoEtiqueta).toEqual(envio);
    expect(enviosServiceMock.solicitarEtiqueta).toHaveBeenCalledWith(envio.id);
    expect(component.encoladoRabbitMQ).toBeTrue();
  });

  it('debe abrir y cerrar modal de aceptacion', () => {
    const envio = listaEnviosMock[0];
    component.abrirAceptacion(envio);

    expect(component.aceptacionModalVisible).toBeTrue();
    expect(component.envioSeleccionadoAceptacion).toEqual(envio);

    component.cerrarAceptacion();
    expect(component.aceptacionModalVisible).toBeFalse();
    expect(component.envioSeleccionadoAceptacion).toBeNull();
  });

  it('errorDePreregistroUsaTraductor', () => {
    const error422 = new HttpErrorResponse({
      status: 422,
      error: { codigo: 'COMUNA_NO_CUBIERTA', mensaje: 'x' }
    });
    enviosServiceMock.crear.and.returnValue(throwError(() => error422));

    component.formularioEnvio.patchValue({
      rutRemitente: '11111111-1',
      rutDestinatario: '22222222-2',
      remitenteEmail: 'remitente@test.com',
      sucursalOrigenId: 1,
      servicioId: 1,
      pesoKg: 2,
      destino: {
        idRegion: 13,
        idComuna: 13101,
        calle: 'Moneda',
        numero: '1150'
      }
    });

    component.crearEnvio();
    expect(component.error).toContain('no llega a la comuna de destino');

    const error400 = new HttpErrorResponse({
      status: 400,
      error: {
        mensaje: 'Error de validación en la solicitud',
        errores: { pesoKg: 'El peso no puede superar 500 kg' }
      }
    });
    enviosServiceMock.crear.and.returnValue(throwError(() => error400));

    component.crearEnvio();
    expect(component.error).toContain('El peso no puede superar 500 kg');
  });

  it('crearDeshabilitadoSiFallanCatalogos', () => {
    publicoServiceMock.obtenerServicios.and.returnValue(
      throwError(() => new Error('Error al cargar servicios'))
    );
    component.ngOnInit();
    fixture.detectChanges();

    const botonCrear = fixture.debugElement.query(By.css('.acciones-formulario button[type="submit"]'));
    expect(botonCrear.nativeElement.disabled).toBeTrue();
  });

  it('ayudaMedidasEnlazada', () => {
    // 1. Estado inicial sin error
    for (const idCampo of ['pre-largo', 'pre-ancho', 'pre-alto']) {
      const input = fixture.debugElement.query(By.css(`#${idCampo}`));
      expect(input).withContext(`El input #${idCampo} debe existir`).toBeTruthy();
      const describedBy = input.nativeElement.getAttribute('aria-describedby');
      expect(describedBy).withContext(`El input #${idCampo} debe tener aria-describedby`).toBeTruthy();
      expect(describedBy).not.toContain('pre-medidas-error');
      const ids = describedBy ? describedBy.split(/\s+/).filter(Boolean) : [];
      for (const id of ids) {
        const el = fixture.debugElement.query(By.css(`#${id}`));
        expect(el).withContext(`El elemento #${id} referenciado por #${idCampo} debe existir en el DOM`).toBeTruthy();
      }
    }

    // 2. Estado con error de medidas incompletas
    component.formularioEnvio.get('medidas')?.patchValue({ largoCm: 10, anchoCm: null, altoCm: null });
    fixture.detectChanges();

    for (const idCampo of ['pre-largo', 'pre-ancho', 'pre-alto']) {
      const input = fixture.debugElement.query(By.css(`#${idCampo}`));
      const describedBy = input.nativeElement.getAttribute('aria-describedby');
      expect(describedBy).toContain('pre-medidas-error');
      const ids = describedBy ? describedBy.split(/\s+/).filter(Boolean) : [];
      for (const id of ids) {
        const el = fixture.debugElement.query(By.css(`#${id}`));
        expect(el).withContext(`El elemento #${id} referenciado por #${idCampo} debe existir en el DOM`).toBeTruthy();
      }
    }
  });

  it('destinatarioEmail es opcional pero debe ser un correo valido', () => {
    const control = component.formularioEnvio.get('destinatarioEmail')!;
    control.setValue('');
    expect(control.valid).toBeTrue();
    control.setValue('no-es-un-correo');
    expect(control.valid).toBeFalse();
    control.setValue('a'.repeat(250) + '@b.cl');
    expect(control.hasError('maxlength')).toBeTrue();
  });
  const codigo = (id: number) => `RTX-2026-${String(id).padStart(6, '0')}`;
  const envioEn = (estado: string, id: number, conServicio = true): Envio => ({
    ...listaEnviosMock[1], id, codigoSeguimiento: codigo(id), estado,
    preregistro: conServicio ? listaEnviosMock[1].preregistro : null
  });
  const q = (sel: string) => fixture.debugElement.query(By.css(sel));
  const qa = (sel: string) => fixture.debugElement.queryAll(By.css(sel));
  const clic = (sel: string) => { (q(sel).nativeElement as HTMLButtonElement).click(); fixture.detectChanges(); };
  const escape = () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
  };
  function mostrar(envios: Envio[]): void {
    enviosServiceMock.listar.and.returnValue(of(envios));
    component.cargarEnvios();
    fixture.detectChanges();
  }
  function abrirCancelacion(id: number): void {
    mostrar([envioEn('ACEPTADO', id)]);
    clic('#codigo-envio-' + id);
    clic('app-detalle-envio [data-accion="cancelar"]');
  }

  const casosPrincipales = [
    { estado: 'ACEPTADO', texto: 'Recibir en bodega', frase: 'Recibir en bodega el envío', hacia: 'EN_BODEGA', exito: 'recibido en bodega' },
    { estado: 'EN_BODEGA', texto: 'Despachar a ruta', frase: 'Despachar a ruta el envío', hacia: 'EN_RUTA', exito: 'despachado a ruta' },
    { estado: 'EN_RUTA', texto: 'Confirmar entrega', frase: 'Confirmar la entrega del envío', hacia: 'ENTREGADO', exito: 'Entrega del envío' }
  ];
  for (const c of casosPrincipales) {
    it(`accionPrincipal ${c.estado} confirma con efectos y envia ${c.hacia}`, () => {
      enviosServiceMock.actualizarEstado.and.returnValue(of(envioEn(c.hacia, 7)));
      mostrar([envioEn(c.estado, 7)]);
      const botones = qa('.accion-principal');
      expect(botones.length).toBe(1);
      const boton = botones[0].nativeElement as HTMLButtonElement;
      expect(boton.textContent?.trim()).toBe(c.texto);
      expect(boton.getAttribute('aria-label')).toBe(`${c.frase} ${codigo(7)}`);
      boton.click();
      fixture.detectChanges();
      const dialogo = q('app-confirm-dialog .dialog').nativeElement as HTMLElement;
      expect(dialogo.textContent).toContain(`${c.frase} ${codigo(7)}`);
      expect(dialogo.querySelectorAll('.efectos li').length).toBeGreaterThan(0);
      expect(enviosServiceMock.actualizarEstado).not.toHaveBeenCalled();
      clic('app-confirm-dialog button.confirmar');
      expect(enviosServiceMock.actualizarEstado).toHaveBeenCalledOnceWith(7, c.hacia);
      expect(notificationServiceMock.success).toHaveBeenCalledWith(jasmine.stringContaining(c.exito));
    });
  }

  it('creadoConServicioAbreFormularioDeAceptacion', () => {
    mostrar([listaEnviosMock[0]]);
    const boton = q('.accion-principal').nativeElement as HTMLButtonElement;
    expect(boton.textContent?.trim()).toBe('Aceptar envío');
    boton.click();
    expect(component.aceptacionModalVisible).toBeTrue();
    expect(component.envioSeleccionadoAceptacion?.id).toBe(1);
    expect(component.confirmacionVisible).toBeFalse();
    expect(enviosServiceMock.actualizarEstado).not.toHaveBeenCalled();
  });

  it('cancelarSoloEnDetalleConEstiloDestructivo', () => {
    mostrar([envioEn('ACEPTADO', 8)]);
    expect(q('tbody [data-accion="cancelar"]')).toBeNull();
    clic('#codigo-envio-8');
    const boton = q('app-detalle-envio [data-accion="cancelar"]').nativeElement as HTMLButtonElement;
    expect(boton.classList).toContain('accion-destructiva');
    boton.click(); fixture.detectChanges();
    expect(q('app-cancelacion-modal')).not.toBeNull();
  });

  it('escapeCierraDetalleDevuelveFocoYConservaFiltros', fakeAsync(() => {
    component.estado = 'ACEPTADO'; component.fechaDesde = '2026-11-01';
    mostrar([envioEn('ACEPTADO', 8)]);
    const llamadas = enviosServiceMock.listar.calls.count();
    clic('#codigo-envio-8');
    expect(q('app-detalle-envio [role="dialog"]')).not.toBeNull();
    escape(); tick(); fixture.detectChanges();
    expect(q('app-detalle-envio')).toBeNull();
    expect(document.activeElement?.id).toBe('codigo-envio-8');
    expect(component.estado).toBe('ACEPTADO');
    expect(component.fechaDesde).toBe('2026-11-01');
    expect(enviosServiceMock.listar.calls.count()).toBe(llamadas);
  }));

  it('escapeConModalEncimaNoCierraDetalle', () => {
    abrirCancelacion(8);
    escape();
    expect(q('app-cancelacion-modal')).toBeNull();
    expect(q('app-detalle-envio')).not.toBeNull();
  });

  it('trazabilidadCompletaSoloAdmin', () => {
    for (const [rol, visible] of [['ADMIN', true], ['DESPACHADOR', false], ['OPERADOR', false], ['CLIENTE', false]] as const) {
      sesionServiceMock.tieneRol.and.callFake((...r: string[]) => r.includes(rol));
      component.cerrarDetalle(); mostrar([envioEn('ACEPTADO', 8)]); clic('#codigo-envio-8');
      expect(!!q('[data-enlace="trazabilidad-completa"]')).withContext(rol).toBe(visible);
    }
  });

  it('accionDesdeDetalleRecargaListaYLinea', () => {
    const auditoria = TestBed.inject(AuditoriaService) as jasmine.SpyObj<AuditoriaService>;
    mostrar([envioEn('ACEPTADO', 8)]); clic('#codigo-envio-8');
    const antesLista = enviosServiceMock.listar.calls.count();
    const antesLinea = auditoria.obtenerTimelinePorEnvioYCodigo.calls.count();
    enviosServiceMock.actualizarEstado.and.returnValue(of(envioEn('EN_BODEGA', 8)));
    enviosServiceMock.listar.and.returnValue(of([envioEn('EN_BODEGA', 8)]));
    clic('app-detalle-envio [data-accion="recibir-en-bodega"]');
    component.confirmarCambio(); fixture.detectChanges();
    expect(enviosServiceMock.listar.calls.count()).toBe(antesLista + 1);
    expect(auditoria.obtenerTimelinePorEnvioYCodigo.calls.count()).toBeGreaterThan(antesLinea);
    expect(component.envioDetalle?.estado).toBe('EN_BODEGA');
  });

  it('listaRecargadaPrevaleceSobreRespuestaDeLaAccion', () => {
    mostrar([envioEn('ACEPTADO', 8)]);
    clic('#codigo-envio-8');
    enviosServiceMock.actualizarEstado.and.returnValue(of(envioEn('EN_BODEGA', 8)));
    // Otro usuario despacho el envio entre la accion y la recarga.
    enviosServiceMock.listar.and.returnValue(of([envioEn('EN_RUTA', 8)]));
    clic('app-detalle-envio [data-accion="recibir-en-bodega"]');
    component.confirmarCambio(); fixture.detectChanges();
    expect(component.envioDetalle?.estado).toBe('EN_RUTA');
    expect(component.envios[0].estado).toBe('EN_RUTA');
  });

  it('enRutaNoOfreceCancelar', () => {
    mostrar([envioEn('EN_RUTA', 9)]);
    clic('#codigo-envio-9');
    expect(q('app-detalle-envio [data-accion="cancelar"]')).toBeNull();
  });

  it('estadosFinalesSinAcciones', () => {
    mostrar([envioEn('ENTREGADO', 10), envioEn('CANCELADO', 11)]);
    expect(q('.accion-principal')).toBeNull();
    expect(qa('.sin-acciones').length).toBe(2);
  });

  for (const rol of ['CLIENTE', 'OPERADOR', 'AUDITOR']) {
    it(`rolesSinGestionNoVenAcciones como ${rol}`, () => {
      sesionServiceMock.tieneRol.and.callFake((...r: string[]) => r.includes(rol));
      mostrar([envioEn('ACEPTADO', 13), envioEn('EN_BODEGA', 14)]);
      expect(q('.accion-principal')).toBeNull();
      expect(qa('th').map((th) => th.nativeElement.textContent.trim())).not.toContain('Acciones');
      expect(!!q('.boton-etiqueta')).toBe(rol === 'OPERADOR');
    });
  }

    it('dobleClicNoDuplicaPeticion', () => {
    const respuesta = new Subject<Envio>();
    enviosServiceMock.actualizarEstado.and.returnValue(respuesta.asObservable());
    mostrar([envioEn('ACEPTADO', 15)]);
    clic('.accion-principal');
    clic('app-confirm-dialog button.confirmar');
    expect((q('.accion-principal').nativeElement as HTMLButtonElement).disabled).toBeTrue();
    const accion = component.accionPrincipal(component.envios[0])!;
    component.solicitarAccion(component.envios[0], accion);
    expect(component.confirmacionVisible).toBeFalse();
    expect(enviosServiceMock.actualizarEstado).toHaveBeenCalledTimes(1);
    respuesta.next(envioEn('EN_BODEGA', 15));
    respuesta.complete();
    expect(component.envioEnProceso).toBeNull();
  });

  it('errorDeTransicionMuestraMensajeYRecarga', () => {
    enviosServiceMock.actualizarEstado.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 400, error: { mensaje: 'Transicion invalida de CANCELADO a EN_BODEGA' }
    })));
    mostrar([envioEn('ACEPTADO', 16)]);
    clic('.accion-principal');
    enviosServiceMock.listar.calls.reset();
    clic('app-confirm-dialog button.confirmar');
    expect(notificationServiceMock.error).toHaveBeenCalledWith(jasmine.stringContaining('cambió de estado'));
    expect(component.error).not.toContain('EN_BODEGA');
    expect(enviosServiceMock.listar).toHaveBeenCalledTimes(1);
    expect(component.envioEnProceso).toBeNull();
  });

  it('sinPrecioFinal409MuestraMensajeTraducido', () => {
    enviosServiceMock.actualizarEstado.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 409, error: { mensaje: 'x', codigo: 'ENVIO_SIN_PRECIO_FINAL' }
    })));
    mostrar([envioEn('ACEPTADO', 17)]);
    clic('.accion-principal');
    enviosServiceMock.listar.calls.reset();
    clic('app-confirm-dialog button.confirmar');
    expect(component.error).toContain('aceptarse en la sucursal');
    expect(enviosServiceMock.listar).toHaveBeenCalledTimes(1);
  });

  it('insigniaMuestraEtiquetaLegible', () => {
    mostrar([envioEn('EN_BODEGA', 18)]);
    const insignia = q('.insignia-estado').nativeElement as HTMLElement;
    expect(insignia.textContent?.trim()).toBe('En bodega');
    expect(insignia.classList).toContain('insignia-en-bodega');
  });

  it('ningunBotonDeAccionMuestraNombreTecnico', () => {
    const tecnico = /\b(CREADO|ACEPTADO|EN_BODEGA|EN_RUTA|ENTREGADO|CANCELADO)\b/;
    const estados = ['CREADO', 'ACEPTADO', 'EN_BODEGA', 'EN_RUTA', 'ENTREGADO', 'CANCELADO'];
    const envios = estados.map((e, i) => envioEn(e, 20 + i));
    mostrar(envios);
    const textos = qa('.acciones-estado > button').map((b) => b.nativeElement.textContent as string);
    for (const envio of envios) {
      clic('#codigo-envio-' + envio.id);
      textos.push(...qa('app-detalle-envio button').map((b) => b.nativeElement.textContent as string));
      component.cerrarDetalle();
      fixture.detectChanges();
    }
    expect(textos.length).toBeGreaterThan(0);
    for (const t of textos) expect(t).not.toMatch(tecnico);
  });

  it('rutInvalidoMuestraMensajeDistintoDeObligatorio', () => {
    const control = component.formularioEnvio.get('rutRemitente')!;
    control.setValue('');
    control.markAsTouched();
    fixture.detectChanges();
    const texto = () => fixture.debugElement.query(By.css('#error-rutRemitente')).nativeElement.textContent.trim();
    expect(texto()).toBe('El RUT del remitente es obligatorio.');

    control.setValue('12345678-9');
    fixture.detectChanges();
    expect(control.hasError('rutInvalido')).toBeTrue();
    expect(texto()).toBe('El RUT del remitente no es válido.');

    control.setValue('12.345.678-5');
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('#error-rutRemitente'))).toBeNull();
  });

  it('rutInvalidoNoEnviaElPreregistro', () => {
    sesionServiceMock.tieneRol.and.callFake((...r: string[]) => r.includes('CLIENTE'));
    component.configurarValidacionRemitenteEmail();

    const envioCreadoMock: Envio = {
      id: 10,
      codigoSeguimiento: 'RTX-2026-NUEVO1',
      rutRemitente: '11111111-1',
      rutDestinatario: '12345678-5',
      direccionOrigen: 'Sucursal Central',
      direccionDestino: 'Moneda 1150',
      pesoKg: 3.5,
      estado: 'CREADO',
      fechaCreacion: '2026-11-21T10:00:00Z',
      fechaActualizacion: '2026-11-21T10:00:00Z',
      preregistro: {
        sucursalOrigenId: 1,
        servicioId: 2,
        medidasDeclaradas: null,
        precioEstimado: {
          zona: 'URBANA',
          factorZona: 1.0,
          tarifaBase: 3000,
          precioPorKg: 500,
          pesoFacturableKg: 3.5,
          totalClp: 5700
        },
        pesoVerificadoKg: null,
        medidasVerificadas: null,
        precioFinal: null,
        fechaAceptacion: null
      }
    };

    enviosServiceMock.crear.and.returnValue(of(envioCreadoMock));

    component.formularioEnvio.setValue({
      rutRemitente: '11111111-1',
      rutDestinatario: '12345678-9',
      sucursalOrigenId: 1,
      servicioId: 2,
      pesoKg: 3.5,
      medidas: { largoCm: null, anchoCm: null, altoCm: null },
      remitenteEmail: '',
      destinatarioEmail: '',
      destino: {
        idRegion: 13,
        idComuna: 13101,
        calle: 'Moneda',
        numero: '1150',
        complemento: ''
      }
    });

    component.crearEnvio();

    expect(enviosServiceMock.crear).not.toHaveBeenCalled();

    component.formularioEnvio.patchValue({ rutDestinatario: '12345678-5' });
    component.crearEnvio();
    expect(enviosServiceMock.crear).toHaveBeenCalledTimes(1);
  });
});

describe('Shipments parametro ?detalle=', () => {
  let fixture: ComponentFixture<Shipments>;
  let component: Shipments;
  let enviosServiceMock: jasmine.SpyObj<EnviosService>;
  let publicoServiceMock: jasmine.SpyObj<PublicoService>;
  let sesionServiceMock: jasmine.SpyObj<SesionService>;
  let notificationServiceMock: jasmine.SpyObj<NotificationService>;
  let auditoriaServiceMock: jasmine.SpyObj<AuditoriaService>;
  let rastreoServiceMock: jasmine.SpyObj<RastreoService>;
  let mockParams: any;

  const mockRegiones = [
    { idRegion: 13, nombre: 'Metropolitana de Santiago', abreviatura: 'RM', capital: 'Santiago' }
  ];
  const mockSucursales = [
    { id: 1, nombre: 'Sucursal Central', direccion: 'Alameda 100', telefono: '222', activa: true, regionId: 13 }
  ];
  const mockServicios = [
    { id: 1, codigo: 'EXPRESS', nombre: 'Express', descripcion: '24h', tarifaBase: 3000, precioPorKg: 500 }
  ];
  const mockEnvios: Envio[] = [
    {
      id: 2,
      codigoSeguimiento: 'RTX-2026-000002',
      rutRemitente: '33333333-3',
      rutDestinatario: '44444444-4',
      direccionOrigen: 'Sucursal Central',
      direccionDestino: 'Av. Marina 200',
      pesoKg: 6.0,
      estado: 'ACEPTADO',
      fechaCreacion: '2026-10-19T12:00:00Z',
      fechaActualizacion: '2026-10-19T12:00:00Z',
      preregistro: null
    }
  ];

  beforeEach(async () => {
    mockParams = convertToParamMap({});
    enviosServiceMock = jasmine.createSpyObj('EnviosService', ['listar', 'actualizarEstado', 'obtenerRegiones']);
    publicoServiceMock = jasmine.createSpyObj('PublicoService', ['obtenerSucursales', 'obtenerServicios']);
    sesionServiceMock = jasmine.createSpyObj('SesionService', ['tieneRol', 'obtenerUsuario']);
    notificationServiceMock = jasmine.createSpyObj('NotificationService', ['success', 'error', 'warning']);
    auditoriaServiceMock = jasmine.createSpyObj('AuditoriaService', ['obtenerTimelinePorEnvioYCodigo']);
    rastreoServiceMock = jasmine.createSpyObj('RastreoService', ['consultarSeguimientoReal']);

    enviosServiceMock.listar.and.returnValue(of(mockEnvios));
    enviosServiceMock.obtenerRegiones.and.returnValue(of(mockRegiones as any));
    publicoServiceMock.obtenerSucursales.and.returnValue(of(mockSucursales as any));
    publicoServiceMock.obtenerServicios.and.returnValue(of(mockServicios as any));
    sesionServiceMock.tieneRol.and.returnValue(true);
    auditoriaServiceMock.obtenerTimelinePorEnvioYCodigo.and.returnValue(of({ envioId: 2, codigoSeguimiento: 'RTX-2026-000002', totalEventos: 0, timeline: [] }));
    rastreoServiceMock.consultarSeguimientoReal.and.returnValue(of({ codigoSeguimiento: 'RTX-2026-000002', estadoActual: 'ACEPTADO', historial: [] } as any));

    await TestBed.configureTestingModule({
      imports: [Shipments],
      providers: [
        provideRouter([]),
        { provide: EnviosService, useValue: enviosServiceMock },
        { provide: PublicoService, useValue: publicoServiceMock },
        { provide: SesionService, useValue: sesionServiceMock },
        { provide: NotificationService, useValue: notificationServiceMock },
        { provide: AuditoriaService, useValue: auditoriaServiceMock },
        { provide: RastreoService, useValue: rastreoServiceMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              get queryParamMap() {
                return mockParams;
              }
            }
          }
        }
      ]
    }).compileComponents();
  });

  it('parametroEstadoFiltraAlCargar', () => {
    mockParams = convertToParamMap({ estado: 'EN_BODEGA' });
    fixture = TestBed.createComponent(Shipments);
    fixture.detectChanges();
    expect(fixture.componentInstance.estado).toBe('EN_BODEGA');
    expect(enviosServiceMock.listar).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({ estado: 'EN_BODEGA' })
    );
  });

  it('parametroEstadoDesconocidoSeIgnora', () => {
    mockParams = convertToParamMap({ estado: 'NO_EXISTE' });
    fixture = TestBed.createComponent(Shipments);
    fixture.detectChanges();
    expect(fixture.componentInstance.estado).toBe('');
    expect(enviosServiceMock.listar).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({ estado: undefined })
    );
  });

  it('parametroDetalleAbrePanel', () => {
    mockParams = convertToParamMap({ detalle: 'rtx-2026-000002' });
    fixture = TestBed.createComponent(Shipments);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.envioDetalle?.codigoSeguimiento).toBe('RTX-2026-000002');
    expect(fixture.debugElement.query(By.css('app-detalle-envio'))).not.toBeNull();
  });

  it('parametroDetalleDesconocidoAvisaSinAbrir', () => {
    for (const codigoInvalido of ['RX-NO-EXISTE', '<script>']) {
      notificationServiceMock.warning.calls.reset();
      mockParams = convertToParamMap({ detalle: codigoInvalido });
      fixture = TestBed.createComponent(Shipments);
      component = fixture.componentInstance;
      fixture.detectChanges();
      expect(component.envioDetalle).toBeNull();
      expect(fixture.debugElement.query(By.css('app-detalle-envio'))).toBeNull();
      expect(notificationServiceMock.warning).toHaveBeenCalledOnceWith(jasmine.stringContaining(codigoInvalido));
    }
  });

  it('unaSolicitudDeAperturaQuitaFiltrosYAbreElDetalle (issue #152)', () => {
    mockParams = convertToParamMap({ estado: 'CANCELADO' });
    fixture = TestBed.createComponent(Shipments);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.envioDetalle).toBeNull();

    enviosServiceMock.listar.calls.reset();
    mockParams = convertToParamMap({ detalle: 'RTX-2026-000002' });
    TestBed.inject(AperturaEnvioService).solicitar();

    expect(enviosServiceMock.listar).toHaveBeenCalledOnceWith(jasmine.objectContaining({ estado: undefined }));
    expect(component.envioDetalle?.codigoSeguimiento).toBe('RTX-2026-000002');
  });
});
