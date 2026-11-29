import { FormControl } from '@angular/forms';
import { normalizarRut, rutChilenoValidator } from './rut.validator';

describe('rut.validator', () => {
  const validos: Array<[string, string]> = [
    ['12345678-5', '12345678-5'], ['12.345.678-5', '12345678-5'], ['  12345678-5  ', '12345678-5'],
    ['11223344-K', '11223344-K'], ['11223344-k', '11223344-K'], ['16.543.210-k', '16543210-K'],
    ['19876543-0', '19876543-0'], ['6-K', '6-K'], ['1-9', '1-9'], ['01234567-4', '1234567-4'],
    ['01.234.567-4', '1234567-4'], ['99999999-9', '99999999-9']
  ];
  const invalidos = [
    '12345678-9', '76543210-K', '11223344-0', '123456789-2', '001234567-4', '123.456.789-2',
    '0-0', '00000000-0', '123456785', '12345678--5', '1.2345.678-5', '12 345 678-5',
    '1234567A-5', '12345678-X', '-5', '12345678-'
  ];
  const validar = (v: unknown) => rutChilenoValidator()(new FormControl(v));

  validos.forEach(([entrada, esperado]) => {
    it(`acepta ${entrada} y lo normaliza a ${esperado}`, () => {
      expect(validar(entrada)).toBeNull();
      expect(normalizarRut(entrada)).toBe(esperado);
    });
  });

  invalidos.forEach((entrada) => {
    it(`rechaza ${entrada}`, () => {
      expect(validar(entrada)).toEqual({ rutInvalido: true });
      expect(normalizarRut(entrada)).toBeNull();
    });
  });

  it('delega vacio y nulo en Validators.required', () => {
    expect(validar('')).toBeNull();
    expect(validar(null)).toBeNull();
  });
});
