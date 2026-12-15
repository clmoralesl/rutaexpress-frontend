import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { SesionService } from '../../core/auth/sesion.service';
import { obtenerApiUrl } from '../../core/config/config-ejecucion';
import { PanelOperativoComponent } from './panel-operativo/panel-operativo.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, PanelOperativoComponent],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard {
  readonly sesion = inject(SesionService);

  respuestaApi: any;

  constructor(private readonly http: HttpClient) {}

  probarInterceptor(): void {
    const url = `${obtenerApiUrl()}/api/cliente/mis-envios`;
    this.http.get(url).subscribe({
      next: (res) => this.respuestaApi = res,
      error: (err) => this.respuestaApi = { error: err.message }
    });
  }
}
