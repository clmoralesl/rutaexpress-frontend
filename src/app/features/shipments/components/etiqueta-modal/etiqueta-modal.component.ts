import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Envio } from '../../../../core/services/envios.service';
import { ServicioPublico, SucursalPublica } from '../../../../core/services/publico.service';
import { generarCodigoBarrasSvg } from '../../../../core/utils/etiqueta.util';
import {
  SERVICIO_NO_DISPONIBLE,
  SUCURSAL_NO_DISPONIBLE,
  construirUrlRastreo,
  esCodigoSeguimientoValido,
  resolverNombreServicio,
  resolverSucursal
} from '../../../../core/utils/guia-preregistro.util';
import { generarQrSvg } from '../../../../core/utils/qr.util';

@Component({
  selector: 'app-etiqueta-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './etiqueta-modal.component.html',
  styleUrl: './etiqueta-modal.component.scss'
})
export class EtiquetaModalComponent implements OnChanges {

  @Input() visible = false;
  @Input() envio: Envio | null = null;
  @Input() encoladoRabbitMQ = false;
  @Input() sucursales: SucursalPublica[] = [];
  @Input() servicios: ServicioPublico[] = [];

  @Output() cerrar = new EventEmitter<void>();
  @Output() reintentarEncolado = new EventEmitter<Envio>();

  codigoBarrasSvg: SafeHtml | null = null;
  qrSvg: SafeHtml | null = null;
  urlSeguimiento = '';
  fechaEmision = '';

  constructor(private sanitizer: DomSanitizer) {}

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['envio'] || changes['visible'] || changes['sucursales'] || changes['servicios']) && this.envio) {
      this.actualizarGraficosEtiqueta();
    }
  }

  actualizarGraficosEtiqueta(): void {
    if (!this.envio || !esCodigoSeguimientoValido(this.envio.codigoSeguimiento)) {
      this.codigoBarrasSvg = null;
      this.qrSvg = null;
      this.urlSeguimiento = '';
      return;
    }

    const codigo = this.envio.codigoSeguimiento;
    this.fechaEmision = new Date().toLocaleString('es-CL', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });

    const host = typeof window !== 'undefined' ? window.location.origin : 'https://rutaexpress.cl';
    const url = construirUrlRastreo(host, codigo);

    const rawBarcodeSvg = generarCodigoBarrasSvg(codigo, 340, 56, false);
    this.codigoBarrasSvg = this.sanitizer.bypassSecurityTrustHtml(rawBarcodeSvg);

    if (url) {
      this.urlSeguimiento = url;
      const rawQrSvg = generarQrSvg(url, 140);
      this.qrSvg = this.sanitizer.bypassSecurityTrustHtml(rawQrSvg);
    } else {
      this.urlSeguimiento = '';
      this.qrSvg = null;
    }
  }

  nombreServicio(): string {
    return (resolverNombreServicio(this.envio?.preregistro?.servicioId, this.servicios) ?? SERVICIO_NO_DISPONIBLE).toUpperCase();
  }

  nombreSucursal(): string {
    return resolverSucursal(this.envio?.preregistro?.sucursalOrigenId, this.sucursales, [])?.nombre ?? SUCURSAL_NO_DISPONIBLE;
  }

  imprimir(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  solicitarReencolado(): void {
    if (this.envio) {
      this.reintentarEncolado.emit(this.envio);
    }
  }

  cerrarModal(): void {
    this.cerrar.emit();
  }
}
