import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AperturaEnvioService } from '../../../core/services/apertura-envio.service';
import { AvisoEnvio, AvisosEnvioService } from '../../../core/services/avisos-envio.service';
import { etiquetaEstado } from '../../../core/utils/acciones-envio';

@Component({
  selector: 'app-avisos-envio',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="avisos" aria-label="Avisos de tus envíos" aria-live="polite">
      @for (aviso of avisos.visibles(); track aviso.eventoId) {
        <div class="aviso">
          <button type="button" class="abrir" (click)="abrir(aviso)">
            <strong>{{ etiquetaEstado(aviso.estado) }}</strong>
            <span>Tu envío {{ aviso.codigoSeguimiento }} cambió de estado.</span>
            <span class="ver">Ver envío</span>
          </button>
          <button type="button" class="cerrar" (click)="avisos.cerrar(aviso.eventoId)"
                  [attr.aria-label]="'Cerrar aviso del envío ' + aviso.codigoSeguimiento">&times;</button>
        </div>
      }
      @if (avisos.restantes() > 0) {
        <p class="restantes">y {{ avisos.restantes() }} más</p>
      }
    </section>
  `,
  styles: [`
    .avisos {
      position: fixed; right: 20px; bottom: 20px; z-index: 1040;
      display: grid; gap: 10px; width: min(340px, calc(100vw - 40px));
      pointer-events: none;
    }
    .aviso, .restantes {
      pointer-events: auto; background: #fff; color: #172033;
      border-radius: 10px; box-shadow: 0 6px 24px #0003;
    }
    .aviso { display: flex; align-items: flex-start; border-left: 5px solid #2563eb; animation: entrar .2s ease-out; }
    .restantes { margin: 0; padding: 6px 14px; font-size: 14px; justify-self: end; }
    button { background: transparent; border: 0; color: inherit; font: inherit; cursor: pointer; border-radius: 8px; }
    button:focus-visible { outline: 3px solid #2563eb; outline-offset: -3px; }
    .abrir { flex: 1; min-width: 0; display: grid; gap: 4px; padding: 14px 4px 14px 14px; text-align: left; overflow-wrap: anywhere; }
    .ver { color: #1d4ed8; text-decoration: underline; }
    .cerrar { min-width: 44px; min-height: 44px; font-size: 22px; }
    @keyframes entrar { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .aviso { animation: none; } }
  `]
})
export class AvisosEnvioComponent {
  readonly avisos = inject(AvisosEnvioService);
  readonly etiquetaEstado = etiquetaEstado;
  private readonly router = inject(Router);
  private readonly apertura = inject(AperturaEnvioService);

  async abrir(aviso: AvisoEnvio): Promise<void> {
    // Si ya esta en /envios, Angular reutiliza la pantalla y hay que pedirle que abra el detalle
    const enListado = this.router.url.split(/[?#]/)[0] === '/envios';
    this.avisos.cerrar(aviso.eventoId);
    await this.router.navigate(['/envios'], { queryParams: { detalle: aviso.codigoSeguimiento } });
    if (enListado) {
      this.apertura.solicitar();
    }
  }
}
