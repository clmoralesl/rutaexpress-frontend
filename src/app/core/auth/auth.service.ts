import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { MsalService } from '@azure/msal-angular';
import { validarUrlRetorno } from './url-retorno.util';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  constructor(
    private readonly msalService: MsalService,
    private readonly router: Router
  ) {}

  iniciarSesion(urlRetorno?: string): void {
    if (typeof window !== 'undefined' && urlRetorno && validarUrlRetorno(urlRetorno)) {
      sessionStorage.setItem('rutaexpress_url_retorno', urlRetorno);
    }

    this.msalService.loginRedirect({
      scopes: environment.azure.scopes
    }).subscribe();
  }

  obtenerNombreUsuario(): string {
    const cuenta =
      this.msalService.instance.getActiveAccount() ??
      this.msalService.instance.getAllAccounts()[0] ??
      null;

    return cuenta?.name ?? cuenta?.username ?? 'Usuario';
  }

  obtenerRoles(): string[] {
    const cuenta =
      this.msalService.instance.getActiveAccount() ??
      this.msalService.instance.getAllAccounts()[0] ??
      null;

    if (!cuenta?.idTokenClaims) {
      return [];
    }

    const claims = cuenta.idTokenClaims as Record<string, unknown>;
    const rolesClaim = claims['roles'] ?? claims['role'];

    if (Array.isArray(rolesClaim)) {
      return rolesClaim.map(r => String(r).trim()).filter(r => r.length > 0);
    }

    if (typeof rolesClaim === 'string' && rolesClaim.trim() !== '') {
      return [rolesClaim.trim()];
    }

    return [];
  }

  obtenerRolActivo(): string {
    const roles = this.obtenerRoles();

    return roles.length > 0 ? roles[0] : 'Sin rol';
  }

  tieneRol(...rolesPermitidos: string[]): boolean {
    const rolesUsuario = this.obtenerRoles();

    return rolesPermitidos.some(
      (rol) => rolesUsuario.includes(rol)
    );
  }

  cerrarSesion(): void {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('rutaexpress_url_retorno');
      sessionStorage.removeItem('rutaexpress_login_completado');
      sessionStorage.removeItem('access_token');
      sessionStorage.removeItem('rutaexpress_ultimo_intento_401');
    }

    this.msalService.logoutRedirect({
      postLogoutRedirectUri: typeof window !== 'undefined' ? (window.location.origin + '/') : environment.azure.redirectUri
    }).subscribe();
  }
}
