import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ErrorSeguimiento,
  RastreoService,
  SeguimientoEnvio
} from './rastreo.service';

describe('RastreoService', () => {
  let servicio: RastreoService;
  let http: HttpTestingController;

  const envioMock: SeguimientoEnvio = {
    codigoSeguimiento: 'RTX-2026-AB12CD',
    estadoActual: 'EN_RUTA',
    ciudadOrigen: 'Santiago',
    ciudadDestino: 'Valparaíso',
    fechaEstimadaEntrega: '2026-10-21T18:00:00',
    servicioContratado: 'Envío Express 24h',
    courierAsignado: 'Flota RutaExpress',
    pesoKg: 3.5,
    fechaCreacion: '2026-10-19T09:00:00',
    fechaActualizacion: '2026-10-19T14:00:00',
    historial: []
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(RastreoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('consultarSeguimiento retorna datos reales ante respuesta 200', () => {
    let resultado: SeguimientoEnvio | undefined;

    servicio.consultarSeguimiento(' rtx-2026-ab12cd ').subscribe(envio => resultado = envio);

    const req = http.expectOne((r) => r.url.endsWith('/api/publico/seguimiento/RTX-2026-AB12CD'));
    expect(req.request.method).toBe('GET');
    req.flush(envioMock);

    expect(resultado).toEqual(envioMock);
  });

  it('consultarSeguimiento transforma un 404 en error de envio inexistente', () => {
    const errores: ErrorSeguimiento[] = [];

    servicio.consultarSeguimiento('RTX-2026-AB12CD').subscribe({
      error: (e: ErrorSeguimiento) => errores.push(e)
    });

    const req = http.expectOne((r) => r.url.endsWith('/api/publico/seguimiento/RTX-2026-AB12CD'));
    req.flush(null, { status: 404, statusText: 'Not Found' });

    expect(errores.length).toBe(1);
    expect(errores[0]).toEqual(jasmine.any(ErrorSeguimiento));
    expect(errores[0].tipo).toBe('NO_ENCONTRADO');
    expect(errores[0].message).toBe('No se encontró el envío.');
  });

  it('consultarSeguimiento transforma un fallo de red en error reintentable', () => {
    const errores: ErrorSeguimiento[] = [];

    servicio.consultarSeguimiento('RTX-2026-AB12CD').subscribe({
      error: (e: ErrorSeguimiento) => errores.push(e)
    });

    const req = http.expectOne((r) => r.url.endsWith('/api/publico/seguimiento/RTX-2026-AB12CD'));
    req.error(new ProgressEvent('error'));

    expect(errores.length).toBe(1);
    expect(errores[0]).toEqual(jasmine.any(ErrorSeguimiento));
    expect(errores[0].tipo).toBe('CONEXION');
    expect(errores[0].message).toBe('No fue posible conectar con el servidor de seguimiento.');
  });

  it('consultarSeguimiento transforma un error 5xx en error de consulta', () => {
    const errores: ErrorSeguimiento[] = [];

    servicio.consultarSeguimiento('RTX-2026-AB12CD').subscribe({
      error: (e: ErrorSeguimiento) => errores.push(e)
    });

    const req = http.expectOne((r) => r.url.endsWith('/api/publico/seguimiento/RTX-2026-AB12CD'));
    req.flush(null, { status: 503, statusText: 'Service Unavailable' });

    expect(errores.length).toBe(1);
    expect(errores[0]).toEqual(jasmine.any(ErrorSeguimiento));
    expect(errores[0].tipo).toBe('CONSULTA');
    expect(errores[0].message).toBe('Ocurrió un error al consultar el seguimiento.');
  });

  for (const status of [404, 0, 503]) {
    it(`consultarSeguimientoReal propaga el error HTTP ${status}`, () => {
      const errores: HttpErrorResponse[] = [];

      servicio.consultarSeguimientoReal('RTX-2026-AB12CD').subscribe({
        error: (e: HttpErrorResponse) => errores.push(e)
      });

      const req = http.expectOne((r) => r.url.endsWith('/api/publico/seguimiento/RTX-2026-AB12CD'));
      if (status === 0) {
        req.error(new ProgressEvent('error'));
      } else {
        req.flush(null, { status, statusText: 'x' });
      }

      expect(errores.length).toBe(1);
      expect(errores[0]).toEqual(jasmine.any(HttpErrorResponse));
      expect(errores[0].status).toBe(status);
    });
  }
});
