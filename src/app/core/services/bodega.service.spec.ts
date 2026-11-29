import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { BodegaService, PaginaTicketsPicking, TicketPicking } from './bodega.service';
import { obtenerApiUrl } from '../config/config-ejecucion';

describe('BodegaService', () => {
  let service: BodegaService;
  let httpMock: HttpTestingController;
  const apiUrlEnvios = `${obtenerApiUrl()}/api/bff/envios`;
  const apiUrlNotificaciones = `${obtenerApiUrl()}/api/bff/notificaciones`;

  const ticketMock: TicketPicking = {
    id: 1,
    envioId: 100,
    codigoSeguimiento: 'RTX-2026-TEST01',
    zonaPicking: 'ZONA-SUR',
    comunaDestino: 'Concepción',
    estado: 'GENERADO',
    fechaCreacion: '2026-11-29T10:00:00',
    fechaGeneracion: '2026-11-29T10:01:00',
    fechaPreparacion: null,
    preparadoPorEmail: null
  };

  const paginaMock: PaginaTicketsPicking = {
    contenido: [ticketMock],
    pagina: 0,
    tamano: 10,
    totalElementos: 1,
    totalPaginas: 1
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [BodegaService]
    });

    service = TestBed.inject(BodegaService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('debe crearse correctamente', () => {
    expect(service).toBeTruthy();
  });

  it('listar() debe enviar parametros de paginacion y estado', () => {
    service.listar('PENDIENTE', 1, 20).subscribe((res) => {
      expect(res.contenido.length).toBe(1);
      expect(res.totalElementos).toBe(1);
    });

    const req = httpMock.expectOne((r) => r.url === `${apiUrlEnvios}/tickets-picking`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('pagina')).toBe('1');
    expect(req.request.params.get('tamano')).toBe('20');
    expect(req.request.params.get('estado')).toBe('PENDIENTE');
    req.flush(paginaMock);
  });

  it('listar() omite estado cuando es TODOS o indefinido', () => {
    service.listar('TODOS', 0, 10).subscribe();

    const req = httpMock.expectOne((r) => r.url === `${apiUrlEnvios}/tickets-picking`);
    expect(req.request.params.has('estado')).toBeFalse();
    req.flush(paginaMock);
  });

  it('preparar() debe realizar POST hacia la ruta de preparacion', () => {
    service.preparar(1).subscribe((ticket) => {
      expect(ticket.estado).toBe('PREPARADO');
    });

    const req = httpMock.expectOne(`${apiUrlEnvios}/tickets-picking/1/preparacion`);
    expect(req.request.method).toBe('POST');
    req.flush({ ...ticketMock, estado: 'PREPARADO' });
  });

  it('regenerar() debe realizar POST hacia la ruta de regeneracion', () => {
    service.regenerar(1).subscribe((ticket) => {
      expect(ticket.estado).toBe('PENDIENTE');
    });

    const req = httpMock.expectOne(`${apiUrlEnvios}/tickets-picking/1/regeneracion`);
    expect(req.request.method).toBe('POST');
    req.flush({ ...ticketMock, estado: 'PENDIENTE' });
  });

  it('descargarPdf() debe codificar el codigo con encodeURIComponent y solicitar el blob del PDF', () => {
    const blobMock = new Blob(['mock-pdf'], { type: 'application/pdf' });
    const codigoConEspeciales = 'RTX 2026/01';

    service.descargarPdf(codigoConEspeciales).subscribe((blob) => {
      expect(blob.size).toBe(blobMock.size);
    });

    const req = httpMock.expectOne(`${apiUrlNotificaciones}/tickets-picking/RTX%202026%2F01/pdf`);
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    req.flush(blobMock);
  });
});
