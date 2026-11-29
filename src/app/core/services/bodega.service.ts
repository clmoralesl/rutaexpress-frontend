import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { obtenerApiUrl } from '../config/config-ejecucion';

export interface TicketPicking {
  id: number;
  envioId: number;
  codigoSeguimiento: string;
  zonaPicking: string;
  comunaDestino: string;
  estado: string;
  fechaCreacion: string;
  fechaGeneracion?: string | null;
  fechaPreparacion?: string | null;
  preparadoPorEmail?: string | null;
}

export interface PaginaTicketsPicking {
  contenido: TicketPicking[];
  pagina: number;
  tamano: number;
  totalElementos: number;
  totalPaginas: number;
}

@Injectable({
  providedIn: 'root'
})
export class BodegaService {
  private readonly http = inject(HttpClient);
  private readonly apiUrlEnvios = `${obtenerApiUrl()}/api/bff/envios`;
  private readonly apiUrlNotificaciones = `${obtenerApiUrl()}/api/bff/notificaciones`;

  listar(estado?: string, pagina: number = 0, tamano: number = 10): Observable<PaginaTicketsPicking> {
    let params = new HttpParams()
      .set('pagina', pagina.toString())
      .set('tamano', tamano.toString());

    if (estado && estado !== 'TODOS') {
      params = params.set('estado', estado);
    }

    return this.http.get<PaginaTicketsPicking>(`${this.apiUrlEnvios}/tickets-picking`, { params });
  }

  preparar(id: number): Observable<TicketPicking> {
    return this.http.post<TicketPicking>(`${this.apiUrlEnvios}/tickets-picking/${id}/preparacion`, {});
  }

  regenerar(id: number): Observable<TicketPicking> {
    return this.http.post<TicketPicking>(`${this.apiUrlEnvios}/tickets-picking/${id}/regeneracion`, {});
  }

  descargarPdf(codigoSeguimiento: string): Observable<Blob> {
    return this.http.get(`${this.apiUrlNotificaciones}/tickets-picking/${encodeURIComponent(codigoSeguimiento)}/pdf`, {
      responseType: 'blob'
    });
  }
}
