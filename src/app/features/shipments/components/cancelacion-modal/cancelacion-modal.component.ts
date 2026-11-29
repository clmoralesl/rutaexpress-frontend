import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnInit,
  Output,
  ViewChild,
  inject,
  signal
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import {
  CancelarEnvioRequest,
  Envio,
  EnviosService
} from '../../../../core/services/envios.service';
import {
  MOTIVOS_CANCELACION,
  efectosCancelacion
} from '../../../../core/utils/acciones-envio';
import {
  ErrorTraducido,
  traducirErrorHttp
} from '../../../../core/utils/errores-http.util';

export function detalleObligatorioSiOtro(control: AbstractControl): ValidationErrors | null {
  const motivo = control.get('motivo')?.value;
  const detalle = control.get('detalle')?.value;
  if (motivo === 'OTRO') {
    if (!detalle || (typeof detalle === 'string' && detalle.trim() === '')) {
      return { detalleObligatorioSiOtro: true };
    }
  }
  return null;
}

@Component({
  selector: 'app-cancelacion-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './cancelacion-modal.component.html',
  styleUrls: ['./cancelacion-modal.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CancelacionModalComponent implements OnInit, AfterViewInit {
  private readonly enviosService = inject(EnviosService);
  private readonly fb = inject(FormBuilder);

  readonly motivos = MOTIVOS_CANCELACION;

  @Input({ required: true }) envio!: Envio;
  @Output() cancelado = new EventEmitter<Envio>();
  @Output() cerrar = new EventEmitter<void>();
  @Output() desactualizado = new EventEmitter<void>();

  private _botonCancelar?: ElementRef<HTMLButtonElement>;

  @ViewChild('botonCancelar') set botonCancelar(ref: ElementRef<HTMLButtonElement> | undefined) {
    this._botonCancelar = ref;
    if (ref) {
      ref.nativeElement.focus();
      setTimeout(() => ref.nativeElement.focus(), 0);
    }
  }

  readonly guardando = signal<boolean>(false);
  readonly errorTraducido = signal<ErrorTraducido | null>(null);

  formulario!: FormGroup;

  get efectos(): string[] {
    return this.envio ? efectosCancelacion(this.envio.estado) : [];
  }

  get contadorCaracteres(): number {
    return this.formulario?.get('detalle')?.value?.length || 0;
  }

  get esOtro(): boolean {
    return this.formulario?.get('motivo')?.value === 'OTRO';
  }

  ngOnInit(): void {
    this.formulario = this.fb.group(
      {
        motivo: ['', [Validators.required]],
        detalle: ['', [Validators.maxLength(300)]]
      },
      { validators: [detalleObligatorioSiOtro] }
    );
  }

  ngAfterViewInit(): void {
    if (this._botonCancelar) {
      this._botonCancelar.nativeElement.focus();
    }
    setTimeout(() => {
      this._botonCancelar?.nativeElement?.focus();
    }, 0);
  }

  @HostListener('window:keydown.escape')
  manejarEscape(): void {
    this.cerrarModal();
  }

  cerrarModal(): void {
    if (this.guardando()) {
      return;
    }
    this.cerrar.emit();
  }

  enviar(): void {
    if (this.guardando() || this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    const formVal = this.formulario.getRawValue();
    const detalleRecortado = formVal.detalle ? formVal.detalle.trim() : '';
    const req: CancelarEnvioRequest = {
      motivo: formVal.motivo,
      ...(detalleRecortado ? { detalle: detalleRecortado } : {})
    };

    this.guardando.set(true);
    this.errorTraducido.set(null);

    this.enviosService.cancelar(this.envio.id, req).subscribe({
      next: (actualizado) => {
        this.guardando.set(false);
        this.cancelado.emit(actualizado);
      },
      error: (err) => {
        this.guardando.set(false);
        this.errorTraducido.set(traducirErrorHttp(err, 'cancelacion'));
        if (err?.status === 404 || err?.status === 409) {
          this.desactualizado.emit();
        }
      }
    });
  }
}
