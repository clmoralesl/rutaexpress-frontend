import { PERMISOS } from './core/auth/roles';
import { Routes } from '@angular/router';
import { MsalGuard } from '@azure/msal-angular';

import { Login } from './features/login/login';
import { Landing } from './features/landing/landing';
import { RastreoComponent } from './features/rastreo/rastreo.component';
import { CatalogoComponent } from './features/catalogo/catalogo.component';
import { AuditoriaComponent } from './features/auditoria/auditoria.component';
import { ReportesComponent } from './features/reportes/reportes.component';
import { rolesGuard } from './core/auth/roles.guard';

export const routes: Routes = [
  {
    path: '',
    component: Landing,
    pathMatch: 'full'
  },
  {
    path: 'login',
    component: Login
  },
  {
    path: 'cotizar',
    loadComponent: () => import('./features/cotizar/cotizar.component').then(m => m.CotizarComponent)
  },
  {
    path: 'rastreo',
    component: RastreoComponent
  },
  {
    path: 'rastreo/:codigo',
    component: RastreoComponent
  },
  {
    path: 'catalogo',
    component: CatalogoComponent,
    canActivate: [MsalGuard]
  },
  {
    path: 'auditoria',
    component: AuditoriaComponent,
    canActivate: [MsalGuard, rolesGuard(...PERMISOS.AUDITORIA)]
  },
  {
    path: 'auditoria/:envioId',
    component: AuditoriaComponent,
    canActivate: [MsalGuard, rolesGuard(...PERMISOS.AUDITORIA_ENVIO)]
  },
  {
    path: 'reportes',
    component: ReportesComponent,
    canActivate: [MsalGuard, rolesGuard(...PERMISOS.REPORTES)]
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard').then(m => m.Dashboard),
    canActivate: [MsalGuard, rolesGuard(...PERMISOS.DASHBOARD)]
  },
  {
    path: 'envios/preregistro/:codigo',
    loadComponent: () => import('./features/shipments/guia-preregistro/guia-preregistro.component').then(m => m.GuiaPreregistroComponent),
    canActivate: [MsalGuard, rolesGuard(...PERMISOS.PREREGISTRO)]
  },
  {
    path: 'envios',
    loadComponent: () => import('./features/shipments/shipments').then(m => m.Shipments),
    canActivate: [MsalGuard, rolesGuard(...PERMISOS.ENVIOS)]
  },
  {
    path: 'bodega',
    loadComponent: () => import('./features/bodega/bodega.component').then(m => m.BodegaComponent),
    canActivate: [MsalGuard, rolesGuard(...PERMISOS.BODEGA)]
  },
  {
    path: 'acceso-denegado',
    loadComponent: () => import('./features/acceso-denegado.component').then(m => m.AccesoDenegadoComponent)
  },
  {
    path: '**',
    redirectTo: ''
  }
];
