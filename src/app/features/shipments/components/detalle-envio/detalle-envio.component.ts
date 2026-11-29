import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  Output,
  ViewChild,
  inject,
  signal
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, concat, of, timer } from 'rxjs';
import { catchError, map, startWith, switchMap } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { Envio } from '../../../../core/services/envios.service';
import { AuditoriaService } from '../../../../core/services/auditoria.service';
import { RastreoService } from '../../../../core/services/rastreo.service';
import { traducirErrorHttp } from '../../../../core/utils/errores-http.util';
import {
  AccionEnvio,
  accionesDisponibles,
  claseEstado,
  etiquetaEstado
} from '../../../../core/utils/acciones-envio';
import { SkeletonComponent } from '../../../../shared/feedback/skeleton.component';
import { LineaTiempoEnvioComponent } from '../../../../shared/components/linea-tiempo-envio/linea-tiempo-envio.component';
import {
  HitoLineaTiempo,
  ModoLineaTiempo,
  hitosDesdeAuditoria,
  hitosDesdeSeguimiento,
  ultimoEstado
} from '../../../../shared/components/linea-tiempo-envio/hitos-linea-tiempo';

export type EstadoLinea =
  | { tipo: 'cargando' }
  | { tipo: 'listo'; hitos: HitoLineaTiempo[]; desfase: boolean }
  | { tipo: 'vacio' }
  | { tipo: 'error'; mensaje: string };

@Component({
  selector: 'app-detalle-envio',
  standalone: true,
  imports: [CommonModule, RouterLink, SkeletonComponent, LineaTiempoEnvioComponent],
  templateUrl: './detalle-envio.component.html',
  styleUrl: './detalle-envio.component.css'
})
export class DetalleEnvioComponent implements OnChanges, AfterViewInit {
  private readonly auditoriaService = inject(AuditoriaService);
  private readonly rastreoService = inject(RastreoService);

  @Input({ required: true }) envio!: Envio;
  @Input() modo: ModoLineaTiempo = 'publico';
  @Input() puedeGestionar = false;
  @Input() puedeVerTrazabilidadCompleta = false;
  @Input() recarga = 0;
  @Input() bloqueado = false;
  @Input() ocupado = false;

  @Output() cerrar = new EventEmitter<void>();
  @Output() accionSolicitada = new EventEmitter<AccionEnvio>();

  @ViewChild('dialogoRef') dialogoRef?: ElementRef<HTMLElement>;
  @ViewChild('botonCerrar') botonCerrar?: ElementRef<HTMLButtonElement>;

  readonly estadoLinea = signal<EstadoLinea>({ tipo: 'cargando' });
  private readonly solicitudes = new Subject<void>();
  private ultimaClave = '';

  readonly claseEstado = claseEstado;
  readonly etiquetaEstado = etiquetaEstado;

  constructor() {
    this.solicitudes.pipe(
      switchMap(() => {
        const envio = this.envio;
        const fuente = () => this.consultar(envio);
        return fuente().pipe(
          switchMap((r) => r.tipo === 'listo' && ultimoEstado(r.hitos) !== envio.estado
            ? concat(of(r), timer(3000).pipe(switchMap(() => fuente()),
                map((r2) => r2.tipo === 'listo' ? { ...r2, desfase: ultimoEstado(r2.hitos) !== envio.estado } : r2)))
            : of(r)),
          startWith<EstadoLinea>({ tipo: 'cargando' })
        );
      }),
      takeUntilDestroyed()
    ).subscribe((estado) => this.estadoLinea.set(estado));
  }

  ngOnChanges(): void {
    if (!this.envio) return;
    const clave = `${this.envio.id}|${this.envio.estado}|${this.recarga}|${this.modo}`;
    if (clave !== this.ultimaClave) {
      this.ultimaClave = clave;
      this.solicitudes.next();
    }
  }

  ngAfterViewInit(): void {
    setTimeout(() => {
      this.botonCerrar?.nativeElement.focus();
    }, 0);
  }

  reintentar(): void {
    this.solicitudes.next();
  }

  private consultar(envio: Envio) {
    if (this.modo === 'trazabilidad') {
      return this.auditoriaService.obtenerTimelinePorEnvioYCodigo(envio.id, envio.codigoSeguimiento).pipe(
        map((timeline) => {
          const hitos = hitosDesdeAuditoria(timeline.timeline);
          if (hitos.length === 0) return { tipo: 'vacio' as const };
          return { tipo: 'listo' as const, hitos, desfase: false };
        }),
        catchError((err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 404) {
            return of({ tipo: 'vacio' as const });
          }
          return of({ tipo: 'error' as const, mensaje: traducirErrorHttp(err, 'detalle').mensaje });
        })
      );
    } else {
      return this.rastreoService.consultarSeguimientoReal(envio.codigoSeguimiento).pipe(
        map((seg) => {
          const hitos = hitosDesdeSeguimiento(seg.historial);
          if (hitos.length === 0) return { tipo: 'vacio' as const };
          return { tipo: 'listo' as const, hitos, desfase: false };
        }),
        catchError((err: unknown) => {
          return of({ tipo: 'error' as const, mensaje: traducirErrorHttp(err, 'detalle').mensaje });
        })
      );
    }
  }

  accionesPrincipales(): AccionEnvio[] {
    return accionesDisponibles(this.envio).filter((a) => a.id !== 'cancelar');
  }

  accionCancelar(): AccionEnvio | null {
    return accionesDisponibles(this.envio).find((a) => a.id === 'cancelar') ?? null;
  }

  solicitarAccion(accion: AccionEnvio): void {
    this.accionSolicitada.emit(accion);
  }

  alCerrar(): void {
    this.cerrar.emit();
  }

  alHacerClicFondo(evento: MouseEvent): void {
    if (evento.target === evento.currentTarget && !this.bloqueado) {
      this.alCerrar();
    }
  }

  @HostListener('document:keydown.escape', ['$event'])
  alPresionarEscape(evento: Event): void {
    if (this.bloqueado) {
      return;
    }
    evento.preventDefault();
    this.alCerrar();
  }

  @HostListener('keydown', ['$event'])
  alPresionarTab(evento: KeyboardEvent): void {
    if (this.bloqueado || evento.key !== 'Tab') {
      return;
    }
    if (!this.dialogoRef) return;
    const enfocables = this.dialogoRef.nativeElement.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (enfocables.length === 0) {
      evento.preventDefault();
      return;
    }
    const primero = enfocables[0];
    const ultimo = enfocables[enfocables.length - 1];
    const actual = document.activeElement;

    if (evento.shiftKey) {
      if (actual === primero || !this.dialogoRef.nativeElement.contains(actual)) {
        evento.preventDefault();
        ultimo.focus();
      }
    } else {
      if (actual === ultimo || !this.dialogoRef.nativeElement.contains(actual)) {
        evento.preventDefault();
        primero.focus();
      }
    }
  }
}
