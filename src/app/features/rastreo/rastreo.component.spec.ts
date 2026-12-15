import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { RastreoComponent } from './rastreo.component';
import {
  ErrorSeguimiento,
  RastreoService,
  SeguimientoEnvio
} from '../../core/services/rastreo.service';
import { NotificationService } from '../../shared/feedback/notification.service';

describe('RastreoComponent', () => {
  let component: RastreoComponent;
  let fixture: ComponentFixture<RastreoComponent>;
  let rastreoService: jasmine.SpyObj<RastreoService>;
  let notificationService: jasmine.SpyObj<NotificationService>;

  const mockEnvio: SeguimientoEnvio = {
    codigoSeguimiento: 'RTX-2026-0001',
    estadoActual: 'EN_RUTA',
    ciudadOrigen: 'Santiago',
    ciudadDestino: 'Valparaíso',
    fechaEstimadaEntrega: '2026-10-21T18:00:00',
    servicioContratado: 'Envío Express 24h',
    courierAsignado: 'Flota RutaExpress',
    pesoKg: 3.5,
    fechaCreacion: '2026-10-19T09:00:00',
    fechaActualizacion: '2026-10-19T14:00:00',
    historial: [
      { estado: 'CREADO', descripcion: 'Envío registrado', fecha: '2026-10-19T09:00:00' },
      { estado: 'EN_RUTA', descripcion: 'En ruta', fecha: '2026-10-19T14:00:00' }
    ]
  };

  beforeEach(async () => {
    const rastreoSpy = jasmine.createSpyObj('RastreoService', ['consultarSeguimiento']);

    const notifSpy = jasmine.createSpyObj('NotificationService', ['success', 'error', 'info', 'warning']);

    await TestBed.configureTestingModule({
      imports: [RastreoComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: RastreoService, useValue: rastreoSpy },
        { provide: NotificationService, useValue: notifSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(RastreoComponent);
    component = fixture.componentInstance;
    rastreoService = TestBed.inject(RastreoService) as jasmine.SpyObj<RastreoService>;
    notificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    fixture.detectChanges();
  });

  it('debe crearse correctamente', () => {
    expect(component).toBeTruthy();
  });

  it('debe mostrar error si el codigo esta vacio al buscar', () => {
    component.codigo.set('');
    component.buscar();
    expect(component.mensajeError()).toContain('ingresa un código');
    expect(component.seguimiento()).toBeNull();
  });

  it('debe consultar el servicio y renderizar datos ante codigo valido', async () => {
    rastreoService.consultarSeguimiento.and.returnValue(of(mockEnvio));

    component.codigo.set('RTX-2026-0001');
    component.buscar();
    await fixture.whenStable();
    for (let i = 0; i < 20 && !component.qrSvg(); i++) {
      await new Promise(r => setTimeout(r, 50));
    }
    fixture.detectChanges();

    expect(rastreoService.consultarSeguimiento).toHaveBeenCalledWith('RTX-2026-0001');
    expect(component.seguimiento()).toEqual(mockEnvio);
    expect(component.cargando()).toBeFalse();
    expect(component.qrSvg()).toBeTruthy();
    expect(component.indicePasoActual()).toBe(3); // 'EN_RUTA' es el indice 3
  });

  it('debe capturar error del servicio y mostrar alerta amigable', () => {
    rastreoService.consultarSeguimiento.and.returnValue(
      throwError(() => new ErrorSeguimiento('NO_ENCONTRADO', 'No se encontró el envío.'))
    );

    component.codigo.set('INEXISTENTE');
    component.buscar();

    expect(component.cargando()).toBeFalse();
    expect(component.seguimiento()).toBeNull();
    expect(component.mensajeError()).toBe('No se encontró el envío.');
    expect(component.tituloError()).toBe('No se encontró el envío');
    expect(component.puedeReintentar()).toBeFalse();
  });

  it('debe seleccionar un codigo de demostracion en desarrollo', () => {
    rastreoService.consultarSeguimiento.and.returnValue(of(mockEnvio));

    component.seleccionarEjemplo('RTX-2026-0001');

    expect(component.codigo()).toBe('RTX-2026-0001');
    expect(rastreoService.consultarSeguimiento).toHaveBeenCalledWith('RTX-2026-0001');
  });

  it('debe mostrar opcion de reintento ante error de conexion', () => {
    rastreoService.consultarSeguimiento.and.returnValue(
      throwError(() => new ErrorSeguimiento(
        'CONEXION',
        'No fue posible conectar con el servidor de seguimiento.'
      ))
    );

    component.codigo.set('RTX-2026-0001');
    component.buscar();
    fixture.detectChanges();

    expect(component.puedeReintentar()).toBeTrue();
    expect(component.tituloError()).toBe('No fue posible conectar');
    expect(fixture.nativeElement.querySelector('.boton-reintentar')).not.toBeNull();
  });

  it('qrUsaGeneradorUnico', async () => {
    const envioDemo: SeguimientoEnvio = {
      ...mockEnvio,
      codigoSeguimiento: 'RTX-2026-AB12CD'
    };
    rastreoService.consultarSeguimiento.and.returnValue(of(envioDemo));

    component.codigo.set('RTX-2026-AB12CD');
    component.buscar();
    await fixture.whenStable();
    for (let i = 0; i < 20 && !component.qrSvg(); i++) {
      await new Promise(r => setTimeout(r, 50));
    }
    fixture.detectChanges();

    expect(component.urlSeguimiento()).toMatch(/\/rastreo\/RTX-2026-AB12CD$/);
    const svg = fixture.nativeElement.querySelector('.contenedor-qr-svg svg');
    expect(svg).not.toBeNull();
    expect(svg.getAttribute('shape-rendering')).toBe('crispEdges');
  });

  async function renderizar(envio: SeguimientoEnvio): Promise<HTMLElement> {
    rastreoService.consultarSeguimiento.and.returnValue(of(envio));
    component.codigo.set(envio.codigoSeguimiento);
    component.buscar();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('muestraPorConfirmarSinFechaEstimada', async () => {
    const el = await renderizar({ ...mockEnvio, fechaEstimadaEntrega: null });
    expect(el.querySelector('.fecha-estimada')?.textContent?.trim()).toBe('Por confirmar');
  });

  it('muestraServicioPorConfirmarCuandoEsNulo', async () => {
    const el = await renderizar({ ...mockEnvio, servicioContratado: null });
    expect(el.querySelector('[data-campo="servicio"]')?.textContent?.trim()).toBe('Por confirmar');
  });

  it('ocultaCourierCuandoEsNulo', async () => {
    const el = await renderizar({ ...mockEnvio, courierAsignado: null });
    expect(el.textContent).not.toContain('Courier / Operador');
  });

  it('muestraSucursalDeOrigen', async () => {
    const el = await renderizar({
      ...mockEnvio,
      sucursalOrigen: { nombre: 'Sucursal Providencia', direccion: 'Av. Providencia 1234', comuna: 'Providencia, Metropolitana' }
    });
    const texto = el.querySelector('[data-campo="sucursal-origen"]')?.textContent ?? '';
    expect(texto).toContain('Sucursal Providencia');
    expect(texto).toContain('Av. Providencia 1234');
  });

  it('eventoSinFechaMuestraSinFechaRegistrada', async () => {
    const el = await renderizar({
      ...mockEnvio,
      historial: [
        { estado: 'CREADO', descripcion: 'Envío registrado', fecha: '2026-10-19T09:00:00' },
        { estado: 'ACEPTADO', fecha: null }
      ]
    });
    const fechas = Array.from(el.querySelectorAll('.fecha-evento')).map(n => n.textContent?.trim());
    expect(fechas[1]).toBe('Sin fecha registrada');
  });
});
