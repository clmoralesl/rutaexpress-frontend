import {
  ACCIONES_ENVIO, accionesDisponibles, accionesSecundarias, accionPrincipal,
  claseEstado, etiquetaEstado, transicionesPermitidas,
  efectosCancelacion, EFECTO_DEVUELVE_CUPO, MOTIVOS_CANCELACION
} from './acciones-envio';

const TECNICO = /\b(CREADO|ACEPTADO|EN_BODEGA|EN_RUTA|ENTREGADO|CANCELADO)\b/;
const conServicio = (estado: string) => ({ estado, preregistro: { servicioId: 1 } as never });
const sinServicio = (estado: string) => ({ estado, preregistro: null });

describe('acciones-envio', () => {
  it('transicionesCoincidenConValidarTransicionDelBackend', () => {
    // Copia literal de EnvioService.validarTransicion (ms-rutaexpress-envios)
    expect(transicionesPermitidas()).toEqual([
      'ACEPTADO->CANCELADO', 'ACEPTADO->EN_BODEGA', 'CREADO->ACEPTADO', 'CREADO->CANCELADO',
      'EN_BODEGA->CANCELADO', 'EN_BODEGA->EN_RUTA', 'EN_RUTA->ENTREGADO'
    ]);
  });

  it('ningunTextoVisibleUsaNombreTecnicoDeEstado', () => {
    for (const a of ACCIONES_ENVIO) {
      const textos = [a.verbo, a.textoConfirmar, a.frase('RTX-1'), a.mensajeExito('RTX-1'), ...a.efectos];
      for (const t of textos) expect(t).withContext(`${a.id}: ${t}`).not.toMatch(TECNICO);
    }
  });

  it('principalPorEstado', () => {
    expect(accionPrincipal(conServicio('CREADO'))?.id).toBe('aceptar');
    expect(accionPrincipal(conServicio('ACEPTADO'))?.id).toBe('recibir-en-bodega');
    expect(accionPrincipal(conServicio('EN_BODEGA'))?.id).toBe('despachar-a-ruta');
    expect(accionPrincipal(conServicio('EN_RUTA'))?.id).toBe('confirmar-entrega');
  });

  it('cadaEstadoTieneComoMaximoUnaAccionPrincipal', () => {
    for (const e of ['CREADO', 'ACEPTADO', 'EN_BODEGA', 'EN_RUTA', 'ENTREGADO', 'CANCELADO']) {
      expect(accionesDisponibles(conServicio(e)).filter((a) => a.principal).length).withContext(e).toBeLessThanOrEqual(1);
    }
  });

  it('aceptarUsaFormularioYNoPut', () => {
    expect(ACCIONES_ENVIO.find((a) => a.id === 'aceptar')?.mecanismo).toBe('ACEPTACION');
  });

  it('creadoSinServicioNoTienePrincipalPeroSePuedeCancelar', () => {
    expect(accionPrincipal(sinServicio('CREADO'))).toBeNull();
    expect(accionesSecundarias(sinServicio('CREADO')).map((a) => a.id)).toEqual(['cancelar']);
  });

  it('enRutaNoSePuedeCancelar', () => {
    expect(accionesSecundarias(conServicio('EN_RUTA'))).toEqual([]);
  });

  it('estadosFinalesSinAcciones', () => {
    expect(accionesDisponibles(conServicio('ENTREGADO'))).toEqual([]);
    expect(accionesDisponibles(conServicio('CANCELADO'))).toEqual([]);
  });

  it('estadoDesconocidoNoTieneAcciones', () => {
    expect(accionesDisponibles(conServicio('PERDIDO'))).toEqual([]);
  });

  it('soloCancelarEsDestructivaYSecundaria', () => {
    expect(ACCIONES_ENVIO.filter((a) => a.destructiva).map((a) => a.id)).toEqual(['cancelar']);
    expect(ACCIONES_ENVIO.filter((a) => !a.principal).map((a) => a.id)).toEqual(['cancelar']);
  });

  it('cancelarPrometeCupoSoloSiFueAceptado', () => {
    expect(efectosCancelacion('CREADO').join(' ')).not.toMatch(/cupo|capacidad/i);
    expect(efectosCancelacion('ACEPTADO')).toContain(EFECTO_DEVUELVE_CUPO);
    expect(efectosCancelacion('EN_BODEGA')).toContain(EFECTO_DEVUELVE_CUPO);
  });
  it('motivosCoincidenConElBackend', () => {
    expect(MOTIVOS_CANCELACION.map((m) => m.codigo)).toEqual(['CLIENTE_DESISTE', 'DATOS_INCORRECTOS',
      'PAQUETE_NO_ADMITIDO', 'NO_PRESENTADO_EN_SUCURSAL', 'DIRECCION_INVALIDA', 'OTRO']);
  });
  it('cancelarUsaMecanismoDeCancelacion', () => {
    expect(ACCIONES_ENVIO.find((a) => a.id === 'cancelar')!.mecanismo).toBe('CANCELACION');
  });

  it('etiquetaYClaseDeEstado', () => {
    expect(etiquetaEstado('EN_BODEGA')).toBe('En bodega');
    expect(claseEstado('EN_BODEGA')).toBe('insignia-en-bodega');
    expect(etiquetaEstado('PERDIDO')).toBe('PERDIDO');
    expect(claseEstado('PERDIDO')).toBe('insignia-desconocido');
  });
});
