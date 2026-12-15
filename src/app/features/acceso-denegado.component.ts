import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SesionService } from '../core/auth/sesion.service';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="acceso-denegado">
      <h1>Acceso denegado</h1>
      <p>No tienes los permisos necesarios para acceder a esta sección.</p>
      @if (sesion.roles().length === 0) {
        <p>Tu cuenta no tiene un rol asignado. Solicita acceso al administrador de RutaExpress.</p>
      }
      <a routerLink="/">Volver al inicio</a>
    </main>
  `,
  styles: [`
    .acceso-denegado {
      padding: 4rem 1.5rem;
      text-align: center;
    }
  `]
})
export class AccesoDenegadoComponent {
  readonly sesion = inject(SesionService);
}