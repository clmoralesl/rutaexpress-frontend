import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Observable } from 'rxjs';
import {
  AuditoriaService,
  EventoAuditoria,
  FiltrosConsultaAuditoria,
  PaginaAuditoria,
  TimelineEnvio
} from './auditoria.service';
import { obtenerApiUrl } from '../config/config-ejecucion';

describe('AuditoriaService', () => {
  let service: AuditoriaService;
  let httpMock: HttpTestingController;
  const baseUrl = `${obtenerApiUrl()}/api/bff/auditoria`;

  const mockEvento: EventoAuditoria = {
    id: 101,
    eventoId: 'test-uuid-001',
    envioId: 4,
    codigoSeguimiento: 'RE-LIVE-001',
    estadoAnterior: 'EN_RUTA',
    estadoNuevo: 'ENTREGADO',
    usuarioEmail: 'courier_santiago@rutaexpress.cl',
    usuarioRol: 'COURIER',
    fechaEvento: '2026-10-18T21:52:18',
    fechaRegistro: '2026-10-20T02:37:31',
    detalles: {
      pesoKg: 3.5,
      firmaReceptor: 'Constanza Morales'
    }
  };

  const mockPagina: PaginaAuditoria = {
    content: [mockEvento],
    totalElements: 1,
    totalPages: 1,
    size: 20,
    number: 0
  };

  const mockTimeline: TimelineEnvio = {
    envioId: 4,
    codigoSeguimiento: 'RE-LIVE-001',
    totalEventos: 1,
    timeline: [mockEvento]
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        AuditoriaService
      ]
    });

    service = TestBed.inject(AuditoriaService);
    httpMock = TestBed.inject(HttpTestingController);

    // Limpieza de sessionStorage para evitar efectos secundarios
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('access_token');
    }
  });

  afterEach(() => {
    httpMock.verify();
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('access_token');
    }
  });

  it('debe crearse correctamente el servicio de auditoria', () => {
    expect(service).toBeTruthy();
  });

  it('debe listar eventos exitosamente desde la API REST', () => {
    service.listarEventos().subscribe(res => {
      expect(res.content.length).toBe(1);
      expect(res.content[0].eventoId).toBe('test-uuid-001');
      expect(res.totalElements).toBe(1);
    });

    const req = httpMock.expectOne(`${baseUrl}/eventos`);
    expect(req.request.method).toBe('GET');
    req.flush(mockPagina);
  });

  it('debe aplicar parametros de consulta en listarEventos', () => {
    const filtros: FiltrosConsultaAuditoria = {
      usuario: 'courier_santiago@rutaexpress.cl',
      fechaDesde: '2026-10-18T00:00:00',
      fechaHasta: '2026-10-19T23:59:59',
      estadoNuevo: 'ENTREGADO',
      page: 1,
      size: 10
    };

    service.listarEventos(filtros).subscribe(res => {
      expect(res.content.length).toBe(1);
    });

    const req = httpMock.expectOne(request => {
      return request.url === `${baseUrl}/eventos` &&
        request.params.get('usuario') === 'courier_santiago@rutaexpress.cl' &&
        request.params.get('fechaDesde') === '2026-10-18T00:00:00' &&
        request.params.get('fechaHasta') === '2026-10-19T23:59:59' &&
        request.params.get('estadoNuevo') === 'ENTREGADO' &&
        request.params.get('page') === '1' &&
        request.params.get('size') === '10';
    });

    expect(req.request.method).toBe('GET');
    req.flush(mockPagina);
  });

  it('no debe inyectar manualmente cabecera Authorization desde sessionStorage (confia en MsalInterceptor)', () => {
    sessionStorage.setItem('access_token', 'test-jwt-token-12345');

    service.listarEventos().subscribe();

    const req = httpMock.expectOne(`${baseUrl}/eventos`);
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush(mockPagina);
  });

  it('completa la hora cuando el filtro trae solo la fecha, incluyendo el dia final', () => {
    service.listarEventos({ fechaDesde: '2026-10-18', fechaHasta: '2026-10-19' }).subscribe();

    const req = httpMock.expectOne(r => r.url === `${baseUrl}/eventos`);
    expect(req.request.params.get('fechaDesde')).toBe('2026-10-18T00:00:00');
    expect(req.request.params.get('fechaHasta')).toBe('2026-10-19T23:59:59.999');
    req.flush(mockPagina);
  });

  it('debe entregar una pagina vacia valida sin sustituirla', () => {
    const paginaVacia: PaginaAuditoria = { content: [], totalElements: 0, totalPages: 0, size: 20, number: 0 };
    let recibido: PaginaAuditoria | undefined;
    service.listarEventos({ estadoNuevo: 'ENTREGADO' }).subscribe(res => (recibido = res));
    httpMock.expectOne(r => r.url === `${baseUrl}/eventos`).flush(paginaVacia);
    expect(recibido).toEqual(paginaVacia);
  });

  it('debe entregar un timeline vacio valido sin sustituirlo', () => {
    const vacio: TimelineEnvio = { envioId: 4, codigoSeguimiento: 'RE-LIVE-001', totalEventos: 0, timeline: [] };
    let recibido: TimelineEnvio | undefined;
    service.obtenerTimelinePorEnvio(4).subscribe(res => (recibido = res));
    httpMock.expectOne(`${baseUrl}/envios/4`).flush(vacio);
    expect(recibido).toEqual(vacio);
  });

  const consultas: { nombre: string; url: string; ejecutar: () => Observable<unknown> }[] = [
    { nombre: 'listarEventos', url: `${baseUrl}/eventos`, ejecutar: () => service.listarEventos() },
    { nombre: 'obtenerTimelinePorEnvio', url: `${baseUrl}/envios/4`, ejecutar: () => service.obtenerTimelinePorEnvio(4) },
    { nombre: 'obtenerTimelinePorEnvioYCodigo', url: `${baseUrl}/envios/4`, ejecutar: () => service.obtenerTimelinePorEnvioYCodigo(4, 'RE-1') },
    { nombre: 'buscarEnvioIdPorCodigo', url: `${baseUrl}/eventos`, ejecutar: () => service.buscarEnvioIdPorCodigo('RE-1') }
  ];

  for (const consulta of consultas) {
    for (const status of [0, 401, 403, 500, 503]) {
      it(`${consulta.nombre} propaga el error ${status} sin emitir datos`, () => {
        const exito = jasmine.createSpy('exito');
        let error: HttpErrorResponse | undefined;
        consulta.ejecutar().subscribe({ next: exito, error: err => (error = err) });

        const req = httpMock.expectOne(r => r.url === consulta.url);
        if (status === 0) req.error(new ProgressEvent('error'));
        else req.flush('fallo', { status, statusText: 'Error' });

        expect(exito).not.toHaveBeenCalled();
        expect(error?.status).toBe(status);
      });
    }
  }

  it('debe obtener timeline por envio desde la API REST', () => {
    service.obtenerTimelinePorEnvio(4).subscribe(res => {
      expect(res.envioId).toBe(4);
      expect(res.codigoSeguimiento).toBe('RE-LIVE-001');
      expect(res.totalEventos).toBe(1);
      expect(res.timeline.length).toBe(1);
    });

    const req = httpMock.expectOne(`${baseUrl}/envios/4`);
    expect(req.request.method).toBe('GET');
    req.flush(mockTimeline);
  });

  it('buscarEnvioIdPorCodigo envia codigoSeguimiento y size=1 a /eventos y devuelve el envioId', () => {
    service.buscarEnvioIdPorCodigo('RTX-2026-000004').subscribe(envioId => {
      expect(envioId).toBe(4);
    });

    const req = httpMock.expectOne(r =>
      r.url === `${baseUrl}/eventos` &&
      r.params.get('codigoSeguimiento') === 'RTX-2026-000004' &&
      r.params.get('size') === '1'
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      content: [{ envioId: 4, codigoSeguimiento: 'RTX-2026-000004' }],
      totalElements: 1,
      totalPages: 1
    });
  });

  it('buscarEnvioIdPorCodigo devuelve null con pagina vacia', () => {
    service.buscarEnvioIdPorCodigo('INEXISTENTE').subscribe(envioId => {
      expect(envioId).toBeNull();
    });

    const req = httpMock.expectOne(r =>
      r.url === `${baseUrl}/eventos` &&
      r.params.get('codigoSeguimiento') === 'INEXISTENTE' &&
      r.params.get('size') === '1'
    );
    expect(req.request.method).toBe('GET');
    req.flush({ content: [], totalElements: 0, totalPages: 0 });
  });

  it('obtenerTimelinePorEnvioYCodigo envia el parametro y propaga el 404', () => {
    let errorCapturado: any = null;
    service.obtenerTimelinePorEnvioYCodigo(4, 'RTX-2026-000004').subscribe({
      next: () => fail('No debio responder exitosamente'),
      error: err => {
        errorCapturado = err;
      }
    });

    const req = httpMock.expectOne(r =>
      r.url === `${baseUrl}/envios/4` &&
      r.params.get('codigoSeguimiento') === 'RTX-2026-000004'
    );
    expect(req.request.method).toBe('GET');
    req.flush('No encontrado', { status: 404, statusText: 'Not Found' });

    expect(errorCapturado).toBeTruthy();
    expect(errorCapturado.status).toBe(404);
  });
});
