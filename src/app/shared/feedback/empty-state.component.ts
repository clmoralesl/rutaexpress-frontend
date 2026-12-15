import { Component, Input, Output, EventEmitter } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  template: `
    <section class="empty-state"
             [class.error-state]="error"
             [attr.role]="error ? 'alert' : 'status'">
      <div class="symbol" aria-hidden="true">{{ error ? '!' : '◇' }}</div>
      <h3>{{ title }}</h3>
      <p>{{ message }}</p>
      @if (reintentable) {
        <button type="button" (click)="reintentar.emit()">
          Reintentar
        </button>
      }
    </section>
  `,
  styles: [`
    .empty-state {
      text-align: center; padding: 48px 24px;
      color: #64748b;
    }
    .symbol { font-size: 40px; color: #94a3b8; }
    h3 { color: #334155; margin: 12px 0 8px; }
    p { margin: 0; }
    .error-state .symbol,
    .error-state h3 { color: #b91c1c; }
    button {
      margin-top: 16px;
      padding: 10px 20px;
      border: 1px solid #334155;
      border-radius: 8px;
      background: #fff;
      color: #334155;
      cursor: pointer;
      font-weight: 600;
    }
    button:hover { background: #f1f5f9; }
    button:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: 3px;
    }
  `]
})
export class EmptyStateComponent {
  @Input() title = 'Sin resultados';
  @Input() message = 'Aún no tienes envíos registrados.';
  @Input() error = false;
  @Input() reintentable = false;
  @Output() reintentar = new EventEmitter<void>();
}
