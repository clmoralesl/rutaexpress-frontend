import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input, OnChanges, TemplateRef } from '@angular/core';
import { ContextoHito, HitoLineaTiempo, ModoLineaTiempo } from './hitos-linea-tiempo';

@Component({
  selector: 'app-linea-tiempo-envio',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './linea-tiempo-envio.component.html',
  styleUrl: './linea-tiempo-envio.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.con-plantilla]': 'plantillaHito !== null'
  }
})
export class LineaTiempoEnvioComponent implements OnChanges {
  @Input({ required: true }) hitos: readonly HitoLineaTiempo[] = [];
  @Input({ required: true }) modo: ModoLineaTiempo = 'publico';
  @Input() etiqueta = 'Historial del envío';
  @Input() textoVacio = 'Sin eventos registrados';
  @Input() plantillaHito: TemplateRef<ContextoHito> | null = null;

  hitosVisibles: HitoLineaTiempo[] = [];

  ngOnChanges(): void {
    if (this.modo === 'publico') {
      this.hitosVisibles = (this.hitos ?? []).map((h) => ({
        ...h,
        responsable: null,
        motivoCancelacion: null
      }));
    } else {
      this.hitosVisibles = (this.hitos ?? []).slice();
    }
  }
}
