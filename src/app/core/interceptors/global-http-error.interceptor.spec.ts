import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClient, HTTP_INTERCEPTORS } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { GlobalHttpErrorInterceptor } from './global-http-error.interceptor';
import { NotificationService } from '../../shared/feedback/notification.service';
import { AuthService } from '../auth/auth.service';

describe('GlobalHttpErrorInterceptor', () => {
  let httpClient: HttpClient;
  let httpMock: HttpTestingController;
  let notificationServiceMock: jasmine.SpyObj<NotificationService>;
  let authServiceMock: jasmine.SpyObj<AuthService>;

  beforeEach(() => {
    notificationServiceMock = jasmine.createSpyObj<NotificationService>('NotificationService', [
      'error',
      'warning',
      'info',
      'success'
    ]);

    authServiceMock = jasmine.createSpyObj<AuthService>('AuthService', ['iniciarSesion']);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        {
          provide: HTTP_INTERCEPTORS,
          useClass: GlobalHttpErrorInterceptor,
          multi: true
        },
        { provide: NotificationService, useValue: notificationServiceMock },
        { provide: AuthService, useValue: authServiceMock }
      ]
    });

    httpClient = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);

    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('rutaexpress_url_retorno');
      sessionStorage.removeItem('rutaexpress_ultimo_intento_401');
    }
  });

  afterEach(() => {
    httpMock.verify();
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('rutaexpress_url_retorno');
      sessionStorage.removeItem('rutaexpress_ultimo_intento_401');
    }
  });

  it('debe permitir el flujo exitoso sin emitir errores globales', () => {
    httpClient.get('/api/bff/envios').subscribe(res => {
      expect(res).toEqual({ ok: true });
    });

    const req = httpMock.expectOne('/api/bff/envios');
    req.flush({ ok: true });

    expect(notificationServiceMock.error).not.toHaveBeenCalled();
    expect(notificationServiceMock.warning).not.toHaveBeenCalled();
  });

  it('debe emitir mensaje uniforme ante error 403 Forbidden', () => {
    httpClient.get('/api/bff/auditoria/eventos').subscribe({
      next: () => fail('Debio fallar con 403'),
      error: (err) => {
        expect(err.status).toBe(403);
      }
    });

    const req = httpMock.expectOne('/api/bff/auditoria/eventos');
    req.flush('Forbidden', { status: 403, statusText: 'Forbidden' });

    expect(notificationServiceMock.error).toHaveBeenCalledWith(
      'No tiene permisos para realizar esta acción o consultar este recurso.'
    );
  });

  it('debe emitir mensaje uniforme ante error 500 Internal Server Error', () => {
    httpClient.get('/api/bff/reportes/kpis').subscribe({
      next: () => fail('Debio fallar con 500'),
      error: (err) => {
        expect(err.status).toBe(500);
      }
    });

    const req = httpMock.expectOne('/api/bff/reportes/kpis');
    req.flush('Server Error', { status: 500, statusText: 'Internal Server Error' });

    expect(notificationServiceMock.error).toHaveBeenCalledWith(
      'Ocurrió un error en el servidor. Por favor, intente nuevamente más tarde.'
    );
  });

  it('debe emitir mensaje uniforme ante error 503 Service Unavailable', () => {
    httpClient.get('/api/bff/catalogo/servicios').subscribe({
      next: () => fail('Debio fallar con 503'),
      error: (err) => {
        expect(err.status).toBe(503);
      }
    });

    const req = httpMock.expectOne('/api/bff/catalogo/servicios');
    req.flush('Service Unavailable', { status: 503, statusText: 'Service Unavailable' });

    expect(notificationServiceMock.error).toHaveBeenCalledWith(
      'Ocurrió un error en el servidor. Por favor, intente nuevamente más tarde.'
    );
  });

  it('debe omitir alertas globales para rutas publicas /api/publico/**', () => {
    httpClient.get('/api/publico/seguimiento/RTX-INEXISTENTE').subscribe({
      next: () => fail('Debio fallar'),
      error: (err) => {
        expect(err.status).toBe(404);
      }
    });

    const req = httpMock.expectOne('/api/publico/seguimiento/RTX-INEXISTENTE');
    req.flush('No encontrado', { status: 404, statusText: 'Not Found' });

    expect(notificationServiceMock.error).not.toHaveBeenCalled();
    expect(notificationServiceMock.warning).not.toHaveBeenCalled();
    expect(authServiceMock.iniciarSesion).not.toHaveBeenCalled();
  });

  it('debe impedir otra reautenticacion tras un intento reciente', fakeAsync(() => {
    sessionStorage.setItem('rutaexpress_ultimo_intento_401', String(Date.now()));

    httpClient.get('/api/bff/envios').subscribe({
      error: err => expect(err.status).toBe(401)
    });

    httpMock.expectOne('/api/bff/envios').flush(
      'Unauthorized',
      { status: 401, statusText: 'Unauthorized' }
    );

    tick(1600);

    expect(authServiceMock.iniciarSesion).not.toHaveBeenCalled();
    expect(notificationServiceMock.error).toHaveBeenCalled();
  }));

  describe('Manejo de 401 y simulacion de token expirado (Criterio 4 y 6)', () => {
    it('debe capturar el error 401, guardar la URL de retorno y disparar reautenticacion controlada', fakeAsync(() => {
      httpClient.get('/api/bff/envios').subscribe({
        next: () => fail('Debio fallar con 401'),
        error: (err) => {
          expect(err.status).toBe(401);
        }
      });

      const req = httpMock.expectOne('/api/bff/envios');
      // Simulacion de token expirado en el BFF / API Gateway
      req.flush('Unauthorized: Token expired', { status: 401, statusText: 'Unauthorized' });

      expect(notificationServiceMock.warning).toHaveBeenCalledWith(
        'Su sesión ha expirado o requiere autenticación. Redirigiendo al inicio de sesión...'
      );

      // Avanzar temporizador para verificar la llamada controlada a iniciarSesion sin bucle inmediato
      tick(1600);

      expect(authServiceMock.iniciarSesion).toHaveBeenCalledTimes(1);
    }));

    it('no debe disparar multiples redirecciones si ya se encuentra en proceso de reautenticacion (anti-bucle)', fakeAsync(() => {
      httpClient.get('/api/bff/envios/1').subscribe({ error: () => {} });
      httpClient.get('/api/bff/envios/2').subscribe({ error: () => {} });

      const req1 = httpMock.expectOne('/api/bff/envios/1');
      const req2 = httpMock.expectOne('/api/bff/envios/2');

      req1.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
      req2.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

      // Solo 1 advertencia y 1 llamada a iniciarSesion para evitar bucle infinito
      expect(notificationServiceMock.warning).toHaveBeenCalledTimes(1);

      tick(1600);
      expect(authServiceMock.iniciarSesion).toHaveBeenCalledTimes(1);
    }));
  });
});
