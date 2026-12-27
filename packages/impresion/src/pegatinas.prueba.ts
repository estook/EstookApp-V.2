import { describe, expect, it } from 'vitest';
import {
  COMO_DE_SIEMPRE,
  laEtiquetaDePrueba,
  lasPegatinasEnPapel,
  type ComoSeLeHabla,
} from '@estook/dominio';
import { comoSeManda } from './idiomas.ts';
import {
  cabeEnBrother,
  lasPegatinasEnBrother,
  lasPegatinasEnTspl,
  losPuntosDeLaPegatina,
} from './pegatinas.ts';

const ESCRITA = laEtiquetaDePrueba('Bar', new Date('2026-12-27T11:20:00Z'), 'Europe/Madrid');
const como = (c: Partial<ComoSeLeHabla>): ComoSeLeHabla => ({ ...COMO_DE_SIEMPRE, ...c });
/** Una sola fila, con el primer punto de la izquierda en negro. */
const UNA_FILA = { anchoEnBytes: 87, filas: Uint8Array.from([0x80, ...Array<number>(86).fill(0)]) };

describe('Brother QL, según su manual (2.3 y 4)', () => {
  const r62x40 = lasPegatinasEnBrother(UNA_FILA, { anchoMm: 62, altoMm: 40 }, 2);

  it('empieza vaciando lo que hubiera, reinicia y pasa a modo de imagen', () => {
    expect(r62x40.slice(0, 400).every((b) => b === 0)).toBe(true);
    expect([...r62x40.slice(400, 406)]).toEqual([0x1b, 0x40, 0x1b, 0x69, 0x61, 0x01]);
  });

  it('dice el ancho del rollo, y no de qué clase es, que no se sabe', () => {
    expect([...r62x40.slice(406, 419)]).toEqual([
      0x1b, 0x69, 0x7a, 0xc4, 0, 62, 0, 1, 0, 0, 0, 0, 0,
    ]);
  });

  it('cada fila son 90 bytes al revés: lo de la izquierda sale por la última aguja', () => {
    const fila = r62x40.indexOf(0x67, 419);
    expect([...r62x40.slice(fila, fila + 3)]).toEqual([0x67, 0, 90]);
    const datos = r62x40.slice(fila + 3, fila + 93);
    const aguja = 12 + 695;
    expect(datos[aguja >> 3]).toBe(0x80 >> (aguja & 7));
    expect(datos.filter((b) => b !== 0)).toHaveLength(1);
  });

  it('corta cada una, y la última acaba con su orden', () => {
    expect(r62x40.at(-1)).toBe(0x1a);
    expect(r62x40[419 + 4 + 4 + 4 + 5 + 2 + 93]).toBe(0x0c);
  });

  it('las ya cortadas van sin margen y con sus filas; el rollo continuo, con el suyo', () => {
    expect(losPuntosDeLaPegatina('brother_ql', { anchoMm: 62, altoMm: 29 })).toEqual({
      ancho: 696,
      alto: 271,
    });
    expect(losPuntosDeLaPegatina('brother_ql', { anchoMm: 62, altoMm: 40 })).toEqual({
      ancho: 696,
      alto: 402,
    });
    const cortada = lasPegatinasEnBrother(UNA_FILA, { anchoMm: 62, altoMm: 29 }, 1);
    expect([...cortada.slice(431, 436)]).toEqual([0x1b, 0x69, 0x64, 0, 0]);
    expect([...r62x40.slice(431, 436)]).toEqual([0x1b, 0x69, 0x64, 35, 0]);
  });

  it('un ancho del que no hay rollo no se manda', () => {
    expect(cabeEnBrother({ anchoMm: 70, altoMm: 40 })).toBe(false);
    expect(losPuntosDeLaPegatina('brother_ql', { anchoMm: 70, altoMm: 40 })).toBeNull();
  });
});

describe('TSPL, según el manual de TSC', () => {
  it('el tamaño en milímetros, la imagen con el 0 en negro y las copias', () => {
    const b = lasPegatinasEnTspl(
      { anchoEnBytes: 2, filas: Uint8Array.from([0x80, 0x00]) },
      { anchoMm: 50, altoMm: 30 },
      6,
    );
    const texto = String.fromCharCode(...b);
    expect(texto.startsWith('SIZE 50 mm,30 mm\r\nGAP 2 mm,0 mm\r\n')).toBe(true);
    const imagen = texto.indexOf('BITMAP 0,0,2,1,0,') + 'BITMAP 0,0,2,1,0,'.length;
    expect([...b.slice(imagen, imagen + 2)]).toEqual([0x7f, 0xff]);
    expect(texto.endsWith('\r\nPRINT 1,6\r\n')).toBe(true);
  });
});

describe('cada papel, por su impresora', () => {
  const pegatina = { anchoMm: 62, altoMm: 40 };
  const papel = lasPegatinasEnPapel({ escrita: ESCRITA, anchoMm: 50, altoMm: 30, cuantas: 2 });

  it('sale al tamaño que tiene puesto ahora la impresora', () => {
    expect(comoSeManda(papel, como({ idioma: 'tspl', pegatina }), 80)).toMatchObject({
      como: 'pegatina',
      tamano: pegatina,
      cuantas: 2,
      pegatina: { ancho: 496, alto: 320 },
    });
    expect(comoSeManda(papel, como({ idioma: 'controlador', pegatina }), 80)).toMatchObject({
      como: 'pegatina_pagina',
      tamano: pegatina,
    });
  });

  it('una comanda no sale por la de pegatinas, ni una pegatina por la de tickets', () => {
    const comanda = { version: 1 as const, piezas: [{ tipo: 'raya' as const }] };
    expect(comoSeManda(comanda, como({ idioma: 'brother_ql', pegatina }), 80).como).toBe('nada');
    expect(comoSeManda(papel, COMO_DE_SIEMPRE, 80).como).toBe('nada');
  });
});
