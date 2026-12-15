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

  for (const caso of [
    {
      nombre: '404',
      status: 404,
      statusText: 'Not Found',
      tipo: 'NO_ENCONTRADO',
      mensaje: 'No se encontró el envío.'
    },
    {
      nombre: 'fallo de red',
      status: 0,
      statusText: '',
      tipo: 'CONEXION',
      mensaje: 'No fue posible conectar con el servidor de seguimiento.'
    },
    {
      nombre: 'error 5xx',
      status: 503,
      statusText: 'Service Unavailable',
      tipo: 'CONSULTA',
      mensaje: 'Ocurrió un error al consultar el seguimiento.'
    }
  ]) {
    it(`consultarSeguimiento transforma ${caso.nombre} en error amigable`, () => {
      const errores: ErrorSeguimiento[] = [];

      servicio.consultarSeguimiento('RTX-2026-AB12CD').subscribe({
        error: (e: ErrorSeguimiento) => errores.push(e)
      });

      const req = http.expectOne((r) => r.url.endsWith('/api/publico/seguimiento/RTX-2026-AB12CD'));
      if (caso.status === 0) {
        req.error(new ProgressEvent('error'));
      } else {
        req.flush(null, { status: caso.status, statusText: caso.statusText });
      }

      expect(errores).toHaveSize(1);
      expect(errores[0]).toEqual(jasmine.any(ErrorSeguimiento));
      expect(errores[0].tipo).toBe(caso.tipo);
      expect(errores[0].message).toBe(caso.mensaje);
    });
  }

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

      expect(errores).toHaveSize(1);
      expect(errores[0]).toEqual(jasmine.any(HttpErrorResponse));
      expect(errores[0].status).toBe(status);
    });
  }
});
