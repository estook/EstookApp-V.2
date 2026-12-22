import { describe, expect, it } from 'vitest';
import {
  escalaDe,
  hayHistoria,
  mesDe,
  separados,
  trazoDe,
  xDe,
  yDe,
  type Medidas,
} from './graficaDelPrecio.ts';

const con = (valores: number[], ancho = 440): Medidas => ({
  ancho,
  alto: 210,
  cuantos: 6,
  escala: escalaDe(valores),
});

describe('la escala de la gráfica', () => {
  it('va en euros redondos y abarca todos los precios', () => {
    for (const valores of [
      [13.2, 15.2, 14.6, 14.1],
      [6.9, 8.2],
      [0.42, 0.44],
      [120, 480],
      [2, 2],
    ]) {
      const { minimo, maximo, marcas } = escalaDe(valores);
      expect(minimo).toBeLessThanOrEqual(Math.min(...valores));
      expect(maximo).toBeGreaterThanOrEqual(Math.max(...valores));
      expect(marcas.length).toBeGreaterThanOrEqual(2);
      expect(marcas.length).toBeLessThanOrEqual(6);
    }
    expect(escalaDe([13.2, 15.2]).marcas).toEqual([13, 14, 15, 16]);
    expect(escalaDe([6.9, 8.2])).toMatchObject({ marcas: [6.5, 7, 7.5, 8, 8.5], decimales: 1 });
  });
});

describe('las líneas', () => {
  it('donde no se compraba no hay raya', () => {
    const m = con([13.2, 15.2]);
    expect(trazoDe([null, null, 13.2, 13.2, null, 15.2], m).match(/M/g)).toHaveLength(2);
    expect(trazoDe([null, null, null, null, null, null], m)).toBe('');
  });
  it('todo cae dentro, también en un móvil', () => {
    const m = con([13.2, 15.2], 290);
    expect(xDe(5, m)).toBeLessThan(290 - 50);
    expect(yDe(13.2, m)).toBeLessThan(210);
    expect(yDe(15.2, m)).toBeGreaterThan(0);
  });
  it('el dedo da el mes que tiene más cerca, y nunca uno que no hay', () => {
    const m = con([13, 15]);
    expect(mesDe(xDe(3, m) + 5, m)).toBe(3);
    expect(mesDe(-50, m)).toBe(0);
    expect(mesDe(900, m)).toBe(5);
  });
  it('dos precios casi iguales no se escriben uno encima del otro', () => {
    const [a = 0, b = 0, c = 0] = separados([100, 102, 40], 184);
    expect(Math.abs(b - a)).toBeGreaterThanOrEqual(16);
    expect(c).toBe(40);
    const abajo = separados([183, 184], 184);
    expect(Math.max(...abajo)).toBeLessThanOrEqual(184);
    expect(Math.abs((abajo[0] ?? 0) - (abajo[1] ?? 0))).toBeGreaterThanOrEqual(16);
  });
  it('con un solo mes no hay historia que dibujar', () => {
    expect(hayHistoria([{ euros: [null, null, null, null, null, 8] }])).toBe(false);
    expect(hayHistoria([{ euros: [null, null, null, null, 7, 8] }])).toBe(true);
  });
});
