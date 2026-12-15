import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SesionService } from './sesion.service';

export const rolesGuard = (...roles: string[]): CanActivateFn => () => {
  const sesion = inject(SesionService);
  const router = inject(Router);

  if (sesion.tieneRol(...roles)) {
    return true;
  }
  return router.parseUrl('/acceso-denegado');
};
