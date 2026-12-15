import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { SesionService } from '../../core/auth/sesion.service';
import { Dashboard } from './dashboard';

describe('Dashboard por rol', () => {
  let fixture: ComponentFixture<Dashboard>;
  let http: HttpTestingController;
  const roles = signal<string[]>([]);

  const envio = (id: number, estado: string, fechaCreacion: string) => ({
    id,
    codigoSeguimiento: `RTX-${id}`,
    direccionDestino: `Destino ${id}`,
    estado,
    fechaCreacion
  });
  const kpis = {
    totalEnvios: 17,
    totalActivos: 9,
    totalEntregados: 8,
    leadTimePromedioHoras: 3.5,
    volumenPorHora: []
  };
  const servicio = {
    id: 1,
    nombre: 'Servicio real',
    capacidadDisponible: 7,
    capacidadMaximaDiaria: 20,
    activo: true
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: SesionService,
          useValue: {
            roles,
            nombreUsuario: signal('Ana Soto'),
            rolActivo: computed(() => roles()[0] ?? 'Sin rol'),
            tieneRol: (...permitidos: string[]) => permitidos.some((rol) => roles().includes(rol))
          }
        }
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function abrir(...rolesUsuario: string[]): void {
    roles.set(rolesUsuario);
    fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
  }

  function pedir(ruta: string, params: Record<string, string> = {}): TestRequest {
    return http.expectOne(
      (req) =>
        req.method === 'GET' &&
        req.url.endsWith(`/api/bff/${ruta}`) &&
        req.params.keys().length === Object.keys(params).length &&
        Object.entries(params).every(([clave, valor]) => req.params.get(clave) === valor)
    );
  }

  const pedirKpis = () => pedir('reportes/kpis', { rango: 'ultimas24h' });
  const pedirEnvios = (estado: string) => pedir('envios', { estado });
  const panel = () => {
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('app-panel-operativo')!;
  };
  const texto = () => panel().textContent!.replace(/\s+/g, ' ');
  const enlaces = () => Array.from(panel().querySelectorAll('a')).map((a) => a.getAttribute('href'));
  const codigos = () =>
    Array.from(panel().querySelectorAll('.filas a')).map((a) => a.textContent!.trim());
  const fallo = { status: 500, statusText: 'Error' };

  it('ADMIN ve cifras, capacidad de servicios activos y accesos', () => {
    abrir('ADMIN');
    expect(fixture.nativeElement.textContent).toContain('Bienvenido, Ana Soto');
    expect(panel().querySelectorAll('app-skeleton').length).toBe(2);

    pedirKpis().flush(kpis);
    pedir('catalogo/servicios').flush([
      servicio,
      { ...servicio, id: 2, nombre: 'Servicio inactivo', activo: false }
    ]);

    const cifras = Array.from(panel().querySelectorAll('dd')).map((dd) => dd.textContent!.trim());
    expect(cifras).toEqual(['17', '9', '8', '3,5 h']);
    expect(texto()).toContain('7 de 20 cupos disponibles');
    expect(texto()).not.toContain('Servicio inactivo');
    expect(enlaces()).toEqual(['/reportes', '/catalogo', '/envios']);
    expect(panel().querySelector('canvas, svg')).toBeNull();
  });

  it('DESPACHADOR ve tres bloques con contador, maximo 5 filas y enlaces filtrados', () => {
    abrir('DESPACHADOR');
    pedirEnvios('CREADO').flush(
      [6, 2, 4, 1, 5, 3].map((dia) => envio(dia, 'CREADO', `2026-10-0${dia}T10:00:00`))
    );
    pedirEnvios('EN_BODEGA').flush([]);
    pedirEnvios('EN_RUTA').flush([envio(9, 'EN_RUTA', '2026-10-09T10:00:00')]);

    expect(codigos()).toEqual(['RTX-1', 'RTX-2', 'RTX-3', 'RTX-4', 'RTX-5', 'RTX-9']);
    const contadores = Array.from(panel().querySelectorAll('.contador')).map((c) =>
      parseInt(c.textContent!, 10)
    );
    expect(contadores).toEqual([6, 0, 1]);
    expect(texto()).toContain('No hay envíos en bodega.');
    for (const estado of ['CREADO', 'EN_BODEGA', 'EN_RUTA']) {
      expect(enlaces()).toContain(`/envios?estado=${estado}`);
    }
    expect(enlaces()).not.toContain('/reportes');
  });

  it('OPERADOR ve bodega, ruta, cifras y acceso a Reportes', () => {
    abrir('OPERADOR');
    pedirKpis().flush(kpis);
    pedirEnvios('EN_BODEGA').flush([envio(1, 'EN_BODEGA', '2026-10-01T10:00:00')]);
    pedirEnvios('EN_RUTA').flush([]);

    expect(texto()).toContain('etiqueta de despacho');
    expect(codigos()).toEqual(['RTX-1']);
    expect(enlaces()).toContain('/reportes');
    expect(enlaces()).not.toContain('/catalogo');
  });

  it('AUDITOR ve los ultimos eventos y acceso a Auditoria', () => {
    abrir('AUDITOR');
    pedir('auditoria/eventos', { size: '5' }).flush({
      content: [
        {
          id: 1,
          codigoSeguimiento: 'RTX-77',
          estadoAnterior: 'EN_BODEGA',
          estadoNuevo: 'EN_RUTA',
          usuarioEmail: 'real@prueba.cl',
          fechaEvento: '2026-10-18T16:15:00'
        }
      ]
    });

    expect(texto()).toContain('RTX-77');
    expect(texto()).toContain('De En bodega a En ruta');
    expect(texto()).toContain('real@prueba.cl');
    expect(texto()).toContain('18-10-2026 16:15');
    expect(enlaces()).toEqual(['/auditoria']);
  });

  it('CLIENTE ve sus 5 envios mas recientes y sus accesos', () => {
    abrir('CLIENTE');
    pedir('envios').flush(
      [2, 6, 1, 4, 3, 5].map((dia) => envio(dia, 'CREADO', `2026-10-0${dia}T10:00:00`))
    );

    expect(codigos()).toEqual(['RTX-6', 'RTX-5', 'RTX-4', 'RTX-3', 'RTX-2']);
    expect(Array.from(panel().querySelectorAll('.acceso')).map((a) => a.textContent)).toEqual([
      'Crear envío',
      'Ver mis envíos',
      'Rastrear'
    ]);
    expect(enlaces()).toContain('/envios#titulo-listado');
    expect(enlaces()).toContain('/rastreo');
  });

  it('un bloque con error no impide ver los demas y permite reintentar', () => {
    abrir('ADMIN');
    pedirKpis().flush(null, fallo);
    pedir('catalogo/servicios').flush([servicio]);

    expect(panel().querySelectorAll('[role="alert"]').length).toBe(1);
    expect(panel().querySelector('dd')).toBeNull();
    expect(texto()).toContain('Servicio real');

    panel().querySelector<HTMLButtonElement>('.mensaje-error button')!.click();
    pedirKpis().flush(kpis);
    expect(panel().querySelector('[role="alert"]')).toBeNull();
    expect(panel().querySelector('dd')!.textContent).toBe('17');
  });

  it('sin backend no muestra datos de contingencia', () => {
    abrir('ADMIN');
    pedirKpis().error(new ProgressEvent('error'));
    pedir('catalogo/servicios').error(new ProgressEvent('error'));
    expect(panel().querySelectorAll('[role="alert"]').length).toBe(2);
    expect(panel().querySelector('dd, .filas')).toBeNull();

    roles.set(['AUDITOR']);
    fixture.detectChanges();
    pedir('auditoria/eventos', { size: '5' }).flush(null, fallo);
    expect(panel().querySelectorAll('[role="alert"]').length).toBe(1);
    expect(panel().querySelector('.filas')).toBeNull();
  });

  it('con respuestas vacias muestra estados vacios', () => {
    abrir('ADMIN');
    pedirKpis().flush({
      totalEnvios: 0,
      totalActivos: 0,
      totalEntregados: 0,
      leadTimePromedioHoras: 0,
      volumenPorHora: []
    });
    pedir('catalogo/servicios').flush([]);
    expect(texto()).toContain('No hay envíos creados en las últimas 24 horas.');
    expect(texto()).toContain('No hay servicios activos en el catálogo.');

    roles.set(['AUDITOR']);
    fixture.detectChanges();
    pedir('auditoria/eventos', { size: '5' }).flush({ content: [] });
    expect(texto()).toContain('No hay eventos de auditoría registrados.');
  });

  it('no presenta como promedio el lead time 0 de un periodo sin entregas', () => {
    abrir('OPERADOR');
    pedirKpis().flush({ ...kpis, totalEntregados: 0, leadTimePromedioHoras: 0 });
    pedirEnvios('EN_BODEGA').flush([]);
    pedirEnvios('EN_RUTA').flush([]);
    expect(texto()).toContain('Sin datos');
  });

  it('conserva los dos decimales del lead time informado por el backend', () => {
    abrir('OPERADOR');
    pedirKpis().flush({ ...kpis, leadTimePromedioHoras: 0.01 });
    pedirEnvios('EN_BODEGA').flush([]);
    pedirEnvios('EN_RUTA').flush([]);
    expect(texto()).toContain('0,01 h');
  });

  it('CLIENTE con un rol de personal no rotula como propios los envios de toda la red', () => {
    abrir('CLIENTE', 'DESPACHADOR');
    pedir('envios').flush([envio(1, 'CREADO', '2026-10-01T10:00:00')]);
    expect(texto()).not.toContain('Mis últimos envíos');
  });

  it('con varios roles usa la vista del rol activo', () => {
    abrir('AUDITOR', 'ADMIN');
    pedir('auditoria/eventos', { size: '5' }).flush({ content: [] });
    expect(enlaces()).toEqual(['/auditoria']);
  });

  it('sin roles indica solicitar acceso y no consulta el backend', () => {
    abrir();
    expect(texto()).toContain('Solicita acceso al administrador');
    expect(enlaces()).toEqual([]);
  });
});
