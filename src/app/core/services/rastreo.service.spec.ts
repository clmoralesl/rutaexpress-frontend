import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, HttpErrorResponse } from '@angular/common/http';
import { RastreoService } from './rastreo.service';

describe('RastreoService.consultarSeguimientoReal', () => {
  let servicio: RastreoService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(RastreoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  for (const status of [404, 0, 503]) {
    it(`consultarSeguimientoRealNoUsaDemostracion con ${status}`, () => {
      let dato: unknown = null;
      let error: HttpErrorResponse | null = null;
      servicio.consultarSeguimientoReal('RTX-2026-0001').subscribe({
        next: (d) => (dato = d),
        error: (e) => (error = e)
      });
      const req = http.expectOne((r) => r.url.endsWith('/api/publico/seguimiento/RTX-2026-0001'));
      if (status === 0) {
        req.error(new ProgressEvent('error'));
      } else {
        req.flush(null, { status, statusText: 'x' });
      }
      expect(dato).toBeNull();
      expect(error).toEqual(jasmine.any(HttpErrorResponse));
      expect(error!.status).toBe(status);
    });
  }
});
