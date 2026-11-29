import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SesionService } from '../../core/auth/sesion.service';
import { BodegaService, TicketPicking } from '../../core/services/bodega.service';
import { NotificationService } from '../../shared/feedback/notification.service';
import { SkeletonComponent } from '../../shared/feedback/skeleton.component';
import { EmptyStateComponent } from '../../shared/feedback/empty-state.component';

@Component({
  selector: 'app-bodega',
  standalone: true,
  imports: [CommonModule, FormsModule, SkeletonComponent, EmptyStateComponent],
  templateUrl: './bodega.component.html',
  styleUrl: './bodega.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BodegaComponent implements OnInit {
  private readonly bodegaService = inject(BodegaService);
  readonly sesion = inject(SesionService);
  private readonly notificaciones = inject(NotificationService);

  readonly tickets = signal<TicketPicking[]>([]);
  readonly cargando = signal<boolean>(false);
  readonly filtroEstado = signal<string>('TODOS');
  readonly paginaActual = signal<number>(0);
  readonly tamanoPagina = signal<number>(10);
  readonly totalElementos = signal<number>(0);
  readonly totalPaginas = signal<number>(0);

  readonly pdfCargandoId = signal<number | null>(null);
  readonly accionCargandoId = signal<number | null>(null);
  readonly ticketsConPdfFaltante = signal<Set<number>>(new Set());

  readonly puedePreparar = computed(() => this.sesion.tieneRol('ADMIN', 'DESPACHADOR'));
  readonly puedeRegenerar = computed(() => this.sesion.tieneRol('ADMIN', 'DESPACHADOR', 'OPERADOR'));

  readonly hayPaginaAnterior = computed(() => this.paginaActual() > 0);
  readonly hayPaginaSiguiente = computed(() => this.paginaActual() < this.totalPaginas() - 1);

  ngOnInit(): void {
    this.cargarTickets();
  }

  cargarTickets(): void {
    this.cargando.set(true);
    this.bodegaService.listar(
      this.filtroEstado(),
      this.paginaActual(),
      this.tamanoPagina()
    ).subscribe({
      next: (pagina) => {
        this.tickets.set(pagina.contenido);
        this.totalElementos.set(pagina.totalElementos);
        this.totalPaginas.set(pagina.totalPaginas);
        this.cargando.set(false);
      },
      error: () => {
        this.cargando.set(false);
        this.notificaciones.error('Error al cargar la lista de tickets de picking.');
      }
    });
  }

  cambiarFiltroEstado(nuevoEstado: string): void {
    this.filtroEstado.set(nuevoEstado);
    this.paginaActual.set(0);
    this.cargarTickets();
  }

  irPagina(nuevaPagina: number): void {
    if (nuevaPagina >= 0 && nuevaPagina < this.totalPaginas()) {
      this.paginaActual.set(nuevaPagina);
      this.cargarTickets();
    }
  }

  verPdf(ticket: TicketPicking): void {
    this.pdfCargandoId.set(ticket.id);
    this.bodegaService.descargarPdf(ticket.codigoSeguimiento).subscribe({
      next: (blob) => {
        this.pdfCargandoId.set(null);
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
        setTimeout(() => window.URL.revokeObjectURL(url), 60000);
      },
      error: (err: HttpErrorResponse) => {
        this.pdfCargandoId.set(null);
        if (err.status === 404) {
          this.notificaciones.warning('Ticket PDF no disponible en cache. Puede regenerarlo.');
          this.ticketsConPdfFaltante.update((set) => new Set(set).add(ticket.id));
        } else {
          this.notificaciones.error('Error al descargar el ticket de picking.');
        }
      }
    });
  }

  marcarPreparado(ticket: TicketPicking): void {
    this.accionCargandoId.set(ticket.id);
    this.bodegaService.preparar(ticket.id).subscribe({
      next: (actualizado) => {
        this.accionCargandoId.set(null);
        this.notificaciones.success('Ticket marcado como preparado.');
        this.actualizarTicketEnLista(actualizado);
      },
      error: (err: HttpErrorResponse) => {
        this.accionCargandoId.set(null);
        if (err.status === 409) {
          this.notificaciones.warning('El ticket ya fue preparado o no se encuentra en estado GENERADO.');
          this.cargarTickets();
        } else {
          this.notificaciones.error('Error al marcar el ticket como preparado.');
        }
      }
    });
  }

  regenerarTicket(ticket: TicketPicking): void {
    this.accionCargandoId.set(ticket.id);
    this.bodegaService.regenerar(ticket.id).subscribe({
      next: (actualizado) => {
        this.accionCargandoId.set(null);
        this.notificaciones.success('Solicitud de regeneracion enviada.');
        this.ticketsConPdfFaltante.update((set) => {
          const nuevo = new Set(set);
          nuevo.delete(ticket.id);
          return nuevo;
        });
        this.actualizarTicketEnLista(actualizado);
      },
      error: () => {
        this.accionCargandoId.set(null);
        this.notificaciones.error('Error al solicitar la regeneracion del ticket.');
      }
    });
  }

  private actualizarTicketEnLista(ticketActualizado: TicketPicking): void {
    this.tickets.update((lista) =>
      lista.map((t) => (t.id === ticketActualizado.id ? ticketActualizado : t))
    );
  }
}
