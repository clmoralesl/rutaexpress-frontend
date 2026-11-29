import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

// Misma regla que NormalizadorRut en ms-rutaexpress-envios (issue #75): formato, rango y modulo 11.
const FORMATO_RUT = /^(\d{1,8}|\d{1,3}(?:\.\d{3}){1,2})-([0-9Kk])$/;
const DIGITOS_MAXIMOS = 8;

export function calcularDvRut(cuerpo: number): string {
  let suma = 0;
  let factor = 2;
  for (let n = cuerpo; n > 0; n = Math.floor(n / 10)) {
    suma += (n % 10) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const resto = 11 - (suma % 11);
  return resto === 11 ? '0' : resto === 10 ? 'K' : String(resto);
}

/** Forma canonica cuerpo-DV, o null si el RUT no es valido. */
export function normalizarRut(valor: string | null | undefined): string | null {
  if (valor === null || valor === undefined) {
    return null;
  }
  const m = FORMATO_RUT.exec(valor.trim());
  if (!m) {
    return null;
  }
  const digitos = m[1].replace(/\./g, '');
  if (digitos.length > DIGITOS_MAXIMOS) {
    return null;
  }
  const cuerpo = Number(digitos);
  if (cuerpo === 0) {
    return null;
  }
  const dv = m[2].toUpperCase();
  return dv === calcularDvRut(cuerpo) ? `${cuerpo}-${dv}` : null;
}

export function rutChilenoValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const v = control.value;
    if (v === null || v === undefined || v === '') {
      return null; // lo reporta Validators.required
    }
    return normalizarRut(String(v)) ? null : { rutInvalido: true };
  };
}
