import { Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  template: `
    @if (visible) {
      <div class="overlay">
        <section class="dialog" role="alertdialog" aria-modal="true"
                 aria-labelledby="confirm-title" aria-describedby="confirm-message">
          <h2 id="confirm-title">{{ title }}</h2>
          <div id="confirm-message">
            <p>{{ message }}</p>
            @if (efectos.length > 0) {
              <ul class="efectos">
                @for (efecto of efectos; track efecto) { <li>{{ efecto }}</li> }
              </ul>
            }
          </div>
          <div class="actions">
            <button #botonCancelar type="button" class="cancelar" (click)="cancelled.emit()">{{ textoCancelar }}</button>
            <button #botonConfirmar type="button" class="confirmar"
                    [class.primary]="!destructivo" [class.peligro]="destructivo"
                    (click)="confirmed.emit()">{{ textoConfirmar }}</button>
          </div>
        </section>
      </div>
    }
  `,
  styles: [`
    .overlay {
      position: fixed; inset: 0; z-index: 9998;
      background: #0009; display: grid;
      place-items: center; padding: 20px;
    }
    .dialog {
      background: white; color: #172033;
      padding: 28px; border-radius: 14px;
      width: min(420px, 100%);
      box-shadow: 0 12px 36px #0003;
    }
    .actions {
      display: flex; justify-content: flex-end;
      gap: 12px; margin-top: 24px;
    }
    button {
      padding: 10px 18px; border-radius: 8px;
      border: 1px solid #cbd5e1; cursor: pointer;
      background: white;
    }
    .primary {
      background: #1d4ed8; color: white;
      border-color: #1d4ed8;
    }
    .efectos { margin: 12px 0 0; padding-left: 20px; }
    .efectos li { margin-bottom: 4px; }
    .peligro { background: #b91c1c; color: white; border-color: #b91c1c; }
  `]
})
export class ConfirmDialogComponent {
  @Input() visible = false;
  @Input() title = 'Confirmar acción';
  @Input() message = '¿Deseas continuar?';
  @Input() efectos: readonly string[] = [];
  @Input() textoConfirmar = 'Confirmar';
  @Input() textoCancelar = 'Cancelar';
  @Input() destructivo = false;
  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  // El setter se invoca cuando el boton aparece en el DOM (al abrir el dialogo).
  @ViewChild('botonCancelar') set botonCancelar(ref: ElementRef<HTMLButtonElement> | undefined) {
    if (ref && this.destructivo) ref.nativeElement.focus();
  }
  @ViewChild('botonConfirmar') set botonConfirmar(ref: ElementRef<HTMLButtonElement> | undefined) {
    if (ref && !this.destructivo) ref.nativeElement.focus();
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.visible) this.cancelled.emit();
  }
}
