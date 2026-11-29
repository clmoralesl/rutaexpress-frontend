import {
  HORARIO_NO_INFORMADO, construirUrlRastreo, esCodigoSeguimientoValido,
  resolverNombreServicio, resolverSucursal
} from './guia-preregistro.util';
import { CAPACIDAD_MAXIMA_QR_BYTES } from './qr.util';

describe('guia-preregistro.util', () => {
  const sucursales = [
    { id: 3, nombre: 'Sucursal Providencia', calle: 'Av. Providencia', numero: '1234',
      complemento: 'Local 5', idComuna: 13123, horario: 'Lun-Vie 09:00-18:00' },
    { id: 4, nombre: 'Sucursal Maipu', calle: 'Pajaritos', numero: '200',
      complemento: null, idComuna: 99999, horario: '   ' }
  ];
  const regiones = [{ idRegion: 13, nombre: 'Metropolitana',
    comunas: [{ idComuna: 13123, nombre: 'Providencia' }] }];
  const servicios = [{ id: 7, codigo: 'EXP', nombre: 'Express 24 horas',
    descripcion: null, tarifaBase: 3000, precioPorKg: 500 }];

  it('urlCodificaYUsaOrigen', () => {
    expect(construirUrlRastreo('https://app.example.test', 'RTX-2026-AB12CD'))
      .toBe('https://app.example.test/rastreo/RTX-2026-AB12CD');
  });

  it('urlRechazaCodigoFueraDeFormato', () => {
    expect(construirUrlRastreo('https://a.test', 'RTX/../x')).toBeNull();
    expect(construirUrlRastreo('https://a.test', 'rtx-2026-ab12cd')).toBeNull();
    expect(construirUrlRastreo('https://a.test', '<svg>')).toBeNull();
    expect(construirUrlRastreo('https://a.test', null)).toBeNull();
    expect(esCodigoSeguimientoValido('RTX')).toBeFalse();
  });

  it('urlAceptaExactamenteLaCapacidad', () => {
    const codigo = 'RTX-2026-AB12CD';
    const relleno = CAPACIDAD_MAXIMA_QR_BYTES - ('https://'.length + '/rastreo/'.length + codigo.length);
    const origin = 'https://' + 'a'.repeat(relleno);
    const url = construirUrlRastreo(origin, codigo);
    expect(url).not.toBeNull();
    expect(new TextEncoder().encode(url!).length).toBe(CAPACIDAD_MAXIMA_QR_BYTES);
  });

  it('urlNulaSiExcedeCapacidadQr', () => {
    const codigo = 'RTX-2026-AB12CD';
    const relleno = CAPACIDAD_MAXIMA_QR_BYTES - ('https://'.length + '/rastreo/'.length + codigo.length) + 1;
    expect(construirUrlRastreo('https://' + 'a'.repeat(relleno), codigo)).toBeNull();
  });

  it('sucursalResueltaConComunaYHorario', () => {
    expect(resolverSucursal(3, sucursales, regiones)).toEqual({
      nombre: 'Sucursal Providencia',
      direccion: 'Av. Providencia 1234, Local 5, Providencia',
      horario: 'Lun-Vie 09:00-18:00'
    });
  });

  it('sucursalNoEncontradaUsaTextoNeutro', () => {
    expect(resolverSucursal(999, sucursales, regiones)).toBeNull();
    expect(resolverSucursal(null, sucursales, regiones)).toBeNull();
  });

  it('horarioNuloQuedaNulo', () => {
    const r = resolverSucursal(4, sucursales, regiones)!;
    expect(r.horario).toBeNull();
    expect(r.direccion).toBe('Pajaritos 200');
    expect(HORARIO_NO_INFORMADO).toContain('no informado');
  });

  it('servicioResueltoPorId', () => {
    expect(resolverNombreServicio(7, servicios)).toBe('Express 24 horas');
    expect(resolverNombreServicio(8, servicios)).toBeNull();
    expect(resolverNombreServicio(null, servicios)).toBeNull();
  });
});
