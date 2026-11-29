import { generarCodigoBarrasSvg } from './etiqueta.util';

describe('Utilidades de Etiqueta Logistica (etiqueta.util)', () => {

  describe('generarCodigoBarrasSvg', () => {
    it('debe generar un elemento SVG con dimensiones y rectangulos para un codigo de seguimiento', () => {
      const svg = generarCodigoBarrasSvg('RTX-297477', 300, 60);

      expect(svg).toBeDefined();
      expect(svg).toContain('<svg');
      expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(svg).toContain('width="300"');
      expect(svg).toContain('height="60"');
      expect(svg).toContain('<rect');
      expect(svg).toContain('RTX-297477');
    });

    it('debe manejar texto vacio o nulo con valor por defecto', () => {
      const svg = generarCodigoBarrasSvg('', 250, 50);

      expect(svg).toContain('<svg');
      expect(svg).toContain('RTX-000000');
    });

    it('debe respetar el parametro mostrarTexto en falso', () => {
      const svg = generarCodigoBarrasSvg('RE-2026-001', 200, 50, false);

      expect(svg).toContain('<svg');
      expect(svg).not.toContain('<text');
    });
  });
});
