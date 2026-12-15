import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MsalBroadcastService } from '@azure/msal-angular';
import { InteractionStatus } from '@azure/msal-browser';
import { filter, take } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { validarUrlRetorno } from '../../core/auth/url-retorno.util';
import { SesionService } from '../../core/auth/sesion.service';

/**
 * Componente de acceso al sistema RutaExpress.
 * En cumplimiento de la decision D4, opera como redireccion directa:
 * - Si el usuario ya posee sesion activa, navega al dashboard o a la URL solicitada.
 * - Si acaba de cerrar sesion, muestra el aviso y espera a que el usuario decida volver a entrar (issue #149).
 * - Si no posee sesion, espera el fin de interacciones pendientes e inicia el flujo de autenticacion con Microsoft.
 */
@Component({
  selector: 'app-login',
  standalone: true,
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login implements OnInit {
  private readonly sesion = inject(SesionService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly msalBroadcast = inject(MsalBroadcastService);

  readonly sesionCerrada = signal(false);

  ngOnInit(): void {
    const returnUrl = validarUrlRetorno(this.route.snapshot.queryParamMap.get('returnUrl'));
    if (returnUrl && typeof window !== 'undefined') {
      sessionStorage.setItem('rutaexpress_url_retorno', returnUrl);
    }

    if (this.sesion.autenticado()) {
      const destino = returnUrl && returnUrl !== '/login' ? returnUrl : '/dashboard';
      this.router.navigateByUrl(destino);
      return;
    }

    // Redirigir de inmediato podria volver a iniciar la sesion que el usuario acaba de cerrar
    if (this.route.snapshot.queryParamMap.get('sesionCerrada') === 'true') {
      this.sesionCerrada.set(true);
      return;
    }

    this.msalBroadcast.inProgress$
      .pipe(
        filter((estado) => estado === InteractionStatus.None),
        take(1)
      )
      .subscribe(() => this.authService.iniciarSesion(returnUrl ?? undefined));
  }

  iniciarSesionManual(): void {
    const returnUrl = validarUrlRetorno(this.route.snapshot.queryParamMap.get('returnUrl')) ?? undefined;
    this.authService.iniciarSesion(returnUrl);
  }
}
