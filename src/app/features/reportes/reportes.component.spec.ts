import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { ReportesComponent } from './reportes.component';
import {
  KpisResumen,
  RendimientoCourier,
  ReportesService,
  TopServicio
} from '../../core/services/reportes.service';
import { AuthService } from '../../core/auth/auth.service';

describe('ReportesComponent', () => {
  let component: ReportesComponent;
  let fixture: ComponentFixture<ReportesComponent>;
  let reportesService: jasmine.SpyObj<ReportesService>;
  let authService: jasmine.SpyObj<AuthService>;

  const mockKpis: KpisResumen = {
    leadTimePromedioHoras: 5.26,
    tasaCumplimiento: 97.4,
    totalEnvios: 8,
    totalActivos: 6,
    totalEntregados: 2,
    totalCancelados: 0,
    distribucionPorEstado: {
      CREADO: 5,
      ACEPTADO: 1,
      EN_BODEGA: 0,
      EN_RUTA: 0,
      ENTREGADO: 2,
      CANCELADO: 0
    },
    volumenPorHora: [
      { hora: '14:00', cantidad: 5 },
      { hora: '17:00', cantidad: 3 }
    ]
  };

  const mockTopServicios: TopServicio[] = [
    { servicioNombre: 'Envio Express 24 Horas', cantidadEnvios: 5, porcentajeTotal: 62.5 },
    { servicioNombre: 'Envio Estandar 48-72 Horas', cantidadEnvios: 3, porcentajeTotal: 37.5 }
  ];

  const mockRendimiento: RendimientoCourier[] = [
    {
      usuarioEmail: 'courier_santiago@rutaexpress.cl',
      usuarioRol: 'COURIER',
      totalGestionados: 12,
      totalEntregados: 11,
      totalCancelados: 1,
      tasaEfectividad: 91.7
    }
  ];

  beforeEach(async () => {
    const repSpy = jasmine.createSpyObj('ReportesService', [
      'obtenerKpis',
      'obtenerTopServicios',
      'obtenerRendimientoCouriers'
    ]);

    repSpy.obtenerKpis.and.returnValue(of(mockKpis));
    repSpy.obtenerTopServicios.and.returnValue(of(mockTopServicios));
    repSpy.obtenerRendimientoCouriers.and.returnValue(of(mockRendimiento));

    const authSpy = jasmine.createSpyObj('AuthService', ['tieneRol', 'obtenerRolActivo']);
    authSpy.tieneRol.and.returnValue(true);
    authSpy.obtenerRolActivo.and.returnValue('ROLE_ADMIN');

    await TestBed.configureTestingModule({
      imports: [ReportesComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ReportesService, useValue: repSpy },
        { provide: AuthService, useValue: authSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ReportesComponent);
    component = fixture.componentInstance;
    reportesService = TestBed.inject(ReportesService) as jasmine.SpyObj<ReportesService>;
    authService = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    fixture.detectChanges();
  });

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const insignia = () =>
    (fixture.nativeElement as HTMLElement).querySelector('.origen-datos-badge')?.textContent ?? '';
  const botonesReintentar = () =>
    (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('app-empty-state button');

  it('debe crearse correctamente el componente de reportes', () => {
    expect(component).toBeTruthy();
    expect(component.rangoSeleccionado()).toBe('ultimas24h');
  });

  it('debe cargar los reportes iniciales y formatear KPIs correctamente', () => {
    expect(reportesService.obtenerKpis).toHaveBeenCalledWith('ultimas24h');
    expect(reportesService.obtenerTopServicios).toHaveBeenCalledWith('ultimas24h');
    expect(reportesService.obtenerRendimientoCouriers).toHaveBeenCalled();

    expect(component.leadTimeFormateado()).toBe('5.3 hrs');
    expect(component.tasaCumplimientoFormateada()).toBe('97.4%');
    expect(insignia()).toContain('En Linea');
    expect(texto()).not.toContain('Facturacion');
  });

  it('muestra Sin datos cuando no hay envios para calcular la tasa ni el lead time', () => {
    component.kpis.set({ ...mockKpis, leadTimePromedioHoras: null, tasaCumplimiento: null });
    fixture.detectChanges();

    const valores = Array.from(fixture.nativeElement.querySelectorAll('.valor-kpi'), (e) =>
      (e as HTMLElement).textContent?.trim()
    );
    expect(valores.slice(0, 2)).toEqual(['Sin datos', 'Sin datos']);
  });

  it('conserva la tasa 0 cuando hay cancelados y ninguna entrega', () => {
    component.kpis.set({ ...mockKpis, tasaCumplimiento: 0 });

    expect(component.tasaCumplimientoFormateada()).toBe('0.0%');
  });

  it('debe calcular los segmentos de la dona de distribucion de estados', () => {
    const segmentos = component.segmentosDona();
    expect(segmentos.length).toBe(3); // CREADO (5), ACEPTADO (1), ENTREGADO (2)

    const creado = segmentos.find(s => s.estado === 'CREADO');
    expect(creado).toBeDefined();
    expect(creado?.cantidad).toBe(5);
    expect(creado?.porcentaje).toBe(62.5);
    expect(creado?.pathD).toContain('M');

    const entregado = segmentos.find(s => s.estado === 'ENTREGADO');
    expect(entregado).toBeDefined();
    expect(entregado?.cantidad).toBe(2);
    expect(entregado?.porcentaje).toBe(25);
  });

  it('debe calcular puntos, barras y curvas para el grafico de volumen', () => {
    const datos = component.datosGraficoVolumen();
    expect(datos.puntos.length).toBe(2);
    expect(datos.pathLinea).toContain('M');
    expect(datos.pathArea).toContain('Z');
    expect(datos.maxValor).toBeGreaterThanOrEqual(5);

    expect(datos.puntos[0].item.hora).toBe('14:00');
    expect(datos.puntos[0].item.cantidad).toBe(5);
    expect(datos.puntos[1].item.hora).toBe('17:00');
  });

  it('debe permitir cambiar de rango temporal y recargar metricas', () => {
    component.cambiarRango('ultimos7dias');

    expect(component.rangoSeleccionado()).toBe('ultimos7dias');
    expect(reportesService.obtenerKpis).toHaveBeenCalledWith('ultimos7dias');
    expect(reportesService.obtenerTopServicios).toHaveBeenCalledWith('ultimos7dias');
  });

  it('debe alternar la seleccion de estados en la leyenda o dona', () => {
    expect(component.estadoSeleccionado()).toBeNull();

    component.estadoSeleccionado.set('ENTREGADO');
    expect(component.estadoSeleccionado()).toBe('ENTREGADO');

    component.estadoSeleccionado.set(null);
    expect(component.estadoSeleccionado()).toBeNull();
  });

  it('debe alternar la seleccion de puntos en el grafico de volumen', () => {
    expect(component.puntoSeleccionadoVolumen()).toBeNull();

    component.puntoSeleccionadoVolumen.set(mockKpis.volumenPorHora[0]);
    expect(component.puntoSeleccionadoVolumen()?.hora).toBe('14:00');

    component.puntoSeleccionadoVolumen.set(null);
    expect(component.puntoSeleccionadoVolumen()).toBeNull();
  });

  it('muestra un periodo vacio valido sin inventar cifras', () => {
    reportesService.obtenerKpis.and.returnValue(of({
      ...mockKpis, totalEnvios: 0, totalActivos: 0, totalEntregados: 0, distribucionPorEstado: {}, volumenPorHora: []
    }));
    reportesService.obtenerTopServicios.and.returnValue(of([]));
    reportesService.obtenerRendimientoCouriers.and.returnValue(of([]));

    component.cargarReportes('ultimas24h');
    fixture.detectChanges();

    expect(texto()).toContain('Sin envíos en este periodo');
    expect(texto()).toContain('No se registran servicios para el periodo seleccionado.');
    expect(fixture.nativeElement.querySelector('.grid-resumen-kpis')).toBeNull();
    expect(botonesReintentar().length).toBe(0);
    expect(insignia()).toContain('En Linea');
  });

  it('no afirma En Linea mientras espera al servidor', () => {
    reportesService.obtenerKpis.and.returnValue(new Subject<KpisResumen>());
    component.cargarReportes('ultimas24h');
    fixture.detectChanges();
    expect(insignia()).not.toContain('En Linea');
  });

  it('un fallo parcial conserva los KPIs reales y reintenta solo el bloque fallido', () => {
    reportesService.obtenerTopServicios.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 500 }))
    );
    component.cargarReportes('ultimas24h');
    fixture.detectChanges();

    expect(component.kpis()).toEqual(mockKpis);
    expect(insignia()).toContain('Datos incompletos');
    expect(botonesReintentar().length).toBe(1);

    reportesService.obtenerKpis.calls.reset();
    reportesService.obtenerTopServicios.and.returnValue(of(mockTopServicios));
    botonesReintentar()[0].click();
    fixture.detectChanges();

    expect(reportesService.obtenerKpis).not.toHaveBeenCalled();
    expect(component.topServicios()).toEqual(mockTopServicios);
    expect(insignia()).toContain('En Linea');
  });

  it('descarta la respuesta tardia de un rango anterior', () => {
    const lenta = new Subject<KpisResumen>();
    reportesService.obtenerKpis.and.returnValue(lenta);
    component.cambiarRango('ultimomes');

    reportesService.obtenerKpis.and.returnValue(of(mockKpis));
    component.cambiarRango('historico');
    lenta.next({ ...mockKpis, totalEnvios: 999 });

    expect(component.kpis()).toEqual(mockKpis);
  });

  it('debe retornar etiquetas en espanol para estados y rangos', () => {
    expect(component.obtenerEtiquetaEstado('CREADO')).toBe('Creado');
    expect(component.obtenerEtiquetaEstado('ENTREGADO')).toBe('Entregado');
    expect(component.obtenerEtiquetaEstado('CANCELADO')).toBe('Cancelado');

    expect(component.obtenerEtiquetaRango('ultimas24h')).toBe('Ultimas 24 Horas');
    expect(component.obtenerEtiquetaRango('ultimos7dias')).toBe('Ultimos 7 Dias');
    expect(component.obtenerEtiquetaRango('ultimomes')).toBe('Ultimo Mes');
    expect(component.obtenerEtiquetaRango('historico')).toBe('Historico / Todo');
  });

  const titulos: Record<number, string> = {
    0: 'Sin conexión', 401: 'Sesión expirada', 403: 'Acceso restringido', 500: 'Servidor no disponible'
  };
  for (const status of [0, 401, 403, 500]) {
    it(`muestra el error ${status} diferenciado, sin datos, y permite reintentar`, () => {
      const error = new HttpErrorResponse({ status });
      reportesService.obtenerKpis.and.returnValue(throwError(() => error));
      reportesService.obtenerTopServicios.and.returnValue(throwError(() => error));
      reportesService.obtenerRendimientoCouriers.and.returnValue(throwError(() => error));

      component.cargarReportes('ultimas24h');
      fixture.detectChanges();

      expect(component.kpis()).toBeNull();
      expect(component.topServicios()).toEqual([]);
      expect(component.rendimientoCouriers()).toEqual([]);
      expect(component.cargando()).toBeFalse();
      expect(texto()).toContain(titulos[status]);
      expect(insignia()).not.toContain('En Linea');
      expect(botonesReintentar().length).toBe(3);

      reportesService.obtenerKpis.and.returnValue(of(mockKpis));
      botonesReintentar()[0].click();
      fixture.detectChanges();
      expect(component.kpis()).toEqual(mockKpis);
      expect(component.errorKpis()).toBeNull();
    });
  }

  // ISSUE70_PERMISOS_PARCIALES
  for (const rol of ['AUDITOR', 'OPERADOR']) {
    it(`respeta los permisos parciales de ${rol}`, () => {
      fixture.destroy();

      authService.tieneRol.and.callFake(
        (...roles: string[]) => roles.includes(rol)
      );
      authService.obtenerRolActivo.and.returnValue(rol);

      reportesService.obtenerKpis.calls.reset();
      reportesService.obtenerTopServicios.calls.reset();
      reportesService.obtenerRendimientoCouriers.calls.reset();

      fixture = TestBed.createComponent(ReportesComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();

      expect(reportesService.obtenerKpis).toHaveBeenCalled();

      if (rol === 'OPERADOR') {
        expect(reportesService.obtenerTopServicios).toHaveBeenCalled();
      } else {
        expect(reportesService.obtenerTopServicios).not.toHaveBeenCalled();
        expect(component.topServicios()).toEqual([]);
      }

      expect(reportesService.obtenerRendimientoCouriers).not.toHaveBeenCalled();
      expect(component.rendimientoCouriers()).toEqual([]);
    });
  }

});
