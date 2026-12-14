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
        getAllAccounts: jasmine.createSpy('getAllAccounts').and.returnValue([])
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
      sessionStorage.removeItem('access_token');
      sessionStorage.removeItem('rutaexpress_url_retorno');
      sessionStorage.removeItem('rutaexpress_login_completado');
    }
  });

  it('debe crearse correctamente', () => {
    expect(service).toBeTruthy();
  });

  describe('obtenerRoles', () => {
    it('debe retornar un arreglo vacio si no hay cuenta activa ni en lista', () => {
      mockMsalService.instance.getActiveAccount.and.returnValue(null);
      mockMsalService.instance.getAllAccounts.and.returnValue([]);

      expect(service.obtenerRoles()).toEqual([]);
      expect(service.obtenerRolActivo()).toBe('Sin rol');
    });

    it('debe retornar roles desde idTokenClaims cuando es un arreglo', () => {
      const cuenta = {
        name: 'Carlos Morales',
        idTokenClaims: {
          roles: ['ADMIN', 'OPERADOR']
        }
      };
      mockMsalService.instance.getActiveAccount.and.returnValue(cuenta);

      const roles = service.obtenerRoles();
      expect(roles).toEqual(['ADMIN', 'OPERADOR']);
      expect(service.obtenerRolActivo()).toBe('ADMIN');
      expect(service.tieneRol('ADMIN')).toBeTrue();
      expect(service.tieneRol('CLIENTE')).toBeFalse();
    });

    it('debe retornar rol unico cuando idTokenClaims.roles es un string', () => {
      const cuenta = {
        name: 'Operador Bodega',
        idTokenClaims: {
          roles: 'OPERADOR'
        }
      };
      mockMsalService.instance.getActiveAccount.and.returnValue(cuenta);

      expect(service.obtenerRoles()).toEqual(['OPERADOR']);
      expect(service.obtenerRolActivo()).toBe('OPERADOR');
    });

    it('debe soportar la claim role (singular) como alternativa', () => {
      const cuenta = {
        name: 'Auditor Logistico',
        idTokenClaims: {
          role: ['AUDITOR']
        }
      };
      mockMsalService.instance.getActiveAccount.and.returnValue(cuenta);

      expect(service.obtenerRoles()).toEqual(['AUDITOR']);
    });

    it('debe retornar vacio si idTokenClaims no contiene roles', () => {
      const cuenta = {
        name: 'Usuario Comun',
        idTokenClaims: {}
      };
      mockMsalService.instance.getActiveAccount.and.returnValue(cuenta);

      expect(service.obtenerRoles()).toEqual([]);
    });

    it('no debe depender de sessionStorage para obtener los roles (Criterio 3)', () => {
      sessionStorage.setItem('access_token', 'token_invalido_que_no_debe_leerse');
      mockMsalService.instance.getActiveAccount.and.returnValue({
        idTokenClaims: { roles: ['CLIENTE'] }
      });

      expect(service.obtenerRoles()).toEqual(['CLIENTE']);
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
  });
});
