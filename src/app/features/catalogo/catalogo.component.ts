import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, signal } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import {
  ActualizarServicioDto,
  CatalogoService,
  CrearServicioDto,
  ServicioCatalogo
} from '../../core/services/catalogo.service';
import { ErrorVista, describirErrorConsulta, traducirErrorHttp } from '../../core/utils/errores-http.util';
import { EmptyStateComponent } from '../../shared/feedback/empty-state.component';
import { NotificationService } from '../../shared/feedback/notification.service';
import { SkeletonComponent } from '../../shared/feedback/skeleton.component';

function describirErrorGuardadoIncierto(status: number): string {
  if (status >= 500) return 'El servidor no pudo procesar la solicitud.';
  if (status === 0) return 'No fue posible conectar con el servidor.';
  return 'No se recibió una confirmación válida del servidor.';
}

/** Fallo de escritura. 'incierto' indica que no se sabe si el servidor alcanzo a guardar. */
interface ErrorGuardado extends ErrorVista {
  detalles: string[];
  incierto: boolean;
}

@Component({
  selector: 'app-catalogo',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    SkeletonComponent,
    EmptyStateComponent
  ],
  templateUrl: './catalogo.component.html',
  styleUrls: ['./catalogo.component.scss']
})
export class CatalogoComponent implements OnInit {

  // Estado reactivo principal
  readonly servicios = signal<ServicioCatalogo[]>([]);
  readonly cargando = signal<boolean>(true);
  readonly guardando = signal<boolean>(false);
  readonly errorCarga = signal<ErrorVista | null>(null);
  readonly errorGuardado = signal<ErrorGuardado | null>(null);

  // Filtros de busqueda y exploracion
  readonly terminoBusqueda = signal<string>('');
  readonly filtroVehiculo = signal<string>('TODOS');
  readonly filtroEstado = signal<string>('TODOS');

  // Modal reactivo de creacion / edicion
  readonly modalVisible = signal<boolean>(false);
  readonly modoEdicion = signal<boolean>(false);
  readonly servicioEnEdicionId = signal<number | null>(null);
  servicioForm!: FormGroup;

  // KPIs calculados
  readonly totalServiciosActivos = computed(() =>
    this.servicios().filter(s => s.activo).length
  );

  readonly capacidadTotalRed = computed(() =>
    this.servicios().reduce((acc, s) => acc + (s.activo ? s.capacidadMaximaDiaria : 0), 0)
  );

  readonly cuposDisponiblesTotales = computed(() =>
    this.servicios().reduce((acc, s) => acc + (s.activo ? s.capacidadDisponible : 0), 0)
  );

  readonly cuposOcupadosTotales = computed(() =>
    this.capacidadTotalRed() - this.cuposDisponiblesTotales()
  );

  readonly porcentajeDisponibilidadGlobal = computed(() => {
    const total = this.capacidadTotalRed();
    return total > 0 ? Number(((this.cuposDisponiblesTotales() / total) * 100).toFixed(1)) : 0;
  });

  // Lista filtrada reactiva
  readonly serviciosFiltrados = computed(() => {
    const termino = this.terminoBusqueda().trim().toLowerCase();
    const vehiculo = this.filtroVehiculo();
    const estado = this.filtroEstado();

    return this.servicios().filter(servicio => {
      const coincideTermino =
        !termino ||
        servicio.codigo.toLowerCase().includes(termino) ||
        servicio.nombre.toLowerCase().includes(termino) ||
        (servicio.descripcion ?? '').toLowerCase().includes(termino);

      const coincideVehiculo =
        vehiculo === 'TODOS' || servicio.tipoVehiculo === vehiculo;

      const coincideEstado =
        estado === 'TODOS' ||
        (estado === 'ACTIVO' && servicio.activo) ||
        (estado === 'INACTIVO' && !servicio.activo);

      return coincideTermino && coincideVehiculo && coincideEstado;
    });
  });

  constructor(
    private readonly catalogoService: CatalogoService,
    readonly authService: AuthService,
    private readonly notificationService: NotificationService,
    private readonly fb: FormBuilder
  ) {
    this.inicializarFormulario();
  }

  ngOnInit(): void {
    this.cargarServicios();
  }

  private inicializarFormulario(): void {
    this.servicioForm = this.fb.group({
      codigo: ['', [Validators.required, Validators.maxLength(50)]],
      nombre: ['', [Validators.required, Validators.maxLength(100)]],
      descripcion: ['', [Validators.maxLength(500)]],
      tipoVehiculo: ['FURGON', [Validators.required]],
      tarifaBase: [3000, [Validators.required, Validators.min(0)]],
      precioPorKg: [500, [Validators.required, Validators.min(0)]],
      capacidadMaximaDiaria: [50, [Validators.required, Validators.min(1)]],
      activo: [true]
    });
  }

  cargarServicios(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicios.set([]);

    this.catalogoService.listarServicios().subscribe({
      next: lista => {
        this.servicios.set(lista ?? []);
        this.cargando.set(false);
      },
      error: (err: unknown) => {
        this.errorCarga.set(describirErrorConsulta(err));
        this.cargando.set(false);
      }
    });
  }

  /**
   * Conserva el modal y el formulario tras una escritura fallida. Nunca reintenta por si solo.
   */
  private registrarErrorGuardado(err: unknown): void {
    this.guardando.set(false);

    const status = err instanceof HttpErrorResponse ? err.status : -1;
    const incierto = status < 400 || status >= 500;
    if (incierto) {
      this.errorGuardado.set({
        titulo: 'No se confirmó el guardado',
        mensaje: `${describirErrorGuardadoIncierto(status)} Verifica el catálogo antes de volver a guardar.`,
        detalles: [],
        incierto
      });
      return;
    }

    const { mensaje, detalles } = traducirErrorHttp(err, 'cotizacion');
    this.errorGuardado.set({ titulo: 'No se guardó el servicio', mensaje, detalles, incierto });
  }

  esAdmin(): boolean {
    return this.authService.tieneRol('ADMIN');
  }

  calcularPorcentajeDisponible(servicio: ServicioCatalogo): number {
    if (!servicio.capacidadMaximaDiaria || servicio.capacidadMaximaDiaria <= 0) {
      return 0;
    }
    return Number(((servicio.capacidadDisponible / servicio.capacidadMaximaDiaria) * 100).toFixed(0));
  }

  obtenerNivelCapacidad(servicio: ServicioCatalogo): 'normal' | 'advertencia' | 'critica' {
    const porcentaje = this.calcularPorcentajeDisponible(servicio);
    if (porcentaje < 20) {
      return 'critica';
    }
    if (porcentaje < 40) {
      return 'advertencia';
    }
    return 'normal';
  }

  abrirModalCrear(): void {
    if (!this.esAdmin()) {
      this.notificationService.warning('Accion restringida: Se requiere rol de Administrador (ROLE_ADMIN) para crear servicios.');
      return;
    }

    this.modoEdicion.set(false);
    this.servicioEnEdicionId.set(null);
    this.servicioForm.reset({
      codigo: '',
      nombre: '',
      descripcion: '',
      tipoVehiculo: 'FURGON',
      tarifaBase: 3000,
      precioPorKg: 500,
      capacidadMaximaDiaria: 50,
      activo: true
    });
    this.servicioForm.get('codigo')?.enable();
    this.modalVisible.set(true);
  }

  abrirModalEditar(servicio: ServicioCatalogo): void {
    if (!this.esAdmin()) {
      this.notificationService.warning('Accion restringida: Se requiere rol de Administrador (ROLE_ADMIN) para editar tarifas o servicios.');
      return;
    }

    this.modoEdicion.set(true);
    this.servicioEnEdicionId.set(servicio.id);
    this.servicioForm.patchValue({
      codigo: servicio.codigo,
      nombre: servicio.nombre,
      descripcion: servicio.descripcion,
      tipoVehiculo: servicio.tipoVehiculo,
      tarifaBase: servicio.tarifaBase,
      precioPorKg: servicio.precioPorKg,
      capacidadMaximaDiaria: servicio.capacidadMaximaDiaria,
      activo: servicio.activo
    });
    this.servicioForm.get('codigo')?.disable();
    this.modalVisible.set(true);
  }

  cerrarModal(): void {
    if (this.guardando()) return;
    const guardadoIncierto = this.errorGuardado()?.incierto ?? false;
    this.errorGuardado.set(null);
    this.modalVisible.set(false);
    this.servicioForm.reset();
    // El servidor pudo haber guardado: se refresca la lista (solo lectura) para que se pueda verificar
    if (guardadoIncierto) this.cargarServicios();
  }

  guardarServicio(): void {
    if (!this.esAdmin() || this.guardando()) return;
    this.errorGuardado.set(null);
    if (this.servicioForm.invalid) {
      this.servicioForm.markAllAsTouched();
      this.notificationService.error('Revise los campos obligatorios del formulario.');
      return;
    }

    this.guardando.set(true);
    const formVal = this.servicioForm.getRawValue();

    if (this.modoEdicion()) {
      const id = this.servicioEnEdicionId()!;
      const dto: ActualizarServicioDto = {
        nombre: formVal.nombre,
        descripcion: formVal.descripcion,
        tipoVehiculo: formVal.tipoVehiculo,
        tarifaBase: formVal.tarifaBase,
        precioPorKg: formVal.precioPorKg,
        capacidadMaximaDiaria: formVal.capacidadMaximaDiaria,
        activo: formVal.activo
      };

      this.catalogoService.actualizarServicio(id, dto).subscribe({
        next: actualizado => {
          this.guardando.set(false);
          this.cerrarModal();
          this.notificationService.success(`Servicio "${actualizado?.nombre ?? dto.nombre}" actualizado exitosamente.`);
          this.cargarServicios();
        },
        error: (err: unknown) => this.registrarErrorGuardado(err)
      });
    } else {
      const dto: CrearServicioDto = {
        codigo: formVal.codigo,
        nombre: formVal.nombre,
        descripcion: formVal.descripcion,
        tipoVehiculo: formVal.tipoVehiculo,
        tarifaBase: formVal.tarifaBase,
        precioPorKg: formVal.precioPorKg,
        capacidadMaximaDiaria: formVal.capacidadMaximaDiaria
      };

      this.catalogoService.crearServicio(dto).subscribe({
        next: creado => {
          this.guardando.set(false);
          this.cerrarModal();
          this.notificationService.success(`Servicio "${creado?.nombre ?? dto.nombre}" incorporado al catalogo.`);
          this.cargarServicios();
        },
        error: (err: unknown) => this.registrarErrorGuardado(err)
      });
    }
  }

  formatearMoneda(monto: number): string {
    return new Intl.NumberFormat('es-CL', {
      style: 'currency',
      currency: 'CLP',
      maximumFractionDigits: 0
    }).format(monto || 0);
  }

  obtenerEtiquetaVehiculo(tipo: string): string {
    switch (tipo?.toUpperCase()) {
      case 'MOTO':
        return 'Motocicleta Urbana';
      case 'FURGON':
        return 'Furgon Utilitario';
      case 'CAMION':
        return 'Camion de Carga';
      case 'BICICLETA':
        return 'Ciclo Reparto';
      default:
        return tipo || 'Vehiculo Estandar';
    }
  }
}
