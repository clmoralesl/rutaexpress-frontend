import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { ViewportScroller } from '@angular/common';
import { App } from './app';
import { SesionService } from './core/auth/sesion.service';
import { AvisosEnvioService } from './core/services/avisos-envio.service';
import { inicializarOffsetScroll } from './app.config';

describe('App', () => {
  let router: Router;

  const fakeSesionService = {
    autenticado: signal(false),
    nombreUsuario: signal('Usuario'),
    roles: signal([]),
    rolActivo: signal('Sin rol'),
    tieneRol: () => false,
    iniciarSesion: jasmine.createSpy('iniciarSesion'),
    cerrarSesion: jasmine.createSpy('cerrarSesion')
  };

  beforeEach(async () => {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('rutaexpress_login_completado');
      sessionStorage.removeItem('rutaexpress_url_retorno');
    }

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: SesionService, useValue: fakeSesionService },
        {
          provide: AvisosEnvioService,
          useValue: { visibles: signal([]), restantes: signal(0), cerrar: () => {} }
        }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    spyOn(router, 'navigateByUrl');
  });

  afterEach(() => {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('rutaexpress_sesion_cerrada');
      sessionStorage.removeItem('rutaexpress_login_completado');
      sessionStorage.removeItem('rutaexpress_url_retorno');
    }
  });

  it('debe crearse correctamente', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  describe('Navegacion de retorno tras login (Criterio 5)', () => {
    it('debe navegar a la URL solicitada originalmente cuando existe rutaexpress_url_retorno', () => {
      sessionStorage.setItem('rutaexpress_login_completado', 'true');
      sessionStorage.setItem('rutaexpress_url_retorno', '/envios');

      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();

      expect(router.navigateByUrl).toHaveBeenCalledWith('/envios');
      expect(sessionStorage.getItem('rutaexpress_login_completado')).toBeNull();
      expect(sessionStorage.getItem('rutaexpress_url_retorno')).toBeNull();
    });

    it('debe navegar a /dashboard si no hay urlRetorno almacenada', () => {
      sessionStorage.setItem('rutaexpress_login_completado', 'true');

      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();

      expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);
      expect(sessionStorage.getItem('rutaexpress_login_completado')).toBeNull();
    });

    it('debe navegar a /dashboard como fallback si urlRetorno era /login', () => {
      sessionStorage.setItem('rutaexpress_login_completado', 'true');
      sessionStorage.setItem('rutaexpress_url_retorno', '/login');

      const fixture = TestBed.createComponent(App);
      fixture.detectChanges();

      expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);
    });
  });

  describe('Regreso tras cerrar sesion (issue #149)', () => {
    it('abre el login con el aviso y consume la marca', () => {
      sessionStorage.setItem('rutaexpress_sesion_cerrada', 'true');

      TestBed.createComponent(App).detectChanges();

      expect(router.navigate).toHaveBeenCalledOnceWith(['/login'], { queryParams: { sesionCerrada: true } });
      expect(sessionStorage.getItem('rutaexpress_sesion_cerrada')).toBeNull();
    });

    it('un inicio de sesion completado prevalece sobre una marca de cierre anterior', () => {
      sessionStorage.setItem('rutaexpress_sesion_cerrada', 'true');
      sessionStorage.setItem('rutaexpress_login_completado', 'true');

      TestBed.createComponent(App).detectChanges();

      expect(router.navigate).toHaveBeenCalledOnceWith(['/dashboard']);
      expect(sessionStorage.getItem('rutaexpress_sesion_cerrada')).toBeNull();
    });

    it('una visita normal a la portada no redirige', () => {
      TestBed.createComponent(App).detectChanges();

      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  describe('inicializarOffsetScroll', () => {
    let mockScroller: jasmine.SpyObj<ViewportScroller>;

    beforeEach(() => {
      mockScroller = jasmine.createSpyObj<ViewportScroller>('ViewportScroller', ['setOffset']);
    });

    it('debe registrar una función de cálculo de offset en ViewportScroller', () => {
      const calculador = inicializarOffsetScroll(mockScroller);

      expect(mockScroller.setOffset).toHaveBeenCalledTimes(1);
      expect(typeof calculador).toBe('function');
    });

    it('debe retornar [0, 64] como valor de respaldo cuando app-navbar no existe en el DOM', () => {
      const calculador = inicializarOffsetScroll(mockScroller);
      const resultado = calculador();

      expect(resultado).toEqual([0, 64]);
    });

    it('debe retornar [0, altura] dinámicamente cuando app-navbar está presente en el DOM', () => {
      const dummyNavbar = document.createElement('app-navbar');
      spyOn(dummyNavbar, 'getBoundingClientRect').and.returnValue({
        height: 65,
        width: 1200,
        top: 0,
        bottom: 65,
        left: 0,
        right: 1200,
        x: 0,
        y: 0,
        toJSON: () => {}
      });
      document.body.appendChild(dummyNavbar);

      const calculador = inicializarOffsetScroll(mockScroller);
      const resultado = calculador();

      expect(resultado).toEqual([0, 65]);

      document.body.removeChild(dummyNavbar);
    });
  });
});
