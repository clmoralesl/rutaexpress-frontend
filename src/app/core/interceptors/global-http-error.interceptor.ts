import { Injectable, inject } from '@angular/core';
import {
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
  HttpErrorResponse
} from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { NotificationService } from '../../shared/feedback/notification.service';
import { AuthService } from '../auth/auth.service';

/**
 * Interceptor HTTP global para RutaExpress.
 * - 401 Unauthorized: Dispara reautenticacion controlada y conserva la URL solicitada originalmente,
 *   evitando bucles de redireccion.
 * - 403 Forbidden: Presenta un mensaje uniforme de permisos insuficientes.
 * - 5xx Server Error: Presenta un mensaje uniforme de indisponibilidad del servidor.
 * - Excluye endpoints de /api/publico/** para respetar el manejo de errores especifico y amigable de rastreo y cotizaciones.
 */
@Injectable({
  providedIn: 'root'
})
export class GlobalHttpErrorInterceptor implements HttpInterceptor {
  private readonly notificationService = inject(NotificationService);
  private readonly authService = inject(AuthService);
  private reautenticando = false;

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    return next.handle(request).pipe(
      catchError((error: HttpErrorResponse) => {
        // Los endpoints publicos manejan sus propios errores de negocio y mensajes amigables
        if (request.url.includes('/api/publico/')) {
          return throwError(() => error);
        }

        if (error.status === 401) {
          this.manejarError401();
        } else if (error.status === 403) {
          this.notificationService.error(
            'No tiene permisos para realizar esta acción o consultar este recurso.'
          );
        } else if (error.status >= 500 && error.status < 600) {
          this.notificationService.error(
            'Ocurrió un error en el servidor. Por favor, intente nuevamente más tarde.'
          );
        }

        return throwError(() => error);
      })
    );
  }

  private manejarError401(): void {
    if (this.reautenticando) {
      return;
    }

    if (typeof window !== 'undefined') {
      const rutaActual = window.location.pathname + window.location.search;
      if (rutaActual && !rutaActual.includes('/login')) {
        sessionStorage.setItem('rutaexpress_url_retorno', rutaActual);
      }
    }

    this.reautenticando = true;
    this.notificationService.warning(
      'Su sesión ha expirado o requiere autenticación. Redirigiendo al inicio de sesión...'
    );

    setTimeout(() => {
      this.reautenticando = false;
      this.authService.iniciarSesion();
    }, 1500);
  }
}
