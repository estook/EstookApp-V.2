import { describe, expect, it } from 'vitest';
import { ALTO_DEL_LIENZO, ANCHO_DEL_LIENZO, elEncaje, estiloEnElPlano } from './elLienzo.ts';

/**
 * **El plano del servicio es una copia literal del editor** (Richi, 7-dic: «tiene que ser una copia
 * literal, ya te lo había dicho tres veces»; 0170). Las coordenadas van de 0 a 1000 en los dos ejes,
 * como en el editor, y el lienzo mide 1000 por 625 en los dos.
 */
describe('el encaje del plano en la pantalla', () => {
  it('en 16 por 10 justo, llena el hueco: el plano del editor tal cual', () => {
    const e = elEncaje(1600, 1000);
    expect(e.escala).toBeCloseTo(1.6);
    expect(e.x).toBeCloseTo(0);
    expect(e.y).toBeCloseTo(0);
  });

  it('más ancho que 16 por 10 (la caja con «Ahora»): cabe de alto y se centra, sin deformarse', () => {
    const e = elEncaje(1680, 870);
    expect(e.escala).toBeCloseTo(870 / ALTO_DEL_LIENZO);
    expect(e.y).toBeCloseTo(0);
    expect(e.x * 2 + ANCHO_DEL_LIENZO * e.escala).toBeCloseTo(1680);
  });

  it('en una tablet de pie: cabe de ancho y se centra', () => {
    const e = elEncaje(700, 1400);
    expect(e.escala).toBeCloseTo(0.7);
    expect(e.x).toBeCloseTo(0);
    expect(e.y * 2 + ALTO_DEL_LIENZO * e.escala).toBeCloseTo(1400);
  });

  it('la misma escala a lo ancho y a lo alto: nada se separa ni se estira', () => {
    for (const [ancho, alto] of [
      [1680, 870],
      [1390, 870],
      [700, 1400],
      [880, 517],
    ] as const) {
      const e = elEncaje(ancho, alto);
      expect(ANCHO_DEL_LIENZO * e.escala).toBeLessThanOrEqual(ancho + 1e-9);
      expect(ALTO_DEL_LIENZO * e.escala).toBeLessThanOrEqual(alto + 1e-9);
      // Llena uno de los dos lados entero.
      expect(
        Math.abs(ANCHO_DEL_LIENZO * e.escala - ancho) < 1e-6 ||
          Math.abs(ALTO_DEL_LIENZO * e.escala - alto) < 1e-6,
      ).toBe(true);
    }
  });

  it('sin medida (aún sin pintar), no se rompe', () => {
    expect(elEncaje(0, 0).escala).toBe(1);
  });
});

describe('cada cosa, en el mismo sitio que en el editor', () => {
  it('la mesa va en el tanto por ciento del plano de 16 por 10', () => {
    const estilo = estiloEnElPlano({ x: 420, y: 480, ancho: 120, fondo: 160, giro: 0 });
    expect(estilo.left).toBe('42%');
    expect(estilo.top).toBe('48%');
    expect(estilo.width).toBe('12%');
    expect(estilo.height).toBe('16%');
  });

  it('lo pegado a la derecha y abajo sale pegado a la derecha y abajo', () => {
    const estilo = estiloEnElPlano({ x: 900, y: 840, ancho: 100, fondo: 160, giro: 0 });
    expect(Number.parseFloat(String(estilo.left)) + Number.parseFloat(String(estilo.width))).toBe(
      100,
    );
    expect(Number.parseFloat(String(estilo.top)) + Number.parseFloat(String(estilo.height))).toBe(
      100,
    );
  });

  it('en el hueco del editor y en el de la sala, las mesas guardan la misma proporción', () => {
    // El editor de Richi (1390 por 870) y la sala con «Ahora» (1680 por 870): la sala medirá lo mismo.
    const editor = elEncaje(1390, 870);
    const sala = elEncaje(1680, 870);
    const anchoDeLaMesa = (e: { escala: number }) => 0.12 * ANCHO_DEL_LIENZO * e.escala;
    expect(anchoDeLaMesa(sala) / anchoDeLaMesa(editor)).toBeCloseTo(
      Math.min(1680 / 1000, 870 / 625) / Math.min(1390 / 1000, 870 / 625),
    );
    expect(anchoDeLaMesa(sala)).toBeCloseTo(anchoDeLaMesa(editor), 0);
  });
});
