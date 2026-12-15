import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { NotificationService } from '../../shared/feedback/notification.service';
import { SkeletonComponent } from '../../shared/feedback/skeleton.component';
import { LineaTiempoEnvioComponent } from '../../shared/components/linea-tiempo-envio/linea-tiempo-envio.component';
import { hitosDesdeSeguimiento } from '../../shared/components/linea-tiempo-envio/hitos-linea-tiempo';
import { construirUrlRastreo } from '../../core/utils/guia-preregistro.util';
import { environment } from '../../../environments/environment';
import {
  ErrorSeguimiento,
  EstadoSeguimiento,
  RastreoService,
  SeguimientoEnvio
} from '../../core/services/rastreo.service';

interface PasoDefinicion {
  codigo: EstadoSeguimiento;
  nombre: string;
  subtitulo: string;
}

interface CodigoDemostracion {
  codigo: string;
  estado: EstadoSeguimiento;
  descripcion: string;
}

@Component({
  selector: 'app-rastreo',
  standalone: true,
  imports: [CommonModule, FormsModule, SkeletonComponent, LineaTiempoEnvioComponent],
  templateUrl: './rastreo.component.html',
  styleUrl: './rastreo.component.scss'
})
export class RastreoComponent implements OnInit {

  private readonly rastreoService = inject(RastreoService);
  private readonly notificationService = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);

  codigo = signal('');
  cargando = signal(false);
  mensajeError = signal('');
  tituloError = signal('');
  consejoError = signal('');
  puedeReintentar = signal(false);
  seguimiento = signal<SeguimientoEnvio | null>(null);
  qrSvg = signal<SafeHtml | null>(null);
  urlSeguimiento = signal('');

  readonly hitos = computed(() => {
    const s = this.seguimiento();
    return hitosDesdeSeguimiento(s?.historial, (e) => this.obtenerTextoBadge(e as EstadoSeguimiento));
  });

  readonly pasos: PasoDefinicion[] = [
    { codigo: 'CREADO', nombre: '1. Creado', subtitulo: 'Registro inicial' },
    { codigo: 'ACEPTADO', nombre: '2. Aceptado', subtitulo: 'Cupo confirmado' },
    { codigo: 'EN_BODEGA', nombre: '3. En Bodega', subtitulo: 'Clasificación y QR' },
    { codigo: 'EN_RUTA', nombre: '4. En Ruta', subtitulo: 'En despacho' },
    { codigo: 'ENTREGADO', nombre: '5. Entregado', subtitulo: 'Recepción conforme' }
  ];

  readonly mostrarCodigosDemostracion = environment.mostrarCodigosDemostracion;
  readonly codigosDemostracion: CodigoDemostracion[] = environment.mostrarCodigosDemostracion
    ? [
      { codigo: 'RTX-2026-0001', estado: 'ENTREGADO', descripcion: 'Entregado (Stgo ➔ Valparaíso)' },
      { codigo: 'RTX-2026-0002', estado: 'EN_RUTA', descripcion: 'En Ruta (Concepción ➔ La Serena)' },
      { codigo: 'RTX-2026-0003', estado: 'EN_BODEGA', descripcion: 'En Bodega (Antofagasta ➔ Stgo)' },
      { codigo: 'RTX-2026-0004', estado: 'ACEPTADO', descripcion: 'Aceptado (Temuco ➔ Pto. Montt)' },
      { codigo: 'RTX-2026-0005', estado: 'CREADO', descripcion: 'Creado (Arica ➔ Iquique)' },
      { codigo: 'RTX-2026-0006-C', estado: 'CANCELADO', descripcion: 'Cancelado (Stgo ➔ Rancagua)' }
    ]
    : [];

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const codigoParam = params.get('codigo');
      if (codigoParam) {
        this.codigo.set(codigoParam);
        this.buscar();
        return;
      }

      this.route.queryParamMap.subscribe(queryParams => {
        const codigoQuery = queryParams.get('codigo');
        if (codigoQuery) {
          this.codigo.set(codigoQuery);
          this.buscar();
        }
      });
    });
  }

  buscar(): void {
    const codigoLimpio = this.codigo().trim().toUpperCase();

    this.mensajeError.set('');
    this.tituloError.set('');
    this.consejoError.set('');
    this.puedeReintentar.set(false);
    this.seguimiento.set(null);
    this.qrSvg.set(null);

    if (!codigoLimpio) {
      this.mensajeError.set('Por favor, ingresa un código de seguimiento.');
      this.tituloError.set('Código requerido');
      this.consejoError.set('Ingresa el código que aparece en tu comprobante.');
      return;
    }

    if (!/^[A-Z0-9-]{4,50}$/.test(codigoLimpio)) {
      this.mensajeError.set('El formato del código no es válido. Debe contener entre 4 y 50 caracteres alfanuméricos.');
      this.tituloError.set('Código no válido');
      this.consejoError.set('Revisa el formato del código e inténtalo nuevamente.');
      return;
    }

    this.cargando.set(true);

    this.rastreoService.consultarSeguimiento(codigoLimpio).subscribe({
      next: (resultado: SeguimientoEnvio) => {
        this.seguimiento.set(resultado);
        this.cargando.set(false);

        // Generar URL publica canonica y Codigo QR vectorial SVG bajo demanda
        const origin = window.location.origin;
        const urlCompleta = construirUrlRastreo(origin, resultado.codigoSeguimiento);
        this.urlSeguimiento.set(urlCompleta ?? '');
        this.qrSvg.set(null);
        if (urlCompleta) {
          import('../../core/utils/qr.util')
            .then(({ generarQrSvg }) => {
              if (this.urlSeguimiento() === urlCompleta) {
                this.qrSvg.set(this.sanitizer.bypassSecurityTrustHtml(generarQrSvg(urlCompleta, 190)));
              }
            })
            .catch(() => this.qrSvg.set(null));
        }

        // Actualizar URL sin recargar para compartir facilmente
        this.router.navigate(['/rastreo', resultado.codigoSeguimiento], { replaceUrl: true });
      },
      error: (error: Error) => {
        this.cargando.set(false);
        this.mensajeError.set(error.message || 'No fue posible consultar el seguimiento. Inténtalo nuevamente.');
        this.puedeReintentar.set(error instanceof ErrorSeguimiento && error.tipo === 'CONEXION');

        if (error instanceof ErrorSeguimiento && error.tipo === 'NO_ENCONTRADO') {
          this.tituloError.set('No se encontró el envío');
          this.consejoError.set('Verifica que el código coincida con el número de tu comprobante.');
          return;
        }

        if (error instanceof ErrorSeguimiento && error.tipo === 'CONEXION') {
          this.tituloError.set('No fue posible conectar');
          this.consejoError.set('Revisa tu conexión e inténtalo nuevamente.');
          return;
        }

        this.tituloError.set('No fue posible consultar el seguimiento');
        this.consejoError.set('Inténtalo nuevamente en unos momentos.');
      }
    });
  }

  seleccionarEjemplo(codigoEjemplo: string): void {
    this.codigo.set(codigoEjemplo);
    this.buscar();
  }

  copiarEnlace(): void {
    const url = this.urlSeguimiento();
    if (!url) return;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        this.notificationService.success('Enlace de seguimiento copiado al portapapeles.');
      }).catch(() => {
        this.copiarFallback(url);
      });
    } else {
      this.copiarFallback(url);
    }
  }

  private copiarFallback(texto: string): void {
    const textArea = document.createElement('textarea');
    textArea.value = texto;
    textArea.style.position = 'fixed';
    textArea.style.left = '-9999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand('copy');
      this.notificationService.success('Enlace de seguimiento copiado al portapapeles.');
    } catch {
      this.notificationService.error('No se pudo copiar el enlace.');
    }
    document.body.removeChild(textArea);
  }

  imprimir(): void {
    window.print();
  }

  indicePasoActual(): number {
    const seg = this.seguimiento();
    if (!seg || seg.estadoActual === 'CANCELADO') {
      return -1;
    }
    return this.pasos.findIndex(p => p.codigo === seg.estadoActual);
  }

  estaCompletado(indicePaso: number): boolean {
    const actual = this.indicePasoActual();
    return actual >= 0 && actual >= indicePaso;
  }

  esPasoActual(codigoPaso: EstadoSeguimiento): boolean {
    return this.seguimiento()?.estadoActual === codigoPaso;
  }

  obtenerClaseBadge(estado: EstadoSeguimiento): string {
    switch (estado) {
      case 'ENTREGADO':
        return 'badge-exito';
      case 'EN_RUTA':
        return 'badge-progreso';
      case 'EN_BODEGA':
      case 'ACEPTADO':
      case 'CREADO':
        return 'badge-info';
      case 'CANCELADO':
        return 'badge-peligro';
      default:
        return 'badge-neutro';
    }
  }

  obtenerTextoBadge(estado: EstadoSeguimiento): string {
    switch (estado) {
      case 'ENTREGADO': return 'Entregado';
      case 'EN_RUTA': return 'En Ruta';
      case 'EN_BODEGA': return 'En Bodega';
      case 'ACEPTADO': return 'Aceptado';
      case 'CREADO': return 'Creado';
      case 'CANCELADO': return 'Cancelado';
      default: return estado;
    }
  }
}
