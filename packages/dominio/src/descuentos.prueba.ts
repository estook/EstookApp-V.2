import { describe, expect, it } from 'vitest';
import {
  comoSeDiceElDescuento,
  cuantoSeDescuenta,
  loDescontadoEn,
  porQueNoVaElDescuento,
  repartirElDescuento,
} from './descuentos.ts';

/** Los descuentos al cobrar (0173): la misma cuenta en el servidor y sin internet. */

describe('cuánto se descuenta', () => {
  it('el % se redondea al céntimo; los euros, tal cual', () => {
    expect(cuantoSeDescuenta(3550, { tipo: 'porcentaje', valor: 10 })).toBe(355);
    expect(cuantoSeDescuenta(1234, { tipo: 'porcentaje', valor: 5 })).toBe(62);
    expect(cuantoSeDescuenta(1234, { tipo: 'importe', centimos: 500 })).toBe(500);
  });

  it('cómo se dice', () => {
    expect(comoSeDiceElDescuento({ tipo: 'porcentaje', valor: 20 })).toBe('20 %');
    expect(comoSeDiceElDescuento({ tipo: 'importe', centimos: 500 })).toBe('5,00 €');
  });
});

describe('cuándo no va', () => {
  it('del 1 al 99 %, y siempre se paga algo', () => {
    expect(porQueNoVaElDescuento(1000, { tipo: 'porcentaje', valor: 0 })).toBe('porcentaje_fuera');
    expect(porQueNoVaElDescuento(1000, { tipo: 'porcentaje', valor: 100 })).toBe(
      'porcentaje_fuera',
    );
    expect(porQueNoVaElDescuento(1000, { tipo: 'porcentaje', valor: 99 })).toBeNull();
    expect(porQueNoVaElDescuento(1000, { tipo: 'importe', centimos: 1000 })).toBe('importe_fuera');
    expect(porQueNoVaElDescuento(1000, { tipo: 'importe', centimos: 999 })).toBeNull();
    // Un 5 % de 9 céntimos no quita nada.
    expect(porQueNoVaElDescuento(9, { tipo: 'porcentaje', valor: 5 })).toBe(
      'sin_nada_que_descontar',
    );
  });
});

describe('el reparto entre las líneas', () => {
  const lineas = [
    { nombre: 'Entrecot', importe: 2200 },
    { nombre: 'Caña', importe: 250 },
    { nombre: 'Postre del menú', importe: 0 },
    { nombre: 'Agua', importe: 150 },
  ];

  it('cuadra al céntimo y cada línea guarda su precio de carta', () => {
    const r = repartirElDescuento(lineas, 260);
    expect(loDescontadoEn(r)).toBe(260);
    expect(r.reduce((s, l) => s + l.importe, 0)).toBe(2600 - 260);
    expect(r[0]).toMatchObject({ importe: 1980, sinDescuento: 2200 });
    // Lo de dentro de un menú, a 0 €, no se toca.
    expect(r[2]).toEqual({ nombre: 'Postre del menú', importe: 0 });
  });

  it('el céntimo que sobra va al mayor resto, y nadie queda en negativo', () => {
    const r = repartirElDescuento([{ importe: 100 }, { importe: 100 }, { importe: 100 }], 100);
    // 33,33 cada una: el céntimo de más, a la primera (a igual resto).
    expect(r.map((l) => l.importe)).toEqual([66, 67, 67]);
    expect(loDescontadoEn(r)).toBe(100);
    expect(r.every((l) => l.importe >= 0)).toBe(true);
  });

  it('sin descuento, las líneas como estaban', () => {
    expect(repartirElDescuento(lineas, 0)).toEqual(lineas);
  });
});
