import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { signal, WritableSignal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { BodegaComponent } from './bodega.component';
import { BodegaService, PaginaTicketsPicking, TicketPicking } from '../../core/services/bodega.service';
import { SesionService } from '../../core/auth/sesion.service';
import { NotificationService } from '../../shared/feedback/notification.service';

describe('BodegaComponent', () => {
  let component: BodegaComponent;
  let fixture: ComponentFixture<BodegaComponent>;
  let mockBodegaService: jasmine.SpyObj<BodegaService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;
  let mockRoles: WritableSignal<string[]>;
  let mockSesionService: any;

  const ticketsMock: TicketPicking[] = [
    {
      id: 1,
      envioId: 101,
      codigoSeguimiento: 'RTX-2026-0001',
      zonaPicking: 'ZONA-SUR',
      comunaDestino: 'Concepcion',
      estado: 'GENERADO',
      fechaCreacion: '2026-11-29T10:00:00',
      fechaGeneracion: '2026-11-29T10:05:00',
      fechaPreparacion: null,
      preparadoPorEmail: null
    },
    {
      id: 2,
      envioId: 102,
      codigoSeguimiento: 'RTX-2026-0002',
      zonaPicking: 'ZONA-NORTE',
      comunaDestino: 'Antofagasta',
      estado: 'PENDIENTE',
      fechaCreacion: '2026-11-29T10:10:00',
      fechaGeneracion: null,
      fechaPreparacion: null,
      preparadoPorEmail: null
    },
    {
      id: 3,
      envioId: 103,
      codigoSeguimiento: 'RTX-2026-0003',
      zonaPicking: 'ZONA-CENTRO',
      comunaDestino: 'Valparaiso',
      estado: 'PREPARADO',
      fechaCreacion: '2026-11-29T09:00:00',
      fechaGeneracion: '2026-11-29T09:05:00',
      fechaPreparacion: '2026-11-29T09:30:00',
      preparadoPorEmail: 'despachador@rutaexpress.cl'
    }
  ];

  const paginaMock: PaginaTicketsPicking = {
    contenido: ticketsMock,
    pagina: 0,
    tamano: 10,
    totalElementos: 3,
    totalPaginas: 1
  };

  beforeEach(async () => {
    mockBodegaService = jasmine.createSpyObj('BodegaService', [
      'listar',
      'preparar',
      'regenerar',
      'descargarPdf'
    ]);
    mockNotificationService = jasmine.createSpyObj('NotificationService', [
      'success',
      'warning',
      'error',
      'info'
    ]);

    mockRoles = signal(['ADMIN']);
    mockSesionService = {
      roles: mockRoles,
      tieneRol: (...rolesPermitidos: string[]) => {
        const roles = mockRoles();
        return rolesPermitidos.some((r) => roles.includes(r));
      }
    };

    mockBodegaService.listar.and.returnValue(of(paginaMock));

    await TestBed.configureTestingModule({
      imports: [BodegaComponent],
      providers: [
        { provide: BodegaService, useValue: mockBodegaService },
        { provide: SesionService, useValue: mockSesionService },
        { provide: NotificationService, useValue: mockNotificationService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(BodegaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('debe crearse y cargar los tickets iniciales', () => {
    expect(component).toBeTruthy();
    expect(mockBodegaService.listar).toHaveBeenCalledWith('TODOS', 0, 10);
    expect(component.tickets().length).toBe(3);
    expect(component.totalElementos()).toBe(3);
  });

  it('cambiarFiltroEstado() reinicia la pagina y solicita tickets filtrados', () => {
    component.paginaActual.set(2);
    component.cambiarFiltroEstado('PENDIENTE');

    expect(component.filtroEstado()).toBe('PENDIENTE');
    expect(component.paginaActual()).toBe(0);
    expect(mockBodegaService.listar).toHaveBeenCalledWith('PENDIENTE', 0, 10);
  });

  it('irPagina() navega si la pagina esta dentro del rango valido', () => {
    const dosPaginas: PaginaTicketsPicking = {
      ...paginaMock,
      totalPaginas: 2,
      totalElementos: 15
    };
    mockBodegaService.listar.and.returnValue(of(dosPaginas));
    component.cargarTickets();
    fixture.detectChanges();

    component.irPagina(1);
    expect(component.paginaActual()).toBe(1);
    expect(mockBodegaService.listar).toHaveBeenCalledWith('TODOS', 1, 10);
  });

  it('verPdf() exitoso abre el blob en una nueva pestana', () => {
    const blobMock = new Blob(['pdf-data'], { type: 'application/pdf' });
    mockBodegaService.descargarPdf.and.returnValue(of(blobMock));
    spyOn(window.URL, 'createObjectURL').and.returnValue('blob:url-mock');
    spyOn(window, 'open');

    component.verPdf(ticketsMock[0]);

    expect(mockBodegaService.descargarPdf).toHaveBeenCalledWith('RTX-2026-0001');
    expect(window.URL.createObjectURL).toHaveBeenCalledWith(blobMock);
    expect(window.open).toHaveBeenCalledWith('blob:url-mock', '_blank');
    expect(component.pdfCargandoId()).toBeNull();
  });

  it('verPdf() con error 404 muestra aviso y habilita boton regenerar', () => {
    const error404 = new HttpErrorResponse({ status: 404, statusText: 'Not Found' });
    mockBodegaService.descargarPdf.and.returnValue(throwError(() => error404));

    component.verPdf(ticketsMock[0]);

    expect(mockNotificationService.warning).toHaveBeenCalled();
    expect(component.ticketsConPdfFaltante().has(ticketsMock[0].id)).toBeTrue();
    expect(component.pdfCargandoId()).toBeNull();
  });

  it('marcarPreparado() exitoso actualiza el estado del ticket y notifica', () => {
    const ticketPreparado: TicketPicking = {
      ...ticketsMock[0],
      estado: 'PREPARADO',
      fechaPreparacion: '2026-11-29T10:15:00',
      preparadoPorEmail: 'admin@rutaexpress.cl'
    };
    mockBodegaService.preparar.and.returnValue(of(ticketPreparado));

    component.marcarPreparado(ticketsMock[0]);

    expect(mockBodegaService.preparar).toHaveBeenCalledWith(1);
    expect(mockNotificationService.success).toHaveBeenCalledWith('Ticket marcado como preparado.');
    expect(component.tickets().find((t) => t.id === 1)?.estado).toBe('PREPARADO');
    expect(component.accionCargandoId()).toBeNull();
  });

  it('marcarPreparado() con conflicto 409 avisa y recarga la lista', () => {
    const error409 = new HttpErrorResponse({ status: 409, statusText: 'Conflict' });
    mockBodegaService.preparar.and.returnValue(throwError(() => error409));
    spyOn(component, 'cargarTickets');

    component.marcarPreparado(ticketsMock[0]);

    expect(mockNotificationService.warning).toHaveBeenCalled();
    expect(component.cargarTickets).toHaveBeenCalled();
    expect(component.accionCargandoId()).toBeNull();
  });

  it('regenerarTicket() exitoso actualiza el ticket y remueve de faltantes', () => {
    component.ticketsConPdfFaltante.update((s) => new Set(s).add(1));
    const ticketPendiente: TicketPicking = {
      ...ticketsMock[0],
      estado: 'PENDIENTE',
      fechaGeneracion: null
    };
    mockBodegaService.regenerar.and.returnValue(of(ticketPendiente));

    component.regenerarTicket(ticketsMock[0]);

    expect(mockBodegaService.regenerar).toHaveBeenCalledWith(1);
    expect(mockNotificationService.success).toHaveBeenCalledWith('Solicitud de regeneracion enviada.');
    expect(component.ticketsConPdfFaltante().has(1)).toBeFalse();
    expect(component.tickets().find((t) => t.id === 1)?.estado).toBe('PENDIENTE');
    expect(component.accionCargandoId()).toBeNull();
  });

  it('OPERADOR no puede marcar preparado pero si ver PDF y regenerar', () => {
    mockRoles.set(['OPERADOR']);
    fixture.detectChanges();

    expect(component.puedePreparar()).toBeFalse();
    expect(component.puedeRegenerar()).toBeTrue();

    const botones = fixture.debugElement.queryAll(By.css('.boton-preparar'));
    expect(botones.length).toBe(0);
  });

  it('muestra estado vacio cuando no hay tickets', () => {
    mockBodegaService.listar.and.returnValue(
      of({ contenido: [], pagina: 0, tamano: 10, totalElementos: 0, totalPaginas: 0 })
    );
    component.cargarTickets();
    fixture.detectChanges();

    const emptyState = fixture.debugElement.query(By.css('app-empty-state'));
    expect(emptyState).toBeTruthy();
  });
});
