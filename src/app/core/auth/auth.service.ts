import { normalizarRol } from './roles';
import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { MsalService } from '@azure/msal-angular';
import { validarUrlRetorno } from './url-retorno.util';
import { environment } from '../../../environments/environment';

export const CLAVE_AVISOS_ENVIO = 'rutaexpress_avisos_envio';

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

  private rolesApi: string[] = [];
  private cuentaRoles: string | null = null;
  private versionRoles = 0;

  limpiarRoles(): void {
    this.versionRoles++;
    this.rolesApi = [];
    this.cuentaRoles = null;
  }

  async cargarRoles(): Promise<void> {
    this.limpiarRoles();

    const version = this.versionRoles;
    const cuenta = this.msalService.instance.getActiveAccount();

    if (!cuenta) return;

    try {
      const resultado = await this.msalService.instance.acquireTokenSilent({
        account: cuenta,
        scopes: environment.azure.scopes
      });

      if (
        version !== this.versionRoles ||
        cuenta.homeAccountId !==
          this.msalService.instance.getActiveAccount()?.homeAccountId
      ) {
        return;
      }

      const partes = resultado.accessToken.split('.');
      if (partes.length !== 3) return;

      const payload = partes[1]
        .replace(/-/g, '+')
        .replace(/_/g, '/');

      const claims = JSON.parse(atob(payload));

      this.rolesApi = Array.isArray(claims.roles)
        ? claims.roles
            .filter((rol: unknown) => typeof rol === 'string')
            .map(normalizarRol)
        : [];

      this.cuentaRoles = cuenta.homeAccountId;
    } catch {
      if (version === this.versionRoles) {
        this.limpiarRoles();
      }
    }
  }

  obtenerRoles(): string[] {
    const cuenta = this.msalService.instance.getActiveAccount();

    if (!cuenta || cuenta.homeAccountId !== this.cuentaRoles) {
      return [];
    }

    return [...this.rolesApi];
  }

  obtenerRolActivo(): string {
    const roles = this.obtenerRoles();

    return roles.length > 0 ? roles[0] : 'Sin rol';
  }

  tieneRol(...rolesPermitidos: string[]): boolean {
    const rolesUsuario = this.obtenerRoles();

    return rolesPermitidos.some(
      (rol) => rolesUsuario.some(actual => normalizarRol(actual) === normalizarRol(rol))
    );
  }

  /**
   * Cierra la sesion en la aplicacion y en Microsoft. Se entrega la cuenta activa para que MSAL envie
   * logout_hint y Microsoft no pida elegirla; requiere el claim opcional login_hint en Entra ID (issue #149).
   */
  cerrarSesion(): void {
    const cuenta =
      this.msalService.instance.getActiveAccount() ??
      this.msalService.instance.getAllAccounts()[0] ??
      null;

    this.limpiarRoles();
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('rutaexpress_url_retorno');
      sessionStorage.removeItem('rutaexpress_login_completado');
      sessionStorage.removeItem('access_token');
      sessionStorage.removeItem('rutaexpress_ultimo_intento_401');
      sessionStorage.removeItem(CLAVE_AVISOS_ENVIO);
      sessionStorage.setItem('rutaexpress_sesion_cerrada', 'true');
    }

    this.msalService.logoutRedirect({
      account: cuenta,
      postLogoutRedirectUri: typeof window !== 'undefined' ? (window.location.origin + '/') : environment.azure.redirectUri
    }).subscribe();
  }
}
