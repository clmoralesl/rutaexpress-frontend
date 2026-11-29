/**
 * Utilidades matematicas y graficas para generacion vectorial de
 * codigos de barras para rotulado logistico termico (10x15 cm).
 */

// ============================================================================
// GENERADOR DE CODIGO DE BARRAS (CODE 128 B)
// ============================================================================

/**
 * Patrones de barras de Code 128 para caracteres del 0 al 107.
 * Cada digito representa el ancho de una barra o espacio alternados (1 a 4 modulos).
 */
const PATRONES_CODE128: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', // 0-9
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', // 10-19
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', // 20-29
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', // 30-39
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', // 40-49
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', // 50-59
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', // 60-69
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', // 70-79
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', // 80-89
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', // 90-99
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112' // 100-106 (106 es STOP de 7 elementos)
];

const START_CODE_B = 104;
const STOP_CODE = 106;

/**
 * Codifica una cadena de texto en codigo de barras Code 128 B y retorna el SVG correspondiente.
 */
export function generarCodigoBarrasSvg(
  texto: string,
  ancho: number = 320,
  alto: number = 60,
  mostrarTexto: boolean = true
): string {
  const limpio = (texto || 'RTX-000000').toUpperCase().trim();
  const codigos: number[] = [START_CODE_B];

  for (let i = 0; i < limpio.length; i++) {
    const code = limpio.charCodeAt(i) - 32;
    if (code >= 0 && code <= 95) {
      codigos.push(code);
    } else {
      codigos.push(0); // Espacio de respaldo
    }
  }

  // Calculo de Checksum Code 128
  let suma = codigos[0];
  for (let i = 1; i < codigos.length; i++) {
    suma += codigos[i] * i;
  }
  const checksum = suma % 103;
  codigos.push(checksum);
  codigos.push(STOP_CODE);

  // Convertir los patrones en modulos binarios (1 = barra, 0 = espacio)
  let modulos = '0000000000'; // Zona muda inicial (quiet zone)
  for (let c = 0; c < codigos.length; c++) {
    const patron = PATRONES_CODE128[codigos[c]];
    if (!patron) continue;
    let esBarra = true;
    for (let p = 0; p < patron.length; p++) {
      const cantidad = parseInt(patron[p], 10);
      modulos += (esBarra ? '1' : '0').repeat(cantidad);
      esBarra = !esBarra;
    }
  }
  modulos += '0000000000'; // Zona muda final

  const totalModulos = modulos.length;
  const altoBarras = mostrarTexto ? alto - 16 : alto;
  const rectangulos: string[] = [];

  for (let i = 0; i < totalModulos; i++) {
    if (modulos[i] === '1') {
      let runLength = 1;
      while (i + 1 < totalModulos && modulos[i + 1] === '1') {
        runLength++;
        i++;
      }
      rectangulos.push(
        `<rect x="${(i - runLength + 1)}" y="0" width="${runLength}" height="${altoBarras}" fill="#111827" />`
      );
    }
  }

  const textoSvg = mostrarTexto
    ? `<text x="${totalModulos / 2}" y="${alto - 2}" text-anchor="middle" font-family="'Courier New', monospace" font-size="12" font-weight="bold" fill="#111827" letter-spacing="3">${limpio}</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalModulos} ${alto}" width="${ancho}" height="${alto}" style="display:block;margin:0 auto;background:#ffffff;">
    <rect width="${totalModulos}" height="${alto}" fill="#ffffff" />
    ${rectangulos.join('')}
    ${textoSvg}
  </svg>`;
}
