import { describe, expect, it } from 'vitest';
import { elLogoEnPuntos, loQueMideElLogo, sonPuntosDelLogo } from './el-logo-del-ticket.ts';

const lienzo = (ancho: number, alto: number, color: (x: number, y: number) => number[]) =>
  Array.from({ length: ancho * alto }, (_, i) => color(i % ancho, Math.floor(i / ancho))).flat();
const negros = (filas: Uint8Array | null) =>
  [...(filas ?? [])].reduce((s, b) => s + b.toString(2).replaceAll('0', '').length, 0);

describe('lo que mide', () => {
  it('cabe en su cuadro, a lo ancho y a lo alto, y el ancho va de ocho en ocho', () => {
    expect(loQueMideElLogo(600, 300, 80, 'mediano')).toEqual({
      ancho: 240,
      alto: 120,
      delDibujo: 240,
    });
    expect(loQueMideElLogo(300, 600, 80, 'mediano')).toEqual({
      ancho: 120,
      alto: 240,
      delDibujo: 120,
    });
    expect(loQueMideElLogo(101, 100, 58, 'pequeno')).toEqual({
      ancho: 128,
      alto: 126,
      delDibujo: 128,
    });
    expect(loQueMideElLogo(100, 300, 58, 'pequeno')).toEqual({
      ancho: 48,
      alto: 128,
      delDibujo: 42,
    });
  });

  it('el más grande cabe en lo que admite la base, y uno muy fino no se queda en nada', () => {
    const grande = loQueMideElLogo(512, 512, 80, 'grande');
    const filas = 'A'.repeat(Math.ceil(((grande.ancho / 8) * grande.alto) / 3) * 4);
    const sobran = filas.length * 0.75 - (grande.ancho / 8) * grande.alto;
    expect(
      sonPuntosDelLogo({
        anchoEnBytes: grande.ancho / 8,
        alto: grande.alto,
        filas: sobran === 0 ? filas : `${filas.slice(0, -sobran)}${'='.repeat(sobran)}`,
      }),
    ).toBe(true);
    expect(loQueMideElLogo(2000, 1, 80, 'pequeno').alto).toBe(1);
  });
});

describe('en negro', () => {
  it('lo negro es negro, lo blanco no se pinta, y el bit alto es el de la izquierda', () => {
    const filas = elLogoEnPuntos(
      lienzo(8, 1, (x) => (x < 3 ? [0, 0, 0, 255] : [255, 255, 255, 255])),
      8,
      1,
    );
    expect([...(filas ?? [])]).toEqual([0b11100000]);
  });

  it('un gris a la mitad sale con la mitad de los puntos', () => {
    const filas = elLogoEnPuntos(
      lienzo(64, 64, () => [128, 128, 128, 255]),
      64,
      64,
    );
    expect(negros(filas) / (64 * 64)).toBeCloseTo(0.5, 1);
  });

  it('un logo blanco sobre transparente sale en silueta: si no, no se vería nada', () => {
    const filas = elLogoEnPuntos(
      lienzo(16, 2, (x) => (x < 8 ? [255, 255, 255, 255] : [0, 0, 0, 0])),
      16,
      2,
    );
    expect([...(filas ?? [])]).toEqual([255, 0, 255, 0]);
  });

  it('uno blanco del todo, o vacío, es nulo: se dice en vez de imprimir un hueco', () => {
    expect(
      elLogoEnPuntos(
        lienzo(16, 2, () => [255, 255, 255, 255]),
        16,
        2,
      ),
    ).toBeNull();
    expect(
      elLogoEnPuntos(
        lienzo(16, 2, () => [0, 0, 0, 0]),
        16,
        2,
      ),
    ).toBeNull();
  });
});

it('unos puntos de más, de menos o que no son puntos no valen', () => {
  const buenos = { anchoEnBytes: 2, alto: 3, filas: 'AAAAAAAA' };
  expect(sonPuntosDelLogo(buenos)).toBe(true);
  for (const mal of [
    { ...buenos, alto: 2 },
    { ...buenos, alto: 4 },
    { ...buenos, alto: 0 },
    { ...buenos, anchoEnBytes: 73 },
    { ...buenos, anchoEnBytes: 1.5 },
    { ...buenos, filas: 'AAA\u001b@AAA' },
    { ...buenos, filas: null },
    null,
    'AAAA',
  ]) {
    expect(sonPuntosDelLogo(mal)).toBe(false);
  }
});
