import { validarUrlRetorno } from './url-retorno.util';

describe('validarUrlRetorno', () => {
  for (const url of [
    '/envios',
    '/reportes',
    '/auditoria/123',
    '/envios?estado=CREADO'
  ]) {
    it(`acepta ruta interna ${url}`, () => {
      expect(validarUrlRetorno(url)).toBe(url);
    });
  }

  for (const url of [
    null,
    '',
    '/',
    '/login',
    '/login?returnUrl=/envios',
    '/%6Cogin',
    '//externo.example',
    'https://externo.example',
    '/\\externo.example',
    '/%2Fexterno.example'
  ]) {
    it(`rechaza retorno inseguro ${url}`, () => {
      expect(validarUrlRetorno(url)).toBeNull();
    });
  }
});