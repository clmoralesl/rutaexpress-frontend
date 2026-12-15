import { HttpClient, HTTP_INTERCEPTORS, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MSAL_INTERCEPTOR_CONFIG, MsalBroadcastService, MsalInterceptor, MsalService } from '@azure/msal-angular';
import { InteractionStatus } from '@azure/msal-browser';
import { of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { inicializarConfigEjecucion, reiniciarConfigEjecucionParaPruebas } from '../config/config-ejecucion';
import { msalInterceptorConfigFactory } from './msal.config';

const GW = 'https://abc123.execute-api.us-east-1.amazonaws.com';

describe('msalInterceptorConfigFactory', () => {
  let http: HttpClient;
  let controlador: HttpTestingController;
  let acquireTokenSilent: jasmine.Spy;

  beforeEach(() => {
    inicializarConfigEjecucion({ apiUrl: `${GW}/` });

    acquireTokenSilent = jasmine.createSpy('acquireTokenSilent')
      .and.returnValue(of({ accessToken: 'token-prueba' }));

    const registro = {
      verbose() {},
      info() {},
      infoPii() {},
      warning() {},
      error() {}
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: HTTP_INTERCEPTORS, useClass: MsalInterceptor, multi: true },
        { provide: MSAL_INTERCEPTOR_CONFIG, useFactory: msalInterceptorConfigFactory },
        {
          provide: MsalService,
          useValue: {
            getLogger: () => registro,
            instance: {
              getActiveAccount: () => ({ homeAccountId: 'cuenta-prueba' }),
              getAllAccounts: () => []
            },
            acquireTokenSilent
          }
        },
        {
          provide: MsalBroadcastService,
          useValue: { inProgress$: of(InteractionStatus.None) }
        }
      ]
    });

    http = TestBed.inject(HttpClient);
    controlador = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controlador.verify();
    reiniciarConfigEjecucionParaPruebas();
  });

  for (const ruta of [
    '/api/bff/envios',
    '/api/bff/catalogo/servicios',
    '/api/bff/auditoria',
    '/api/bff/reportes'
  ]) {
    it(`adjunta token a ${ruta}`, () => {
      http.get(`${GW}${ruta}`).subscribe();

      const peticion = controlador.expectOne(`${GW}${ruta}`);
      expect(peticion.request.headers.get('Authorization'))
        .toBe('Bearer token-prueba');
      expect(acquireTokenSilent).toHaveBeenCalled();

      peticion.flush({});
    });
  }

  it('no adjunta token a endpoints publicos', () => {
    const url = `${GW}/api/publico/seguimiento/RE-1`;
    http.get(url).subscribe();

    const peticion = controlador.expectOne(url);
    expect(peticion.request.headers.has('Authorization')).toBeFalse();
    expect(acquireTokenSilent).not.toHaveBeenCalled();

    peticion.flush({});
  });

  it('no adjunta token a un origen ajeno', () => {
    const url = 'https://ajeno.example.test/api/bff/envios';
    http.get(url).subscribe();

    const peticion = controlador.expectOne(url);
    expect(peticion.request.headers.has('Authorization')).toBeFalse();
    expect(acquireTokenSilent).not.toHaveBeenCalled();

    peticion.flush({});
  });

  it('utiliza el Gateway sin doble barra', () => {
    const claves = [...msalInterceptorConfigFactory().protectedResourceMap.keys()];
    expect(claves.every(c => c.startsWith(`${GW}/api/`))).toBeTrue();
    expect(claves[0]).toBe(`${GW}/api/publico/*`);
  });

  it('protege las rutas BFF y mantiene publicas las excepciones', () => {
    const mapa = msalInterceptorConfigFactory().protectedResourceMap;

    expect(mapa.get(`${GW}/api/publico/*`)).toBeNull();
    expect(mapa.get(`${GW}/api/bff/*`)).toEqual(environment.azure.scopes);
    expect(mapa.get(`${GW}/api/*`)).toEqual(environment.azure.scopes);
    expect([...mapa.values()].filter(valor => valor === null).length).toBe(1);
  });

  it('solicita nuevamente el token mediante MSAL', () => {
    const url = `${GW}/api/bff/envios`;

    http.get(url).subscribe();
    const primera = controlador.expectOne(url);
    expect(primera.request.headers.get('Authorization')).toBe('Bearer token-prueba');
    primera.flush({});

    acquireTokenSilent.and.returnValue(of({ accessToken: 'token-renovado' }));

    http.get(url).subscribe();
    const segunda = controlador.expectOne(url);
    expect(segunda.request.headers.get('Authorization')).toBe('Bearer token-renovado');
    segunda.flush({});

    expect(acquireTokenSilent).toHaveBeenCalledTimes(2);
  });
});
