import { Region } from '../services/envios.service';
import { ServicioPublico, SucursalPublica } from '../services/publico.service';

export const CAPACIDAD_MAXIMA_QR_BYTES = 106;
export const FORMATO_CODIGO_SEGUIMIENTO = /^[A-Z0-9-]{4,50}$/;
export const SUCURSAL_NO_DISPONIBLE = 'Sucursal por confirmar';
export const HORARIO_NO_INFORMADO = 'Horario no informado. Confírmalo con la sucursal antes de ir.';
export const SERVICIO_NO_DISPONIBLE = 'Servicio por confirmar';

export interface SucursalResuelta {
  nombre: string;
  direccion: string;
  horario: string | null;
}

export function esCodigoSeguimientoValido(codigo: string | null | undefined): codigo is string {
  return typeof codigo === 'string' && FORMATO_CODIGO_SEGUIMIENTO.test(codigo);
}

export function construirUrlRastreo(origin: string, codigo: string | null | undefined): string | null {
  if (!esCodigoSeguimientoValido(codigo)) {
    return null;
  }
  const url = `${origin}/rastreo/${encodeURIComponent(codigo)}`;
  return new TextEncoder().encode(url).length <= CAPACIDAD_MAXIMA_QR_BYTES ? url : null;
}

export function resolverSucursal(
  id: number | null | undefined,
  sucursales: SucursalPublica[],
  regiones: Region[]
): SucursalResuelta | null {
  const s = id == null ? undefined : sucursales.find(x => x.id === id);
  if (!s) {
    return null;
  }
  const comuna = regiones.flatMap(r => r.comunas).find(c => c.idComuna === s.idComuna)?.nombre;
  const partes = [`${s.calle} ${s.numero}`.trim(), s.complemento?.trim(), comuna].filter(p => !!p);
  const horario = s.horario?.trim() ? s.horario.trim() : null;
  return { nombre: s.nombre, direccion: partes.join(', '), horario };
}

export function resolverNombreServicio(
  id: number | null | undefined,
  servicios: ServicioPublico[]
): string | null {
  if (id == null) {
    return null;
  }
  return servicios.find(x => x.id === id)?.nombre ?? null;
}
