import { MsalGuard } from '@azure/msal-angular';
import { provideRouter, Router } from '@angular/router';
import { Component, Type, reflectComponentType } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { routes } from './app.routes';
import { PERMISOS } from './core/auth/roles';
import { SesionService } from './core/auth/sesion.service';
import { Landing } from './features/landing/landing';
import { RastreoComponent } from './features/rastreo/rastreo.component';

@Component({ template: '' })
class PaginaPrueba {}

describe('app.routes', () => {
  const ruta = (p: string) => routes.find(r => r.path === p);

  it('cotizarEsPublicaYDiferida', () => {
    const r = ruta('cotizar');
    expect(r?.loadComponent).toBeDefined();
    expect(r?.component).toBeUndefined();
    expect(r?.canActivate ?? []).toEqual([]);
    expect(routes.indexOf(r!)).toBeLessThan(routes.findIndex(x => x.path === '**'));
  });

  it('enviosDiferidaConGuard', () => {
    const r = ruta('envios');
    expect(r?.loadComponent).toBeDefined();
    expect(r?.component).toBeUndefined();
    expect(r?.canActivate?.length).toBe(2);
    expect(r?.canActivate?.[0]).toBe(MsalGuard);
  });

  it('bodegaEsDiferidaConMsalGuardYRolesGuard', () => {
    const r = ruta('bodega');
    expect(r?.loadComponent).toBeDefined();
    expect(r?.component).toBeUndefined();
    expect(r?.canActivate?.length).toBe(2);
    expect(r?.canActivate?.[0]).toBe(MsalGuard);
    expect(routes.indexOf(r!)).toBeLessThan(routes.findIndex(x => x.path === '**'));
  });

  it('landingYRastreoPermanecenEnElChunkInicialSinGuards', () => {
    const publicas = [
      { path: '', componente: Landing },
      { path: 'rastreo', componente: RastreoComponent },
      { path: 'rastreo/:codigo', componente: RastreoComponent }
    ];

    for (const { path, componente } of publicas) {
      const r = ruta(path);
      expect(r?.component).withContext(path).toBe(componente);
      expect(r?.loadComponent).withContext(path).toBeUndefined();
      expect(r?.canActivate ?? []).withContext(path).toEqual([]);
    }
  });

  it('loginYAccesoDenegadoSonPublicasYDiferidas', () => {
    for (const path of ['login', 'acceso-denegado']) {
      const r = ruta(path);
      expect(r?.loadComponent).withContext(path).toBeDefined();
      expect(r?.component).withContext(path).toBeUndefined();
      expect(r?.canActivate ?? []).withContext(path).toEqual([]);
    }
  });

  it('cadaRutaDiferidaResuelveSuComponente', async () => {
    const selectores: Record<string, string> = {
      'login': 'app-login',
      'cotizar': 'app-cotizar',
      'catalogo': 'app-catalogo',
      'auditoria': 'app-auditoria',
      'auditoria/:envioId': 'app-auditoria',
      'reportes': 'app-reportes',
      'dashboard': 'app-dashboard',
      'envios/preregistro/:codigo': 'app-guia-preregistro',
      'envios': 'app-shipments',
      'bodega': 'app-bodega',
      'acceso-denegado': 'ng-component'
    };
    const diferidas = routes.filter(r => r.loadComponent);
    expect(diferidas.map(r => r.path)).toEqual(Object.keys(selectores));

    for (const r of diferidas) {
      const componente = await r.loadComponent!() as Type<unknown>;
      expect(reflectComponentType(componente)?.selector).withContext(r.path!).toBe(selectores[r.path!]);
    }
  });

  describe('rutas protegidas', () => {
    const protegidas: { path: string; url: string; roles?: readonly string[] }[] = [
      { path: 'catalogo', url: '/catalogo' },
      { path: 'auditoria', url: '/auditoria', roles: PERMISOS.AUDITORIA },
      { path: 'auditoria/:envioId', url: '/auditoria/1', roles: PERMISOS.AUDITORIA_ENVIO },
      { path: 'reportes', url: '/reportes', roles: PERMISOS.REPORTES },
      { path: 'dashboard', url: '/dashboard', roles: PERMISOS.DASHBOARD },
      { path: 'envios/preregistro/:codigo', url: '/envios/preregistro/ABC', roles: PERMISOS.PREREGISTRO },
      { path: 'envios', url: '/envios', roles: PERMISOS.ENVIOS },
      { path: 'bodega', url: '/bodega', roles: PERMISOS.BODEGA }
    ];
    let msalGuard: jasmine.SpyObj<MsalGuard>;
    let sesion: jasmine.SpyObj<SesionService>;

    beforeEach(() => {
      msalGuard = jasmine.createSpyObj<MsalGuard>('MsalGuard', ['canActivate']);
      sesion = jasmine.createSpyObj<SesionService>('SesionService', ['tieneRol']);
    });

    for (const { path, url, roles } of protegidas) {
      it(`${path} es diferida y no descarga su componente si un guard la rechaza`, async () => {
        const original = ruta(path)!;
        expect(original.component).toBeUndefined();
        expect(original.canActivate?.[0]).toBe(MsalGuard);
        expect(original.canActivate?.length).toBe(roles ? 2 : 1);

        const cargar = jasmine.createSpy('loadComponent').and.resolveTo(PaginaPrueba);
        TestBed.configureTestingModule({
          providers: [
            provideRouter([
              { ...original, loadComponent: cargar },
              { path: 'acceso-denegado', component: PaginaPrueba }
            ]),
            { provide: MsalGuard, useValue: msalGuard },
            { provide: SesionService, useValue: sesion }
          ]
        });
        const router = TestBed.inject(Router);

        msalGuard.canActivate.and.returnValue(of(false));
        sesion.tieneRol.and.returnValue(true);
        expect(await router.navigateByUrl(url)).toBeFalse();
        expect(cargar).not.toHaveBeenCalled();

        msalGuard.canActivate.and.returnValue(of(true));
        if (roles) {
          sesion.tieneRol.and.returnValue(false);
          await router.navigateByUrl(url);
          expect(router.url).toBe('/acceso-denegado');
          expect(sesion.tieneRol).toHaveBeenCalledWith(...roles);
          expect(cargar).not.toHaveBeenCalled();
          sesion.tieneRol.and.returnValue(true);
        }

        expect(await router.navigateByUrl(url)).toBeTrue();
        expect(router.url).toBe(url);
        expect(cargar).toHaveBeenCalledTimes(1);
      });
    }
  });
});
