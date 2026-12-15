import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="acceso-denegado">
      <h1>Acceso denegado</h1>
      <p>No tienes los permisos necesarios para acceder a esta sección.</p>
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
export class AccesoDenegadoComponent {}