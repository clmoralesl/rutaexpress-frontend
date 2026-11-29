import { Envio } from '../services/envios.service';

export type EstadoEnvio = 'CREADO' | 'ACEPTADO' | 'EN_BODEGA' | 'EN_RUTA' | 'ENTREGADO' | 'CANCELADO';
export type IdAccionEnvio = 'aceptar' | 'recibir-en-bodega' | 'despachar-a-ruta' | 'confirmar-entrega' | 'cancelar';

export type MotivoCancelacion = 'CLIENTE_DESISTE' | 'DATOS_INCORRECTOS' | 'PAQUETE_NO_ADMITIDO'
  | 'NO_PRESENTADO_EN_SUCURSAL' | 'DIRECCION_INVALIDA' | 'OTRO';

export const MOTIVOS_CANCELACION: readonly { codigo: MotivoCancelacion; texto: string }[] = [
  { codigo: 'CLIENTE_DESISTE', texto: 'El cliente desiste del envío' },
  { codigo: 'DATOS_INCORRECTOS', texto: 'Datos del envío incorrectos' },
  { codigo: 'PAQUETE_NO_ADMITIDO', texto: 'Paquete no admitido (contenido, tamaño o embalaje)' },
  { codigo: 'NO_PRESENTADO_EN_SUCURSAL', texto: 'El paquete no se entregó en la sucursal' },
  { codigo: 'DIRECCION_INVALIDA', texto: 'Dirección de destino inválida o sin cobertura' },
  { codigo: 'OTRO', texto: 'Otro motivo' }
];

export const EFECTO_DEVUELVE_CUPO = 'Devuelve un cupo a la capacidad del servicio.';

export interface EstadoVisible { readonly valor: EstadoEnvio; readonly etiqueta: string; readonly clase: string; }

export interface AccionEnvio {
  readonly id: IdAccionEnvio;
  readonly desde: readonly EstadoEnvio[];
  readonly hacia: EstadoEnvio;
  readonly verbo: string;
  readonly textoConfirmar: string;
  readonly efectos: readonly string[];
  readonly principal: boolean;
  readonly destructiva: boolean;
  /** ACEPTACION abre el formulario de aceptacion (POST /aceptacion); CANCELACION abre cancelacion-modal; PUT usa actualizarEstado. */
  readonly mecanismo: 'ACEPTACION' | 'PUT' | 'CANCELACION';
  readonly frase: (codigo: string) => string;
  readonly mensajeExito: (codigo: string) => string;
}

export const ESTADOS_ENVIO: readonly EstadoVisible[] = [
  { valor: 'CREADO', etiqueta: 'Creado', clase: 'insignia-creado' },
  { valor: 'ACEPTADO', etiqueta: 'Aceptado', clase: 'insignia-aceptado' },
  { valor: 'EN_BODEGA', etiqueta: 'En bodega', clase: 'insignia-en-bodega' },
  { valor: 'EN_RUTA', etiqueta: 'En ruta', clase: 'insignia-en-ruta' },
  { valor: 'ENTREGADO', etiqueta: 'Entregado', clase: 'insignia-entregado' },
  { valor: 'CANCELADO', etiqueta: 'Cancelado', clase: 'insignia-cancelado' }
];

const AVISO_CORREO = 'Envía un correo de aviso al remitente y al destinatario que tengan correo registrado.';

export const ACCIONES_ENVIO: readonly AccionEnvio[] = [
  {
    id: 'aceptar', desde: ['CREADO'], hacia: 'ACEPTADO', verbo: 'Aceptar envío', textoConfirmar: 'Aceptar envío',
    efectos: ['Descuenta un cupo de la capacidad del servicio.', AVISO_CORREO, 'Genera el ticket de picking para la bodega.'],
    principal: true, destructiva: false, mecanismo: 'ACEPTACION',
    frase: (c) => `Aceptar el envío ${c}`, mensajeExito: (c) => `Envío ${c} aceptado.`
  },
  {
    id: 'recibir-en-bodega', desde: ['ACEPTADO'], hacia: 'EN_BODEGA', verbo: 'Recibir en bodega', textoConfirmar: 'Sí, recibir en bodega',
    efectos: ['Solicita la generación de la etiqueta de despacho.'],
    principal: true, destructiva: false, mecanismo: 'PUT',
    frase: (c) => `Recibir en bodega el envío ${c}`, mensajeExito: (c) => `Envío ${c} recibido en bodega.`
  },
  {
    id: 'despachar-a-ruta', desde: ['EN_BODEGA'], hacia: 'EN_RUTA', verbo: 'Despachar a ruta', textoConfirmar: 'Sí, despachar a ruta',
    efectos: [AVISO_CORREO, 'Desde este punto el envío ya no se puede cancelar.'],
    principal: true, destructiva: false, mecanismo: 'PUT',
    frase: (c) => `Despachar a ruta el envío ${c}`, mensajeExito: (c) => `Envío ${c} despachado a ruta.`
  },
  {
    id: 'confirmar-entrega', desde: ['EN_RUTA'], hacia: 'ENTREGADO', verbo: 'Confirmar entrega', textoConfirmar: 'Sí, confirmar entrega',
    efectos: [AVISO_CORREO, 'El envío queda cerrado.'],
    principal: true, destructiva: false, mecanismo: 'PUT',
    frase: (c) => `Confirmar la entrega del envío ${c}`, mensajeExito: (c) => `Entrega del envío ${c} confirmada.`
  },
  {
    id: 'cancelar', desde: ['CREADO', 'ACEPTADO', 'EN_BODEGA'], hacia: 'CANCELADO', verbo: 'Cancelar envío', textoConfirmar: 'Sí, cancelar envío',
    efectos: ['El envío queda cerrado y no se puede reactivar.', 'No se envían avisos por correo.'],
    principal: false, destructiva: true, mecanismo: 'CANCELACION',
    frase: (c) => `Cancelar el envío ${c}`, mensajeExito: (c) => `Envío ${c} cancelado.`
  }
];

type EnvioConAcciones = Pick<Envio, 'estado' | 'preregistro'>;

function admite(accion: AccionEnvio, envio: EnvioConAcciones): boolean {
  if (!(accion.desde as readonly string[]).includes(envio.estado)) return false;
  return accion.mecanismo !== 'ACEPTACION' || !!envio.preregistro?.servicioId;
}

export function efectosCancelacion(estado: string): string[] {
  const base = [...ACCIONES_ENVIO.find((a) => a.id === 'cancelar')!.efectos];
  return estado === 'ACEPTADO' || estado === 'EN_BODEGA' ? [EFECTO_DEVUELVE_CUPO, ...base] : base;
}

export function accionesDisponibles(envio: EnvioConAcciones): AccionEnvio[] {
  return ACCIONES_ENVIO.filter((a) => admite(a, envio));
}

export function accionPrincipal(envio: EnvioConAcciones): AccionEnvio | null {
  return accionesDisponibles(envio).find((a) => a.principal) ?? null;
}

export function accionesSecundarias(envio: EnvioConAcciones): AccionEnvio[] {
  return accionesDisponibles(envio).filter((a) => !a.principal);
}

/** Pares "ORIGEN->DESTINO" ordenados; deben coincidir con validarTransicion del backend. */
export function transicionesPermitidas(): string[] {
  return ACCIONES_ENVIO.flatMap((a) => a.desde.map((d) => `${d}->${a.hacia}`)).sort();
}

export function etiquetaEstado(estado: string): string {
  return ESTADOS_ENVIO.find((e) => e.valor === estado)?.etiqueta ?? estado;
}

export function claseEstado(estado: string): string {
  return ESTADOS_ENVIO.find((e) => e.valor === estado)?.clase ?? 'insignia-desconocido';
}
