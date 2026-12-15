import { signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';

export type EstadoBloque<T> =
  | { readonly fase: 'cargando' }
  | { readonly fase: 'error' }
  | { readonly fase: 'listo'; readonly datos: T };

/** Carga independiente de un bloque del Dashboard: un fallo solo afecta a su propio bloque. */
export class BloqueDatos<T> {
  private suscripcion?: Subscription;
  private readonly estadoInterno = signal<EstadoBloque<T>>({ fase: 'cargando' });
  readonly estado = this.estadoInterno.asReadonly();

  constructor(private readonly fuente: () => Observable<T>) {}

  cargar(): void {
    this.cancelar();
    this.estadoInterno.set({ fase: 'cargando' });
    this.suscripcion = this.fuente().subscribe({
      next: (datos) => this.estadoInterno.set({ fase: 'listo', datos }),
      error: () => this.estadoInterno.set({ fase: 'error' })
    });
  }

  cancelar(): void {
    this.suscripcion?.unsubscribe();
  }
}
