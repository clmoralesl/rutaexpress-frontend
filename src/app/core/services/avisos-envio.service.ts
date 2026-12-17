import { HttpBackend, HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { MsalService } from '@azure/msal-angular';
import { InteractionRequiredAuthError } from '@azure/msal-browser';
import { Subscription, from, switchMap, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CLAVE_AVISOS_ENVIO } from '../auth/auth.service';
import { ROLES } from '../auth/roles';
import { SesionService } from '../auth/sesion.service';
import { obtenerApiUrl } from '../config/config-ejecucion';

export interface AvisoEnvio {
  eventoId: string;
  envioId: number;
  codigoSeguimiento: string;
  estado: string;
}

interface ConsultaAvisos {
  cursor: string;
  avisos: AvisoEnvio[];
}

export const MAXIMO_VISIBLE = 3;
const PAUSA_MS = 1000;
const ESPERA_INICIAL_MS = 5000;
const ESPERA_MAXIMA_MS = 60000;
const LIMITE_RESPUESTA_MS = 25000;

/**
 * Avisos de cambio de estado para el cliente (issue #152). Consulta en espera: el servidor responde
 * cuando llega un evento de Kafka o a los 10 segundos, y se vuelve a preguntar.
 * Es una tarea de fondo: ante un fallo reintenta o se detiene, pero nunca muestra errores ni redirige.
 */
@Injectable({ providedIn: 'root' })
export class AvisosEnvioService {
  // Sin interceptores: el de MSAL redirige al login y el global muestra errores en pantalla
  private readonly http = new HttpClient(inject(HttpBackend));
  private readonly msal = inject(MsalService);
  private readonly sesion = inject(SesionService);

  private readonly lista = signal<AvisoEnvio[]>([]);
  readonly visibles = computed(() => this.lista().slice(0, MAXIMO_VISIBLE));
  readonly restantes = computed(() => Math.max(0, this.lista().length - MAXIMO_VISIBLE));

  private cuenta: string | null = null;
  private cursor: string | null = null;
  private fallos = 0;
  private consulta?: Subscription;
  private temporizador?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const esCliente = this.sesion.autenticado() && this.sesion.tieneRol(ROLES.CLIENTE);
      untracked(() => (esCliente ? this.iniciar() : this.detener()));
    });
    inject(DestroyRef).onDestroy(() => this.detener());
  }

  cerrar(eventoId: string): void {
    this.lista.update((avisos) => avisos.filter((a) => a.eventoId !== eventoId));
    this.guardar();
  }

  private iniciar(): void {
    const cuenta = this.msal.instance.getActiveAccount()?.homeAccountId ?? null;
    if (!cuenta || cuenta === this.cuenta) return;
    this.detener();
    this.cuenta = cuenta;
    this.recuperar(cuenta);
    this.consultar();
  }

  private detener(): void {
    this.consulta?.unsubscribe();
    clearTimeout(this.temporizador);
    this.cuenta = null;
    this.cursor = null;
    this.fallos = 0;
    this.lista.set([]);
  }

  private consultar(): void {
    const cuenta = this.msal.instance.getActiveAccount();
    if (!cuenta) return;
    const token = this.msal.instance.acquireTokenSilent({ account: cuenta, scopes: environment.azure.scopes });
    this.consulta = from(token)
      .pipe(
        switchMap(({ accessToken }) =>
          this.http.get<ConsultaAvisos>(`${obtenerApiUrl()}/api/bff/envios/avisos`, {
            headers: { Authorization: `Bearer ${accessToken}` },
            params: this.cursor ? new HttpParams().set('cursor', this.cursor) : undefined
          })
        ),
        timeout(LIMITE_RESPUESTA_MS)
      )
      .subscribe({
        next: (respuesta) => {
          this.fallos = 0;
          this.incorporar(respuesta);
          this.programar(PAUSA_MS);
        },
        error: (error: unknown) => this.manejarFallo(error)
      });
  }

  private manejarFallo(error: unknown): void {
    if (error instanceof HttpErrorResponse && error.status === 400) {
      this.cursor = null; // cursor guardado no valido: se pide uno nuevo
    } else if (
      error instanceof InteractionRequiredAuthError ||
      (error instanceof HttpErrorResponse && [401, 403, 404].includes(error.status))
    ) {
      return; // sin sesion o sin permiso: insistir no cambia el resultado
    }
    this.programar(Math.min(ESPERA_INICIAL_MS * 2 ** this.fallos++, ESPERA_MAXIMA_MS));
  }

  private programar(ms: number): void {
    this.temporizador = setTimeout(() => this.consultar(), ms);
  }

  private incorporar({ cursor, avisos }: ConsultaAvisos): void {
    this.cursor = cursor;
    if (avisos.length > 0) {
      this.lista.update((actuales) =>
        avisos.reduce((lista, nuevo) => [nuevo, ...lista.filter((a) => a.envioId !== nuevo.envioId)], actuales)
      );
    }
    this.guardar();
  }

  private guardar(): void {
    try {
      sessionStorage.setItem(
        CLAVE_AVISOS_ENVIO,
        JSON.stringify({ cuenta: this.cuenta, cursor: this.cursor, avisos: this.lista() })
      );
    } catch {
      // Sin almacenamiento disponible los avisos siguen funcionando, pero no sobreviven a una recarga
    }
  }

  private recuperar(cuenta: string): void {
    try {
      const guardado = JSON.parse(sessionStorage.getItem(CLAVE_AVISOS_ENVIO) ?? 'null');
      if (guardado?.cuenta !== cuenta || !Array.isArray(guardado.avisos)) return;
      this.cursor = typeof guardado.cursor === 'string' ? guardado.cursor : null;
      this.lista.set(guardado.avisos);
    } catch {
      // Contenido ilegible: se comienza sin avisos
    }
  }
}
