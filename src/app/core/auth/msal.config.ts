import { MsalInterceptorConfiguration } from '@azure/msal-angular';
import { InteractionType } from '@azure/msal-browser';
import { environment } from '../../../environments/environment';
import { obtenerApiUrl } from '../config/config-ejecucion';

export function msalInterceptorConfigFactory(): MsalInterceptorConfiguration {
  const base = obtenerApiUrl();
  const protectedResourceMap = new Map<string, Array<string> | null>();

  // Endpoints publicos sin autenticacion.
  protectedResourceMap.set(
    `${base}/api/publico/*`,
    null
  );

  // Endpoints BFF protegidos mediante MSAL.
  protectedResourceMap.set(
    `${base}/api/bff/*`,
    environment.azure.scopes
  );

  // Cobertura general de rutas protegidas.
  protectedResourceMap.set(
    `${base}/api/*`,
    environment.azure.scopes
  );

  return {
    interactionType: InteractionType.Redirect,
    protectedResourceMap
  };
}
