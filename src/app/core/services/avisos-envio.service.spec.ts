import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import { MsalService } from '@azure/msal-angular';
import { InteractionRequiredAuthError } from '@azure/msal-browser';
import { CLAVE_AVISOS_ENVIO } from '../auth/auth.service';
import { SesionService } from '../auth/sesion.service';
import { AvisoEnvio, AvisosEnvioService } from './avisos-envio.service';

const URL_AVISOS = '/api/bff/envios/avisos';
const aviso = (eventoId: string, envioId: number, estado = 'EN_RUTA'): AvisoEnvio => ({
  eventoId, envioId, estado, codigoSeguimiento: `RTX-2026-00000${envioId}`
});

describe('AvisosEnvioService', () => {
  let http: HttpTestingController;
  let servicio: AvisosEnvioService;
  let cuenta: { homeAccountId: string };
  const autenticado = signal(true);
  const roles = signal<string[]>(['CLIENTE']);
  const instance = jasmine.createSpyObj('instance', ['getActiveAccount', 'acquireTokenSilent', 'acquireTokenRedirect', 'loginRedirect']);

  function crear(): void {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MsalService, useValue: { instance } },
        {
          provide: SesionService,
          useValue: { autenticado, tieneRol: (...r: string[]) => r.some((x) => roles().includes(x)) }
        }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    servicio = TestBed.inject(AvisosEnvioService);
    TestBed.tick();
    flushMicrotasks();
  }

  const pendiente = (): TestRequest => http.expectOne((r) => r.url.endsWith(URL_AVISOS));
  const sinConsultas = (): void => { http.expectNone((r) => r.url.endsWith(URL_AVISOS)); };
  const siguiente = (ms = 1000): TestRequest => { tick(ms); flushMicrotasks(); return pendiente(); };

  beforeEach(() => {
    sessionStorage.removeItem(CLAVE_AVISOS_ENVIO);
    cuenta = { homeAccountId: 'ana' };
    autenticado.set(true);
    roles.set(['CLIENTE']);
    instance.getActiveAccount.and.callFake(() => cuenta);
    instance.acquireTokenSilent.and.resolveTo({ accessToken: 'token-prueba' });
    instance.acquireTokenRedirect.calls.reset();
    instance.loginRedirect.calls.reset();
  });

  afterEach(() => sessionStorage.removeItem(CLAVE_AVISOS_ENVIO));

  it('pide un cursor, lo reenvia y muestra el aviso recibido', fakeAsync(() => {
    crear();
    const primera = pendiente();
    expect(primera.request.headers.get('Authorization')).toBe('Bearer token-prueba');
    expect(primera.request.params.has('cursor')).toBeFalse();
    primera.flush({ cursor: 'c-1', avisos: [] });

    const segunda = siguiente();
    expect(segunda.request.params.get('cursor')).toBe('c-1');
    segunda.flush({ cursor: 'c-2', avisos: [aviso('e1', 1)] });
    expect(servicio.visibles().map((a) => a.eventoId)).toEqual(['e1']);
    TestBed.resetTestingModule();
  }));

  it('un nuevo cambio del mismo envio reemplaza su aviso y se muestran tres como maximo', fakeAsync(() => {
    crear();
    pendiente().flush({ cursor: 'c-1', avisos: [aviso('e1', 1, 'EN_BODEGA'), aviso('e2', 2), aviso('e3', 3), aviso('e4', 4), aviso('e5', 1)] });
    expect(servicio.visibles().map((a) => a.eventoId)).toEqual(['e5', 'e4', 'e3']);
    expect(servicio.restantes()).toBe(1);
    servicio.cerrar('e5');
    expect(servicio.visibles().map((a) => a.eventoId)).toEqual(['e4', 'e3', 'e2']);
    expect(servicio.restantes()).toBe(0);
    TestBed.resetTestingModule();
  }));

  it('conserva avisos y cursor al recargar, y los descarta si cambia la cuenta', fakeAsync(() => {
    crear();
    pendiente().flush({ cursor: 'c-9', avisos: [aviso('e1', 1)] });
    crear();
    expect(servicio.visibles().length).toBe(1);
    expect(pendiente().request.params.get('cursor')).toBe('c-9');

    cuenta = { homeAccountId: 'luis' };
    crear();
    expect(servicio.visibles()).toEqual([]);
    expect(pendiente().request.params.has('cursor')).toBeFalse();
    TestBed.resetTestingModule();
  }));

  it('no consulta sin sesion ni con otros roles, y se detiene al perder la sesion', fakeAsync(() => {
    roles.set(['DESPACHADOR']);
    crear();
    sinConsultas();

    roles.set(['CLIENTE']);
    TestBed.tick();
    flushMicrotasks();
    const consulta = pendiente();
    autenticado.set(false);
    TestBed.tick();
    expect(consulta.cancelled).toBeTrue();
    tick(120000);
    sinConsultas();
  }));

  it('ante fallos del servidor espera cada vez mas, hasta un minuto', fakeAsync(() => {
    crear();
    let consulta = pendiente();
    for (const espera of [5000, 10000, 20000, 40000, 60000, 60000]) {
      consulta.flush(null, { status: 503, statusText: 'No disponible' });
      tick(espera - 1);
      flushMicrotasks();
      sinConsultas();
      consulta = siguiente(1);
    }
    TestBed.resetTestingModule();
  }));

  for (const status of [401, 403, 404]) {
    it(`se detiene en silencio ante ${status}`, fakeAsync(() => {
      crear();
      pendiente().flush(null, { status, statusText: 'x' });
      tick(120000);
      sinConsultas();
      expect(instance.loginRedirect).not.toHaveBeenCalled();
    }));
  }

  it('si Microsoft exige interaccion se detiene sin redirigir', fakeAsync(() => {
    instance.acquireTokenSilent.and.rejectWith(new InteractionRequiredAuthError('interaction_required', 'correlacion-prueba'));
    crear();
    tick(120000);
    sinConsultas();
    expect(instance.acquireTokenRedirect).not.toHaveBeenCalled();
    expect(instance.loginRedirect).not.toHaveBeenCalled();
  }));

  it('un cursor rechazado se descarta y se pide otro', fakeAsync(() => {
    crear();
    pendiente().flush({ cursor: 'c-1', avisos: [] });
    siguiente().flush(null, { status: 400, statusText: 'x' });
    expect(siguiente(5000).request.params.has('cursor')).toBeFalse();
    TestBed.resetTestingModule();
  }));
});
