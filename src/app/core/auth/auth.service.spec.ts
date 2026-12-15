import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MsalService } from '@azure/msal-angular';
import { of } from 'rxjs';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let mockMsalService: any;
  let mockRouter: any;

  beforeEach(() => {
    mockMsalService = {
      instance: {
        getActiveAccount: jasmine.createSpy('getActiveAccount').and.returnValue(null),
        getAllAccounts: jasmine.createSpy('getAllAccounts').and.returnValue([]),
        acquireTokenSilent: jasmine.createSpy('acquireTokenSilent')
      },
      loginRedirect: jasmine.createSpy('loginRedirect').and.returnValue(of(void 0)),
      logoutRedirect: jasmine.createSpy('logoutRedirect').and.returnValue(of(void 0))
    };

    mockRouter = {
      navigate: jasmine.createSpy('navigate'),
      navigateByUrl: jasmine.createSpy('navigateByUrl')
    };

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: MsalService, useValue: mockMsalService },
        { provide: Router, useValue: mockRouter }
      ]
    });

    service = TestBed.inject(AuthService);

    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('access_token');
      sessionStorage.removeItem('rutaexpress_url_retorno');
      sessionStorage.removeItem('rutaexpress_login_completado');
    }
  });

  afterEach(() => {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('rutaexpress_sesion_cerrada');
      sessionStorage.removeItem('access_token');
      sessionStorage.removeItem('rutaexpress_url_retorno');
      sessionStorage.removeItem('rutaexpress_login_completado');
    }
  });

  it('debe crearse correctamente', () => {
    expect(service).toBeTruthy();
  });

  describe('obtenerRoles', () => {
    function configurarToken(roles: string[]): void {
      mockMsalService.instance.getActiveAccount.and.returnValue({
        homeAccountId: 'cuenta-prueba'
      });

      const payload = btoa(JSON.stringify({ roles }));

      mockMsalService.instance.acquireTokenSilent.and.resolveTo({
        accessToken: `header.${payload}.signature`
      });
    }

    it('retorna vacio sin cuenta activa', async () => {
      await service.cargarRoles();
      expect(service.obtenerRoles()).toEqual([]);
      expect(service.obtenerRolActivo()).toBe('Sin rol');
    });

    it('obtiene roles del token adquirido mediante MSAL', async () => {
      configurarToken(['ADMIN', 'OPERADOR']);
      await service.cargarRoles();

      expect(service.obtenerRoles()).toEqual(['ADMIN', 'OPERADOR']);
      expect(service.obtenerRolActivo()).toBe('ADMIN');
      expect(service.tieneRol('ADMIN')).toBeTrue();
      expect(service.tieneRol('CLIENTE')).toBeFalse();
      expect(mockMsalService.instance.acquireTokenSilent)
        .toHaveBeenCalled();
    });

    it('normaliza el prefijo ROLE_', async () => {
      configurarToken(['ROLE_ADMIN']);
      await service.cargarRoles();
      expect(service.obtenerRoles()).toEqual(['ADMIN']);
      expect(service.tieneRol('ROLE_ADMIN')).toBeTrue();
      expect(service.tieneRol('ADMIN')).toBeTrue();
      expect(service.tieneRol('ROLE_CLIENTE')).toBeFalse();
    });

    it('retorna vacio cuando el token no contiene roles', async () => {
      configurarToken([]);
      await service.cargarRoles();
      expect(service.obtenerRoles()).toEqual([]);
    });

    it('no conserva roles al cambiar de cuenta', async () => {
      configurarToken(['ADMIN']);
      await service.cargarRoles();

      mockMsalService.instance.getActiveAccount.and.returnValue({
        homeAccountId: 'otra-cuenta'
      });

      expect(service.obtenerRoles()).toEqual([]);
      expect(service.tieneRol('ADMIN')).toBeFalse();
    });

    it('limpia los roles al cerrar sesion', async () => {
      configurarToken(['ADMIN']);
      await service.cargarRoles();

      service.cerrarSesion();

      expect(service.obtenerRoles()).toEqual([]);
    });

    it('rechaza un token con formato invalido', async () => {
      configurarToken(['ADMIN']);
      await service.cargarRoles();

      mockMsalService.instance.acquireTokenSilent.and.resolveTo({
        accessToken: 'token-invalido'
      });

      await service.cargarRoles();
      expect(service.obtenerRoles()).toEqual([]);
    });

    it('descarta una adquisicion pendiente despues del logout', async () => {
      configurarToken(['ADMIN']);

      const carga = service.cargarRoles();
      service.cerrarSesion();
      await carga;

      expect(service.obtenerRoles()).toEqual([]);
    });

    it('no depende del token manual de sessionStorage', async () => {
      sessionStorage.setItem('access_token', 'token_invalido');
      configurarToken(['CLIENTE']);
      await service.cargarRoles();
      expect(service.obtenerRoles()).toEqual(['CLIENTE']);
    });

    it('no concede roles si falla la adquisicion del token', async () => {
      configurarToken(['ADMIN']);
      await service.cargarRoles();

      mockMsalService.instance.acquireTokenSilent.and.rejectWith(
        new Error('Token expirado')
      );

      await service.cargarRoles();
      expect(service.obtenerRoles()).toEqual([]);
    });
  });

  describe('iniciarSesion y cerrarSesion', () => {
    it('debe almacenar urlRetorno en sessionStorage al iniciar sesion si se especifica', () => {
      service.iniciarSesion('/envios');

      expect(sessionStorage.getItem('rutaexpress_url_retorno')).toBe('/envios');
      expect(mockMsalService.loginRedirect).toHaveBeenCalled();
    });

    it('debe limpiar sessionStorage al cerrar sesion y llamar a logoutRedirect', () => {
      sessionStorage.setItem('rutaexpress_url_retorno', '/reportes');
      sessionStorage.setItem('rutaexpress_login_completado', 'true');
      sessionStorage.setItem('access_token', 'algun_token');

      service.cerrarSesion();

      expect(sessionStorage.getItem('rutaexpress_url_retorno')).toBeNull();
      expect(sessionStorage.getItem('rutaexpress_login_completado')).toBeNull();
      expect(sessionStorage.getItem('access_token')).toBeNull();
      expect(mockMsalService.logoutRedirect).toHaveBeenCalled();
    });

    it('entrega la cuenta activa a MSAL para que Microsoft no pida elegirla', () => {
      const cuenta = { homeAccountId: 'cuenta-prueba', loginHint: 'indicio-prueba' };
      mockMsalService.instance.getActiveAccount.and.returnValue(cuenta);

      service.cerrarSesion();

      expect(mockMsalService.logoutRedirect).toHaveBeenCalledOnceWith(
        jasmine.objectContaining({ account: cuenta, postLogoutRedirectUri: window.location.origin + '/' })
      );
    });

    it('usa la primera cuenta registrada cuando no hay una activa', () => {
      const cuenta = { homeAccountId: 'cuenta-registrada' };
      mockMsalService.instance.getAllAccounts.and.returnValue([cuenta]);

      service.cerrarSesion();

      expect(mockMsalService.logoutRedirect).toHaveBeenCalledOnceWith(
        jasmine.objectContaining({ account: cuenta })
      );
    });

    it('deja marcado el cierre para volver al login', () => {
      service.cerrarSesion();

      expect(sessionStorage.getItem('rutaexpress_sesion_cerrada')).toBe('true');
    });
  });
});
