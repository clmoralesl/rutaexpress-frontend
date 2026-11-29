import { CAPACIDAD_MAXIMA_QR_BYTES, generarQrSvg } from './qr.util';

describe('qr.util', () => {
  it('generaSvgParaUrlDeSeguimiento', () => {
    const svg = generarQrSvg('https://rutaexpress.example.test/rastreo/RTX-2026-AB12CD', 160);
    expect(svg).toContain('width="160"');
    expect(svg).toContain('<path d="M');
  });

  it('aceptaExactamenteLaCapacidad', () => {
    expect(() => generarQrSvg('a'.repeat(CAPACIDAD_MAXIMA_QR_BYTES), 100)).not.toThrow();
  });

  it('lanzaSiExcedeCapacidad', () => {
    expect(() => generarQrSvg('a'.repeat(CAPACIDAD_MAXIMA_QR_BYTES + 1), 100)).toThrowError(/excede/);
  });

  it('lanzaSiContenidoVacio', () => {
    expect(() => generarQrSvg('', 100)).toThrowError(/vacio/);
  });

  it('mismoContenidoMismoSvg', () => {
    const u = 'https://a.test/rastreo/RTX-2026-AB12CD';
    expect(generarQrSvg(u, 120)).toBe(generarQrSvg(u, 120));
  });
});
