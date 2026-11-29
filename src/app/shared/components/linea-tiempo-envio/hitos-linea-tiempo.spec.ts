import { EventoAuditoria } from '../../../core/services/auditoria.service';
import {
  hitosDesdeSeguimiento,
  hitosDesdeAuditoria,
  ultimoEstado,
  HitoLineaTiempo
} from './hitos-linea-tiempo';

describe('hitos-linea-tiempo', () => {
  const ev = (p: Partial<EventoAuditoria>): EventoAuditoria => ({
    id: 1,
    eventoId: 'u',
    envioId: 7,
    codigoSeguimiento: 'RX-7',
    estadoAnterior: 'CREADO',
    estadoNuevo: 'ACEPTADO',
    usuarioEmail: 'op@rutaexpress.cl',
    usuarioRol: 'OPERADOR',
    fechaEvento: '2026-11-29T10:00:00',
    fechaRegistro: '2026-11-29T10:00:01',
    detalles: {},
    ...p
  });

  it('seguimientoNoGeneraResponsable', () => {
    const h = hitosDesdeSeguimiento([{ estado: 'CREADO', fecha: '2026-11-29T09:00:00', descripcion: 'Registrado' }]);
    expect(h.length).toBe(1);
    expect(h[0].responsable).toBeNull();
    expect(h[0].descripcion).toBe('Registrado');
  });

  it('mismoEstadoEsActividadDeTicket', () => {
    const [h] = hitosDesdeAuditoria([ev({ estadoAnterior: 'ACEPTADO', estadoNuevo: 'ACEPTADO', detalles: { accion: 'TICKET_PICKING_PREPARADO' } })]);
    expect(h.tipo).toBe('ACTIVIDAD');
    expect(h.titulo).toBe('Ticket de picking preparado');
    const [otro] = hitosDesdeAuditoria([ev({ estadoAnterior: 'ACEPTADO', estadoNuevo: 'ACEPTADO' })]);
    expect(otro.titulo).toBe('Actividad registrada');
    const [transicion] = hitosDesdeAuditoria([ev({})]);
    expect(transicion.tipo).toBe('ESTADO');
    expect(transicion.titulo).toBe('Aceptado');
  });

  it('cancelacionMuestraSoloTextoDelMotivo', () => {
    const [h] = hitosDesdeAuditoria([ev({ estadoAnterior: 'ACEPTADO', estadoNuevo: 'CANCELADO',
      detalles: { motivo: 'DATOS_INCORRECTOS', detalle: 'RUT 11.111.111-1 mal escrito', cupoDevuelto: true } })]);
    expect(h.motivoCancelacion).toBe('Datos del envío incorrectos');
    expect(JSON.stringify(h)).not.toContain('11.111.111-1');
    const [desconocido] = hitosDesdeAuditoria([ev({ estadoNuevo: 'CANCELADO', detalles: { motivo: 'INVENTADO' } })]);
    expect(desconocido.motivoCancelacion).toBeNull();
  });

  it('auditoriaConservaOrdenYCantidad', () => {
    const h = hitosDesdeAuditoria([ev({ id: 3 }), ev({ id: 1 }), ev({ id: 2 })]);
    expect(h.map((x) => x.clave)).toEqual(['3', '1', '2']);
  });

  it('ultimoEstadoObtieneElUltimoHitoDeEstado', () => {
    const hitos: HitoLineaTiempo[] = [
      { clave: '1', tipo: 'ESTADO', estado: 'CREADO', titulo: 'Creado', fecha: null, descripcion: null, responsable: null, motivoCancelacion: null },
      { clave: '2', tipo: 'ACTIVIDAD', estado: 'CREADO', titulo: 'Actividad', fecha: null, descripcion: null, responsable: null, motivoCancelacion: null },
      { clave: '3', tipo: 'ESTADO', estado: 'ACEPTADO', titulo: 'Aceptado', fecha: null, descripcion: null, responsable: null, motivoCancelacion: null },
      { clave: '4', tipo: 'ACTIVIDAD', estado: 'ACEPTADO', titulo: 'Ticket', fecha: null, descripcion: null, responsable: null, motivoCancelacion: null }
    ];
    expect(ultimoEstado(hitos)).toBe('ACEPTADO');
    expect(ultimoEstado([])).toBeNull();
  });
});
