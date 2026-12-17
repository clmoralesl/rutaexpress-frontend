import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

/** Pide al listado de envios, si ya esta en pantalla, que abra el envio indicado en ?detalle= (issue #152). */
@Injectable({ providedIn: 'root' })
export class AperturaEnvioService {
  private readonly solicitudes = new Subject<void>();
  readonly solicitudes$ = this.solicitudes.asObservable();

  solicitar(): void {
    this.solicitudes.next();
  }
}
