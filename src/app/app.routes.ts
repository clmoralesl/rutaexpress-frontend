import { PERMISOS } from './core/auth/roles';
import { Routes } from '@angular/router';
import { MsalGuard } from '@azure/msal-angular';

import { Landing } from './features/landing/landing';
import { RastreoComponent } from './features/rastreo/rastreo.component';
import { rolesGuard } from './core/auth/roles.guard';

export const routes: Routes = [
  {
    path: '',
    component: Landing,
    pathMatch: 'full'
  },
  {
    path: 'login',
    loadComponent: () => import('./features/login/login').then(m => m.Login)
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
    loadComponent: () => import('./features/catalogo/catalogo.component').then(m => m.CatalogoComponent),
    canActivate: [MsalGuard]
  },
  {
    path: 'auditoria',
    loadComponent: () => import('./features/auditoria/auditoria.component').then(m => m.AuditoriaComponent),
    canActivate: [MsalGuard, rolesGuard(...PERMISOS.AUDITORIA)]
  },
  {
    path: 'auditoria/:envioId',
    loadComponent: () => import('./features/auditoria/auditoria.component').then(m => m.AuditoriaComponent),
    canActivate: [MsalGuard, rolesGuard(...PERMISOS.AUDITORIA_ENVIO)]
  },
  {
    path: 'reportes',
    loadComponent: () => import('./features/reportes/reportes.component').then(m => m.ReportesComponent),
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
