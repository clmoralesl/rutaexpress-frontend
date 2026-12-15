import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, RouterLink } from '@angular/router';
import { By } from '@angular/platform-browser';
import { Subject, of, throwError } from 'rxjs';
import { CatalogoComponent } from './catalogo.component';
import { CatalogoService, ServicioCatalogo } from '../../core/services/catalogo.service';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../shared/feedback/notification.service';

describe('CatalogoComponent', () => {
  let component: CatalogoComponent;
  let fixture: ComponentFixture<CatalogoComponent>;
  let catalogoService: jasmine.SpyObj<CatalogoService>;
  let authService: jasmine.SpyObj<AuthService>;
  let notificationService: jasmine.SpyObj<NotificationService>;

  const mockServicios: ServicioCatalogo[] = [
    {
      id: 1,
      codigo: 'EXPRESS-24H',
      nombre: 'Envio Express 24 Horas',
      descripcion: 'Entrega rapida urbana',
      tipoVehiculo: 'FURGON',
      tarifaBase: 5000,
      precioPorKg: 1200,
      capacidadMaximaDiaria: 100,
      capacidadDisponible: 85,
      activo: true
    },
    {
      id: 2,
      codigo: 'ESTANDAR',
      nombre: 'Envio Estandar 48-72 Horas',
      descripcion: 'Distribucion economica',
      tipoVehiculo: 'FURGON',
      tarifaBase: 2490,
      precioPorKg: 490,
      capacidadMaximaDiaria: 100,
      capacidadDisponible: 15,
      activo: true
    },
    {
      id: 3,
      codigo: 'MISMO_DIA',
      nombre: 'Entrega Mismo Dia',
      descripcion: 'Despacho urgente',
      tipoVehiculo: 'MOTO',
      tarifaBase: 5490,
      precioPorKg: 1190,
      capacidadMaximaDiaria: 50,
      capacidadDisponible: 18,
      activo: true
    },
    {
      id: 4,
      codigo: 'CARGA_INACTIVA',
      nombre: 'Carga Especial Inactiva',
      descripcion: 'Servicio suspendido temporalmente',
      tipoVehiculo: 'CAMION',
      tarifaBase: 12000,
      precioPorKg: 800,
      capacidadMaximaDiaria: 20,
      capacidadDisponible: 20,
      activo: false
    }
  ];

  beforeEach(async () => {
    const catalogoSpy = jasmine.createSpyObj('CatalogoService', [
      'listarServicios',
      'crearServicio',
      'actualizarServicio'
    ]);
    catalogoSpy.listarServicios.and.returnValue(of(mockServicios));

    const authSpy = jasmine.createSpyObj('AuthService', ['tieneRol', 'obtenerRolActivo']);
    authSpy.tieneRol.and.returnValue(false);

    const notifSpy = jasmine.createSpyObj('NotificationService', ['success', 'error', 'info', 'warning', 'dismiss']);
    (notifSpy as any).messages = signal([]);

    await TestBed.configureTestingModule({
      imports: [CatalogoComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: CatalogoService, useValue: catalogoSpy },
        { provide: AuthService, useValue: authSpy },
        { provide: NotificationService, useValue: notifSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CatalogoComponent);
    component = fixture.componentInstance;
    catalogoService = TestBed.inject(CatalogoService) as jasmine.SpyObj<CatalogoService>;
    authService = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    notificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    fixture.detectChanges();
  });

  it('debe inicializarse y cargar los servicios correctamente', () => {
    expect(component).toBeTruthy();
    expect(catalogoService.listarServicios).toHaveBeenCalled();
    expect(component.servicios().length).toBe(4);
    expect(component.cargando()).toBeFalse();
  });

  describe('KPIs Calculados', () => {
    it('debe calcular el total de servicios activos', () => {
      expect(component.totalServiciosActivos()).toBe(3);
    });

    it('debe calcular la capacidad total solo de servicios activos', () => {
      expect(component.capacidadTotalRed()).toBe(250);
    });

    it('debe calcular los cupos disponibles y ocupados totales', () => {
      expect(component.cuposDisponiblesTotales()).toBe(118);
      expect(component.cuposOcupadosTotales()).toBe(132);
    });

    it('debe calcular el porcentaje de disponibilidad global', () => {
      expect(component.porcentajeDisponibilidadGlobal()).toBe(47.2);
    });
  });

  describe('Filtros y Busqueda Reactiva', () => {
    it('debe filtrar servicios por termino de texto en codigo o nombre', () => {
      component.terminoBusqueda.set('express');
      expect(component.serviciosFiltrados().length).toBe(1);
      expect(component.serviciosFiltrados()[0].codigo).toBe('EXPRESS-24H');
    });

    it('debe filtrar servicios por tipo de vehiculo', () => {
      component.filtroVehiculo.set('MOTO');
      expect(component.serviciosFiltrados().length).toBe(1);
      expect(component.serviciosFiltrados()[0].codigo).toBe('MISMO_DIA');
    });

    it('debe filtrar servicios por estado activo e inactivo', () => {
      component.filtroEstado.set('INACTIVO');
      expect(component.serviciosFiltrados().length).toBe(1);
      expect(component.serviciosFiltrados()[0].codigo).toBe('CARGA_INACTIVA');

      component.filtroEstado.set('ACTIVO');
      expect(component.serviciosFiltrados().length).toBe(3);
    });
  });

  describe('Indicador Visual de Capacidad Vehicular', () => {
    it('debe retornar porcentaje correcto de cupos disponibles', () => {
      const servicio = mockServicios[0];
      expect(component.calcularPorcentajeDisponible(servicio)).toBe(85);
    });

    it('debe alertar estado critico cuando la disponibilidad es menor al 20%', () => {
      const servicioCritico = mockServicios[1];
      expect(component.obtenerNivelCapacidad(servicioCritico)).toBe('critica');
    });

    it('debe alertar estado de advertencia cuando la disponibilidad esta entre 20% y 39%', () => {
      const servicioAdvertencia = mockServicios[2];
      expect(component.obtenerNivelCapacidad(servicioAdvertencia)).toBe('advertencia');
    });

    it('debe mostrar estado normal cuando la disponibilidad es 40% o superior', () => {
      const servicioNormal = mockServicios[0];
      expect(component.obtenerNivelCapacidad(servicioNormal)).toBe('normal');
    });
  });

  describe('Enlaces y Redirecciones', () => {
    it('enlaceCotizarLlevaServicioId', () => {
      const enlacesCotizar = fixture.debugElement.queryAll(By.css('a.btn-cotizar'));
      expect(enlacesCotizar.length).toBeGreaterThan(1);

      // Fila del servicio 2 (índice 1)
      const enlaceServicio2 = enlacesCotizar[1];
      const routerLinkDir = enlaceServicio2.injector.get(RouterLink);
      expect(routerLinkDir.queryParams).toEqual({ servicioId: 2 });

      const href = enlaceServicio2.nativeElement.getAttribute('href');
      expect(href).toMatch(/\/cotizar\?servicioId=2$/);
    });

    it('debe formatear montos en pesos chilenos', () => {
      const resultado = component.formatearMoneda(5000);
      expect(resultado).toContain('5.000');
    });
  });

  describe('Control de Acceso y Modales (ROLE_ADMIN)', () => {
    it('debe denegar apertura de modal crear si el usuario no es admin', () => {
      authService.tieneRol.and.returnValue(false);
      component.abrirModalCrear();
      expect(component.modalVisible()).toBeFalse();
      expect(notificationService.warning).toHaveBeenCalled();
    });

    it('debe denegar apertura de modal editar si el usuario no es admin', () => {
      authService.tieneRol.and.returnValue(false);
      component.abrirModalEditar(mockServicios[0]);
      expect(component.modalVisible()).toBeFalse();
      expect(notificationService.warning).toHaveBeenCalled();
    });

    it('debe abrir modal de creacion si el usuario tiene rol ROLE_ADMIN', () => {
      authService.tieneRol.and.returnValue(true);
      component.abrirModalCrear();
      expect(component.modalVisible()).toBeTrue();
      expect(component.modoEdicion()).toBeFalse();
      expect(component.servicioForm.get('codigo')?.enabled).toBeTrue();
    });

    it('debe abrir modal de edicion con datos precargados si es admin y deshabilitar codigo', () => {
      authService.tieneRol.and.returnValue(true);
      component.abrirModalEditar(mockServicios[0]);
      expect(component.modalVisible()).toBeTrue();
      expect(component.modoEdicion()).toBeTrue();
      expect(component.servicioEnEdicionId()).toBe(1);
      expect(component.servicioForm.get('codigo')?.disabled).toBeTrue();
      expect(component.servicioForm.get('nombre')?.value).toBe('Envio Express 24 Horas');
    });

    it('debe validar y enviar datos al crear un nuevo servicio', () => {
      authService.tieneRol.and.returnValue(true);
      component.abrirModalCrear();

      component.servicioForm.patchValue({
        codigo: 'NUEVO-01',
        nombre: 'Nuevo Servicio',
        descripcion: 'Descripcion de prueba',
        tipoVehiculo: 'FURGON',
        tarifaBase: 4000,
        precioPorKg: 800,
        capacidadMaximaDiaria: 60,
        activo: true
      });

      const nuevoServicioCreado: ServicioCatalogo = {
        id: 10,
        codigo: 'NUEVO-01',
        nombre: 'Nuevo Servicio',
        descripcion: 'Descripcion de prueba',
        tipoVehiculo: 'FURGON',
        tarifaBase: 4000,
        precioPorKg: 800,
        capacidadMaximaDiaria: 60,
        capacidadDisponible: 60,
        activo: true
      };

      catalogoService.crearServicio.and.returnValue(of(nuevoServicioCreado));

      component.guardarServicio();

      expect(catalogoService.crearServicio).toHaveBeenCalled();
      expect(component.modalVisible()).toBeFalse();
      expect(notificationService.success).toHaveBeenCalled();
    });

    it('debe enviar datos correctos al editar un servicio existente', () => {
      authService.tieneRol.and.returnValue(true);
      component.abrirModalEditar(mockServicios[0]);

      component.servicioForm.patchValue({
        nombre: 'Envio Express Editado',
        tarifaBase: 5500
      });

      const servicioEditado: ServicioCatalogo = {
        ...mockServicios[0],
        nombre: 'Envio Express Editado',
        tarifaBase: 5500
      };

      catalogoService.actualizarServicio.and.returnValue(of(servicioEditado));

      component.guardarServicio();

      expect(catalogoService.actualizarServicio).toHaveBeenCalledWith(1, jasmine.objectContaining({
        nombre: 'Envio Express Editado',
        tarifaBase: 5500
      }));
      expect(component.modalVisible()).toBeFalse();
      expect(notificationService.success).toHaveBeenCalled();
    });

    it('debe mostrar error de formulario si los datos son invalidos al guardar', () => {
      authService.tieneRol.and.returnValue(true);
      component.abrirModalCrear();
      component.servicioForm.patchValue({
        codigo: '',
        nombre: ''
      });

      component.guardarServicio();

      expect(catalogoService.crearServicio).not.toHaveBeenCalled();
      expect(notificationService.error).toHaveBeenCalled();
    });
  });

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const botonReintentar = () =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('app-empty-state button');

  describe('Estados de carga, vacio y error', () => {
    it('no muestra servicios ni insignia mientras responde el servidor', () => {
      catalogoService.listarServicios.and.returnValue(new Subject<ServicioCatalogo[]>());
      component.cargarServicios();
      fixture.detectChanges();

      expect(component.servicios()).toEqual([]);
      expect(fixture.nativeElement.querySelector('.insignia-origen')).toBeNull();
    });

    for (const respuesta of [[], null]) {
      it(`muestra catalogo vacio ante una respuesta valida ${JSON.stringify(respuesta)}`, () => {
        catalogoService.listarServicios.and.returnValue(of(respuesta as unknown as ServicioCatalogo[]));
        component.cargarServicios();
        fixture.detectChanges();

        expect(component.servicios()).toEqual([]);
        expect(component.errorCarga()).toBeNull();
        expect(texto()).toContain('No hay servicios registrados.');
        expect(botonReintentar()).toBeNull();
      });
    }

    it('distingue filtros sin coincidencias de un catalogo vacio', () => {
      component.terminoBusqueda.set('sin-coincidencias');
      fixture.detectChanges();
      expect(texto()).toContain('No hay servicios que coincidan con los filtros.');
    });

    const titulos: Record<number, string> = {
      0: 'Sin conexión', 401: 'Sesión expirada', 403: 'Acceso restringido', 500: 'Servidor no disponible'
    };
    for (const status of [0, 401, 403, 500]) {
      it(`muestra el error ${status} diferenciado y permite reintentar`, () => {
        catalogoService.listarServicios.and.returnValue(
          throwError(() => new HttpErrorResponse({ status }))
        );
        component.cargarServicios();
        fixture.detectChanges();

        expect(component.servicios()).toEqual([]);
        expect(texto()).toContain(titulos[status]);
        expect(fixture.nativeElement.querySelector('.insignia-origen')).toBeNull();
        expect(fixture.nativeElement.querySelector('.grid-resumen')).toBeNull();
        // El interceptor global ya notifica; el componente no duplica el aviso
        expect(notificationService.error).not.toHaveBeenCalled();

        catalogoService.listarServicios.and.returnValue(of(mockServicios));
        botonReintentar()!.click();
        fixture.detectChanges();

        expect(component.errorCarga()).toBeNull();
        expect(component.servicios().length).toBe(4);
      });
    }
  });

  describe('Escrituras fallidas', () => {
    const preparar = (modo: 'crear' | 'editar'): jasmine.Spy => {
      authService.tieneRol.and.returnValue(true);
      if (modo === 'crear') component.abrirModalCrear();
      else component.abrirModalEditar(mockServicios[0]);
      component.servicioForm.patchValue({ codigo: 'NUEVO-01', nombre: 'Nombre escrito' });
      return modo === 'crear' ? catalogoService.crearServicio : catalogoService.actualizarServicio;
    };

    for (const modo of ['crear', 'editar'] as const) {
      for (const status of [0, 401, 403, 409, 500]) {
        it(`${modo}: ante ${status} conserva el formulario, no informa exito ni reintenta`, () => {
          const operacion = preparar(modo);
          operacion.and.returnValue(throwError(() => new HttpErrorResponse({ status })));
          catalogoService.listarServicios.calls.reset();

          component.guardarServicio();
          fixture.detectChanges();

          expect(operacion).toHaveBeenCalledTimes(1);
          expect(notificationService.success).not.toHaveBeenCalled();
          expect(component.modalVisible()).toBeTrue();
          expect(component.guardando()).toBeFalse();
          expect(component.servicioForm.get('nombre')?.value).toBe('Nombre escrito');
          expect(component.errorGuardado()?.incierto).toBe(status === 0 || status === 500);
          expect(fixture.nativeElement.querySelector('.error-state')).not.toBeNull();
          expect(botonReintentar()).toBeNull();
          expect(catalogoService.listarServicios).not.toHaveBeenCalled();
        });
      }
    }

    it('muestra el motivo enviado por el servidor cuando rechaza el guardado', () => {
      preparar('crear').and.returnValue(throwError(() => new HttpErrorResponse({
        status: 409, error: { mensaje: 'Ya existe un servicio con ese codigo.' }
      })));
      component.guardarServicio();
      fixture.detectChanges();
      expect(texto()).toContain('Ya existe un servicio con ese codigo.');
    });

    it('muestra el detalle de validacion del servidor', () => {
      preparar('crear').and.returnValue(throwError(() => new HttpErrorResponse({
        status: 400, error: { errores: { tarifaBase: 'La tarifa debe ser mayor a cero.' } }
      })));
      component.guardarServicio();
      fixture.detectChanges();
      expect(texto()).toContain('La tarifa debe ser mayor a cero.');
    });

    it('refresca la lista al cerrar el modal solo si el guardado quedo incierto', () => {
      const operacion = preparar('crear');
      operacion.and.returnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
      component.guardarServicio();
      catalogoService.listarServicios.calls.reset();
      component.cerrarModal();
      expect(catalogoService.listarServicios).not.toHaveBeenCalled();

      preparar('crear');
      operacion.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
      component.guardarServicio();
      component.cerrarModal();
      expect(catalogoService.listarServicios).toHaveBeenCalledTimes(1);
      expect(component.errorGuardado()).toBeNull();
    });

    it('ignora un segundo envio y el cierre mientras guarda', () => {
      const operacion = preparar('crear');
      operacion.and.returnValue(new Subject<ServicioCatalogo>());

      component.guardarServicio();
      component.guardarServicio();
      component.cerrarModal();

      expect(operacion).toHaveBeenCalledTimes(1);
      expect(component.modalVisible()).toBeTrue();
      expect(notificationService.success).not.toHaveBeenCalled();
    });

    it('no envia escrituras si el usuario no es administrador', () => {
      const operacion = preparar('crear');
      authService.tieneRol.and.returnValue(false);
      component.guardarServicio();
      expect(operacion).not.toHaveBeenCalled();
    });

    it('acepta un 2xx sin cuerpo como exito', () => {
      preparar('editar').and.returnValue(of(null));
      component.guardarServicio();
      expect(notificationService.success).toHaveBeenCalledWith('Servicio "Nombre escrito" actualizado exitosamente.');
      expect(component.modalVisible()).toBeFalse();
    });
  });
});
