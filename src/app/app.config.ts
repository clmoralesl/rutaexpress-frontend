import { AuthService } from './core/auth/auth.service';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection
} from '@angular/core';

import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { ViewportScroller } from '@angular/common';

import {
  provideHttpClient,
  withInterceptorsFromDi,
  HTTP_INTERCEPTORS
} from '@angular/common/http';

import {
  MSAL_INSTANCE,
  MSAL_GUARD_CONFIG,
  MSAL_INTERCEPTOR_CONFIG,
  MsalBroadcastService,
  MsalService,
  MsalGuard,
  MsalInterceptor,
  MsalGuardConfiguration
} from '@azure/msal-angular';

import {
  BrowserCacheLocation,
  InteractionType,
  IPublicClientApplication,
  PublicClientApplication
} from '@azure/msal-browser';

import { routes } from './app.routes';
import { environment } from '../environments/environment';
import { msalInterceptorConfigFactory } from './core/auth/msal.config';
import { GlobalHttpErrorInterceptor } from './core/interceptors/global-http-error.interceptor';

export function inicializarOffsetScroll(scroller: ViewportScroller): () => [number, number] {
  const calculadorOffset = (): [number, number] => [
    0,
    document.querySelector('app-navbar')?.getBoundingClientRect().height ?? 64
  ];
  scroller.setOffset(calculadorOffset);
  return calculadorOffset;
}

export function msalInstanceFactory(): IPublicClientApplication {
  return new PublicClientApplication({
    auth: {
      clientId: environment.azure.clientId,
      authority: `https://login.microsoftonline.com/${environment.azure.tenantId}`,
      redirectUri: typeof window !== 'undefined' ? (window.location.origin + '/') : environment.azure.redirectUri
    },
    cache: {
      cacheLocation: BrowserCacheLocation.SessionStorage
    }
  });
}

export function msalGuardConfigFactory(): MsalGuardConfiguration {
  return {
    interactionType: InteractionType.Redirect,
    authRequest: (_authService, state) => {
      if (typeof window !== 'undefined' && state?.url) {
        sessionStorage.setItem('rutaexpress_url_retorno', state.url);
      }
      return {
        scopes: environment.azure.scopes
      };
    }
  };
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),

    provideZoneChangeDetection({
      eventCoalescing: true
    }),

    provideRouter(
      routes,
      withInMemoryScrolling({
        anchorScrolling: 'enabled',
        scrollPositionRestoration: 'enabled'
      })
    ),

    provideHttpClient(withInterceptorsFromDi()),

    {
      provide: HTTP_INTERCEPTORS,
      useClass: MsalInterceptor,
      multi: true
    },

    {
      provide: HTTP_INTERCEPTORS,
      useClass: GlobalHttpErrorInterceptor,
      multi: true
    },

    {
      provide: MSAL_INSTANCE,
      useFactory: msalInstanceFactory
    },

    {
      provide: MSAL_GUARD_CONFIG,
      useFactory: msalGuardConfigFactory
    },

    {
      provide: MSAL_INTERCEPTOR_CONFIG,
      useFactory: msalInterceptorConfigFactory
    },

    MsalService,
    MsalBroadcastService,
    MsalGuard,

    provideAppInitializer(async () => {
      inicializarOffsetScroll(inject(ViewportScroller));

      const msalService = inject(MsalService);
      const authService = inject(AuthService);

      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('access_token');
      }

      await msalService.instance.initialize();

      try {
        const resultado =
          await msalService.instance.handleRedirectPromise();

        if (resultado?.account) {
          msalService.instance.setActiveAccount(resultado.account);
          if (typeof window !== 'undefined') {
            sessionStorage.setItem(
              'rutaexpress_login_completado',
              'true'
            );
          }
        } else if (!msalService.instance.getActiveAccount() && msalService.instance.getAllAccounts().length > 0) {
          msalService.instance.setActiveAccount(msalService.instance.getAllAccounts()[0]);
        }
      } catch (error) {
        console.error(
          'Error procesando la redirección de Microsoft',
          error
        );
      }
      await authService.cargarRoles();
    })
  ]
};
