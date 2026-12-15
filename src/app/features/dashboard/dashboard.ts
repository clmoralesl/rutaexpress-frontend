import { Component, inject } from '@angular/core';
import { SesionService } from '../../core/auth/sesion.service';
import { PanelOperativoComponent } from './panel-operativo/panel-operativo.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [PanelOperativoComponent],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard {
  readonly sesion = inject(SesionService);
}
