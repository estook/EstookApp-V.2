import { describe, expect, it } from 'vitest';
import {
  comoCambia,
  comoSeManda,
  cuantoLlega,
  elDeAntes,
  loQueEntra,
  loQueSuma,
  type LineaAMano,
} from './lineaAMano.ts';

const leche: LineaAMano = {
  productoId: 'leche',
  nombre: 'Leche entera',
  formato: 'Brik de 1 l',
  factor: 1,
  unidadDeUso: 'ud',
  pesoVariable: false,
  iva: 0.04,
  hay: 4,
  cantidad: 12,
  precio: 95,
  antes: 89,
  lote: '',
  caducaEl: '',
  nota: '',
  rechazada: false,
};
const lubina: LineaAMano = {
  ...leche,
  productoId: 'lubina',
  nombre: 'Lubina',
  formato: 'Pieza de 0,5 kg',
  factor: 0.5,
  unidadDeUso: 'kg',
  pesoVariable: true,
  iva: 0.1,
  cantidad: 2.4,
  precio: 1520,
  antes: 700,
};

describe('una línea de una compra a mano', () => {
  it('el IVA se le quita al importe de la línea, y no a cada unidad', () => {
    // 12 × 0,95 = 11,40 € con IVA, que son 10,96 €. Por unidad saldrían 0,91 × 12 = 10,92 €.
    expect(comoSeManda(leche, true, true)).toEqual({
      producto_id: 'leche',
      formatos: 12,
      importe_centimos: 1096,
    });
    expect(comoSeManda(leche, false, true)).toMatchObject({ importe_centimos: 1140 });
  });

  it('a quien no edita precios no se le manda ninguno', () => {
    expect(comoSeManda(leche, true, false)).toEqual({ producto_id: 'leche', formatos: 12 });
  });

  it('lo que va a peso se apunta y se cobra por kilos', () => {
    expect(cuantoLlega(lubina)).toBe('2,4 kg');
    expect(loQueEntra(lubina)).toBe(2.4);
    expect(elDeAntes(lubina, false)).toBe(1400);
    expect(comoSeManda(lubina, false, true)).toMatchObject({
      cantidad: 2.4,
      importe_centimos: 3648,
    });
  });

  it('compara con la última vez en lo mismo en que se escribe', () => {
    expect(comoCambia(leche, false)).toEqual({ sube: true, frase: 'sube un 6,7 %' });
    // 0,89 sin IVA son 0,93 con él: 0,95 sube un 2,1 %, y no un 6,7 %.
    expect(comoCambia(leche, true)).toEqual({ sube: true, frase: 'sube un 2,1 %' });
    expect(comoCambia({ ...leche, precio: 89 }, false)).toBeNull();
    expect(comoCambia({ ...leche, precio: null }, false)).toBeNull();
  });

  it('lo que no se acepta ni entra ni se paga, y lo que va sin precio se cuenta', () => {
    const rechazada = { ...leche, rechazada: true };
    expect(loQueEntra(rechazada)).toBe(0);
    expect(comoSeManda(rechazada, false, true)).toEqual({
      producto_id: 'leche',
      formatos: 12,
      rechazada: true,
    });
    expect(loQueSuma([leche, rechazada, { ...lubina, precio: null }])).toEqual({
      total: 1140,
      sinPrecio: 1,
    });
  });
});
