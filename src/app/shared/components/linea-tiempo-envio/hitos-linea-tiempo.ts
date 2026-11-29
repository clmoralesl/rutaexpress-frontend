import { EventoAuditoria } from '../../../core/services/auditoria.service';
import { EventoSeguimiento } from '../../../core/services/rastreo.service';
import { MOTIVOS_CANCELACION, etiquetaEstado } from '../../../core/utils/acciones-envio';

export type ModoLineaTiempo = 'publico' | 'trazabilidad';
export type TipoHito = 'ESTADO' | 'ACTIVIDAD';

export interface ResponsableHito {
  readonly email: string;
  readonly rol: string;
}

export interface HitoLineaTiempo {
  readonly clave: string;
  readonly tipo: TipoHito;
  readonly estado: string;
  readonly titulo: string;
  readonly fecha: string | null;
  readonly descripcion: string | null;
  readonly responsable: ResponsableHito | null;
  readonly motivoCancelacion: string | null;
}

export interface ContextoHito {
  $implicit: HitoLineaTiempo;
  indice: number;
  total: number;
  primero: boolean;
  ultimo: boolean;
}

const ACCION_TICKET = 'TICKET_PICKING_PREPARADO';

export function hitosDesdeSeguimiento(
  historial: readonly EventoSeguimiento[] | null | undefined,
  etiquetar: (estado: string) => string = etiquetaEstado
): HitoLineaTiempo[] {
  return (historial ?? []).map((e, i) => ({
    clave: `${i}-${e.estado}`,
    tipo: 'ESTADO',
    estado: e.estado,
    titulo: etiquetar(e.estado),
    fecha: e.fecha ?? null,
    descripcion: e.descripcion ?? null,
    responsable: null,
    motivoCancelacion: null
  }));
}

function textoMotivo(e: EventoAuditoria): string | null {
  if (e.estadoNuevo !== 'CANCELADO') return null;
  const codigo = e.detalles?.['motivo'];
  return MOTIVOS_CANCELACION.find((m) => m.codigo === codigo)?.texto ?? null;
}

export function hitosDesdeAuditoria(eventos: readonly EventoAuditoria[] | null | undefined): HitoLineaTiempo[] {
  return (eventos ?? []).map((e) => {
    const actividad = e.estadoAnterior !== null && e.estadoAnterior === e.estadoNuevo;
    const titulo = !actividad
      ? etiquetaEstado(e.estadoNuevo)
      : e.detalles?.['accion'] === ACCION_TICKET
        ? 'Ticket de picking preparado'
        : 'Actividad registrada';
    return {
      clave: String(e.id),
      tipo: actividad ? 'ACTIVIDAD' : 'ESTADO',
      estado: e.estadoNuevo,
      titulo,
      fecha: e.fechaEvento ?? null,
      descripcion: null,
      responsable: e.usuarioEmail ? { email: e.usuarioEmail, rol: e.usuarioRol } : null,
      motivoCancelacion: textoMotivo(e)
    };
  });
}

/** Ultimo hito de tipo ESTADO; base de la deteccion de desfase (D7). */
export function ultimoEstado(hitos: readonly HitoLineaTiempo[]): string | null {
  for (let i = hitos.length - 1; i >= 0; i--) {
    if (hitos[i].tipo === 'ESTADO') return hitos[i].estado;
  }
  return null;
}
