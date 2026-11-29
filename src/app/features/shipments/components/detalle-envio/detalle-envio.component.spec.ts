import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { DetalleEnvioComponent } from './detalle-envio.component';
import { Envio } from '../../../../core/services/envios.service';

describe('DetalleEnvioComponent', () => {
  let component: DetalleEnvioComponent;
  let fixture: ComponentFixture<DetalleEnvioComponent>;
  let http: HttpTestingController;

  const envioBase: Envio = {
    id: 1,
    codigoSeguimiento: 'RTX-001',
    rutRemitente: '11111111-1',
    rutDestinatario: '22222222-2',
    direccionOrigen: 'Origen 1',
    direccionDestino: 'Destino 1',
    pesoKg: 2,
    estado: 'CREADO',
    fechaCreacion: '2026-11-29T10:00:00',
    fechaActualizacion: '2026-11-29T10:00:00'
  };

  const envio7 = { ...envioBase, id: 7, codigoSeguimiento: 'RX-7', estado: 'ACEPTADO' } as Envio;

  const tab = (shift = false): KeyboardEvent => {
    const ev = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, bubbles: true, cancelable: true });
    fixture.nativeElement.querySelector('[role="dialog"]').dispatchEvent(ev);
    return ev;
  };

  function montar(modo: 'publico' | 'trazabilidad', envio: Envio): void {
    fixture.componentRef.setInput('modo', modo);
    fixture.componentRef.setInput('envio', envio);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DetalleEnvioComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([])
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DetalleEnvioComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  for (const status of [500, 403, 0]) {
    it(`errorDeAuditoriaNoInventaHitos con ${status}`, () => {
      montar('trazabilidad', envio7);
      const req = http.expectOne((r) => r.url.endsWith('/api/bff/auditoria/envios/7'));
      expect(req.request.params.get('codigoSeguimiento')).toBe('RX-7');
      if (status === 0) {
        req.error(new ProgressEvent('error'));
      } else {
        req.flush(null, { status, statusText: 'x' });
      }
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('.item-timeline').length).toBe(0);
      expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
    });
  }

  it('sinEventosMuestraEstadoVacio', () => {
    montar('trazabilidad', envio7);
    http.expectOne((r) => r.url.endsWith('/api/bff/auditoria/envios/7')).flush(null, { status: 404, statusText: 'x' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Aún no hay eventos registrados para este envío.');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('clienteNoVeCorreosNiRoles', () => {
    montar('publico', { ...envio7, creadoPorEmail: 'cliente@correo.cl' } as Envio);
    http.expectOne((r) => r.url.endsWith('/api/publico/seguimiento/RX-7')).flush({
      codigoSeguimiento: 'RX-7',
      estadoActual: 'ACEPTADO',
      historial: [
        { estado: 'CREADO', fecha: '2026-11-29T09:00:00' },
        { estado: 'ACEPTADO', fecha: '2026-11-29T10:00:00' }
      ]
    });
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent as string;
    expect(fixture.nativeElement.querySelectorAll('.item-timeline').length).toBe(2);
    expect(texto).not.toContain('@');
    for (const rol of ['ADMIN', 'OPERADOR', 'DESPACHADOR', 'CLIENTE']) {
      expect(texto).not.toContain(rol);
    }
  });

  it('cambiarDeEnvioDescartaRespuestaAnterior', () => {
    montar('trazabilidad', envio7);
    const primera = http.expectOne((r) => r.url.endsWith('/api/bff/auditoria/envios/7'));
    fixture.componentRef.setInput('envio', { ...envio7, id: 8, codigoSeguimiento: 'RX-8' });
    fixture.detectChanges();
    const segunda = http.expectOne((r) => r.url.endsWith('/api/bff/auditoria/envios/8'));
    expect(primera.cancelled).toBeTrue();
    segunda.flush({
      envioId: 8,
      codigoSeguimiento: 'RX-8',
      totalEventos: 1,
      timeline: [
        {
          id: 80,
          estadoAnterior: null,
          estadoNuevo: 'ACEPTADO',
          usuarioEmail: 'b@r.cl',
          usuarioRol: 'ADMIN',
          fechaEvento: '2026-11-29T10:00:00',
          detalles: {}
        }
      ]
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('b@r.cl');
  });

  it('desfaseReintentaUnaVezYAvisa', fakeAsync(() => {
    const soloCreado = {
      envioId: 7,
      codigoSeguimiento: 'RX-7',
      totalEventos: 1,
      timeline: [
        {
          id: 70,
          estadoAnterior: null,
          estadoNuevo: 'CREADO',
          usuarioEmail: 'a@r.cl',
          usuarioRol: 'ADMIN',
          fechaEvento: '2026-11-29T09:00:00',
          detalles: {}
        }
      ]
    };
    montar('trazabilidad', envio7); // envio7.estado = ACEPTADO
    http.expectOne((r) => r.url.endsWith('/api/bff/auditoria/envios/7')).flush(soloCreado);
    tick(3000);
    http.expectOne((r) => r.url.endsWith('/api/bff/auditoria/envios/7')).flush(soloCreado);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('El último cambio puede tardar unos segundos');
    tick(10000);
    http.expectNone((r) => r.url.endsWith('/api/bff/auditoria/envios/7'));
  }));

  it('tabEnUltimoVuelveAlPrimeroYShiftTabAlReves', () => {
    montar('trazabilidad', envio7);
    http.expectOne((r) => r.url.endsWith('/api/bff/auditoria/envios/7')).flush(null, { status: 404, statusText: 'x' });
    fixture.detectChanges();
    const enfocables = Array.from(fixture.nativeElement.querySelectorAll('[role="dialog"] button:not([disabled]), [role="dialog"] [href]')) as HTMLElement[];
    const primero = enfocables[0]; const ultimo = enfocables[enfocables.length - 1];
    ultimo.focus();
    expect(tab().defaultPrevented).toBeTrue();
    expect(document.activeElement).toBe(primero);
    expect(tab(true).defaultPrevented).toBeTrue();
    expect(document.activeElement).toBe(ultimo);
  });

  it('bloqueadoNoAtrapaFocoNiCierraConFondo', () => {
    montar('trazabilidad', envio7);
    http.expectOne((r) => r.url.endsWith('/api/bff/auditoria/envios/7')).flush(null, { status: 404, statusText: 'x' });
    fixture.componentRef.setInput('bloqueado', true); fixture.detectChanges();
    const cerrar = spyOn(component.cerrar, 'emit');
    const enfocables = fixture.nativeElement.querySelectorAll('[role="dialog"] button:not([disabled]), [role="dialog"] [href]');
    (enfocables[enfocables.length - 1] as HTMLElement).focus();
    expect(tab().defaultPrevented).toBeFalse();
    (fixture.nativeElement.querySelector('.telon-detalle') as HTMLElement).click();
    expect(cerrar).not.toHaveBeenCalled();
    fixture.componentRef.setInput('bloqueado', false); fixture.detectChanges();
    (fixture.nativeElement.querySelector('.telon-detalle') as HTMLElement).click();
    expect(cerrar).toHaveBeenCalledTimes(1);
    (fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement).click();
    expect(cerrar).toHaveBeenCalledTimes(1);
  });
});
