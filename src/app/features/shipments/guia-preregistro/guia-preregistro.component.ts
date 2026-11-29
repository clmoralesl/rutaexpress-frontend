import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  ViewChild,
  inject,
  signal
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';

import { Envio, EnviosService, Region } from '../../../core/services/envios.service';
import {
  AVISO_REFERENCIAL,
  PublicoService,
  ServicioPublico,
  SucursalPublica
} from '../../../core/services/publico.service';
import { formatearClp } from '../../../core/utils/formato.util';
import {
  HORARIO_NO_INFORMADO,
  SERVICIO_NO_DISPONIBLE,
  SUCURSAL_NO_DISPONIBLE,
  SucursalResuelta,
  construirUrlRastreo,
  esCodigoSeguimientoValido,
  resolverNombreServicio,
  resolverSucursal
} from '../../../core/utils/guia-preregistro.util';
import { generarQrSvg } from '../../../core/utils/qr.util';
import { AyudaPlegableComponent } from '../../../shared/components/ayuda-plegable/ayuda-plegable.component';

export type EstadoGuia = 'cargando' | 'listo' | 'no-encontrado';

@Component({
  selector: 'app-guia-preregistro',
  standalone: true,
  imports: [CommonModule, RouterLink, AyudaPlegableComponent],
  templateUrl: './guia-preregistro.component.html',
  styleUrl: './guia-preregistro.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class GuiaPreregistroComponent implements OnInit, AfterViewInit {
  private readonly route = inject(ActivatedRoute);
  private readonly enviosService = inject(EnviosService);
  private readonly publicoService = inject(PublicoService);
  private readonly sanitizer = inject(DomSanitizer);

  @ViewChild('tituloGuia') tituloGuia?: ElementRef<HTMLHeadingElement>;

  readonly envio = signal<Envio | null>(null);
  readonly sucursal = signal<SucursalResuelta | null>(null);
  readonly servicio = signal<string | null>(null);
  readonly qrSvg = signal<SafeHtml | null>(null);
  readonly urlRastreo = signal<string | null>(null);
  readonly estado = signal<EstadoGuia>('cargando');

  readonly fechaEmision = new Date().toLocaleString('es-CL', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });

  readonly SUCURSAL_NO_DISPONIBLE = SUCURSAL_NO_DISPONIBLE;
  readonly HORARIO_NO_INFORMADO = HORARIO_NO_INFORMADO;
  readonly SERVICIO_NO_DISPONIBLE = SERVICIO_NO_DISPONIBLE;
  readonly AVISO_REFERENCIAL = AVISO_REFERENCIAL;

  ngOnInit(): void {
    const codigoParam = this.route.snapshot.paramMap.get('codigo');
    if (!esCodigoSeguimientoValido(codigoParam)) {
      this.estado.set('no-encontrado');
      return;
    }
    const codigo = codigoParam;

    const catalogos$ = forkJoin({
      sucursales: this.publicoService.obtenerSucursales().pipe(catchError(() => of([] as SucursalPublica[]))),
      servicios: this.publicoService.obtenerServicios().pipe(catchError(() => of([] as ServicioPublico[]))),
      regiones: this.publicoService.obtenerRegiones().pipe(catchError(() => of([] as Region[])))
    }).pipe(
      catchError(() => of({
        sucursales: [] as SucursalPublica[],
        servicios: [] as ServicioPublico[],
        regiones: [] as Region[]
      }))
    );

    const navEnvio = history.state?.envio as Envio | undefined;
    const envio$ = (navEnvio && navEnvio.codigoSeguimiento === codigo)
      ? of(navEnvio)
      : this.enviosService.listar().pipe(
          map(lista => lista.find(e => e.codigoSeguimiento === codigo) ?? null),
          catchError(() => of(null))
        );

    forkJoin({
      envio: envio$,
      catalogos: catalogos$
    }).subscribe({
      next: ({ envio, catalogos }) => {
        if (!envio) {
          this.estado.set('no-encontrado');
          return;
        }

        this.envio.set(envio);

        const sucursalRes = resolverSucursal(
          envio.preregistro?.sucursalOrigenId,
          catalogos.sucursales,
          catalogos.regiones
        );
        this.sucursal.set(sucursalRes);

        const servicioRes = resolverNombreServicio(
          envio.preregistro?.servicioId,
          catalogos.servicios
        );
        this.servicio.set(servicioRes);

        const origin = window.location.origin;
        const url = construirUrlRastreo(origin, codigo);
        this.urlRastreo.set(url);
        if (url) {
          try {
            const rawSvg = generarQrSvg(url, 180);
            this.qrSvg.set(this.sanitizer.bypassSecurityTrustHtml(rawSvg));
          } catch {
            this.qrSvg.set(null);
          }
        } else {
          this.qrSvg.set(null);
        }

        this.estado.set('listo');
      },
      error: () => {
        this.estado.set('no-encontrado');
      }
    });
  }

  ngAfterViewInit(): void {
    this.tituloGuia?.nativeElement?.focus();
  }

  formatearMonto(monto: number | undefined | null): string {
    return formatearClp(monto || 0);
  }

  imprimir(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }
}
