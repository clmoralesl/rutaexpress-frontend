import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { SesionService } from './sesion.service';
import { rolesGuard } from './roles.guard';

describe('rolesGuard', () => {
  let mockSesionService: jasmine.SpyObj<SesionService>;
  let mockRouter: jasmine.SpyObj<Router>;

  beforeEach(() => {
    mockSesionService = jasmine.createSpyObj('SesionService', ['tieneRol']);
    mockRouter = jasmine.createSpyObj('Router', ['parseUrl']);

    TestBed.configureTestingModule({
      providers: [
        { provide: SesionService, useValue: mockSesionService },
        { provide: Router, useValue: mockRouter }
      ]
    });
  });

  it('permite el acceso si el usuario cuenta con el rol requerido', () => {
    mockSesionService.tieneRol.and.returnValue(true);

    const guard = rolesGuard('ADMIN', 'DESPACHADOR', 'OPERADOR');
    const resultado = TestBed.runInInjectionContext(() => guard(null as any, null as any));

    expect(resultado).toBeTrue();
    expect(mockSesionService.tieneRol).toHaveBeenCalledWith('ADMIN', 'DESPACHADOR', 'OPERADOR');
  });

  it('redirige a /acceso-denegado si el usuario no cuenta con el rol requerido', () => {
    mockSesionService.tieneRol.and.returnValue(false);
    const mockUrlTree = {} as UrlTree;
    mockRouter.parseUrl.and.returnValue(mockUrlTree);

    const guard = rolesGuard('ADMIN', 'DESPACHADOR');
    const resultado = TestBed.runInInjectionContext(() => guard(null as any, null as any));

    expect(resultado).toBe(mockUrlTree);
    expect(mockRouter.parseUrl).toHaveBeenCalledWith('/acceso-denegado');
  });
});
