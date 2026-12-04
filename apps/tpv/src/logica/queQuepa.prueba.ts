import { describe, expect, it } from 'vitest';
import { cuantoEncoger, laQueCabe, LO_MENOS_QUE_SE_ENCOGE, type LoDeDentro } from './queQuepa.ts';

/** Filas apiladas, centradas, con 2 px entre ellas. */
function apiladas(...filas: [ancho: number, alto: number][]): LoDeDentro {
  let arriba = 0;
  const conSitio = filas.map(([ancho, alto]) => {
    const f = { arriba, alto, ancho };
    arriba += alto + 2;
    return f;
  });
  return {
    ancho: Math.max(...filas.map(([ancho]) => ancho)),
    alto: arriba - 2,
    filas: conSitio,
  };
}

const NUMERO: [number, number] = [16, 25];
const ESTADO: [number, number] = [62, 15];
const TOTAL: [number, number] = [44, 15];
/** «2 · 20 h 02'», la fila que se salía (la captura de Richi, 4-dic). */
const MINUTOS: [number, number] = [64, 14];

describe('lo de dentro de una mesa cabe en la mesa (Richi, 4-dic)', () => {
  it('la mesa 2 de la captura, redonda de 94: las cuatro filas no caben, y se quitan los minutos', () => {
    const mesa = { ancho: 94, alto: 94 };
    const opciones = [
      apiladas(NUMERO, ESTADO, TOTAL, MINUTOS),
      apiladas(NUMERO, ESTADO, TOTAL),
      apiladas(NUMERO, ESTADO),
    ];
    expect(cuantoEncoger(opciones[0] as LoDeDentro, mesa, true, 0)).toBeLessThan(
      LO_MENOS_QUE_SE_ENCOGE,
    );
    const elegida = laQueCabe(opciones, mesa, true, 0);
    expect(elegida.cual).toBe(1);
  });

  it('la misma, cuadrada, sí cabe entera: las esquinas tienen sitio', () => {
    const elegida = laQueCabe(
      [apiladas(NUMERO, ESTADO, TOTAL, MINUTOS)],
      { ancho: 94, alto: 94 },
      false,
      0,
    );
    expect(elegida).toEqual({ cual: 0, escala: 1 });
  });

  it('cada esquina de cada fila, dentro del círculo', () => {
    const dentro = apiladas(NUMERO, ESTADO, TOTAL);
    const mesa = { ancho: 94, alto: 94 };
    const escala = cuantoEncoger(dentro, mesa, true, 0);
    const radio = 94 / 2 - 6;
    for (const f of dentro.filas) {
      for (const y of [f.arriba - dentro.alto / 2, f.arriba + f.alto - dentro.alto / 2]) {
        expect(Math.hypot((f.ancho / 2) * escala, y * escala)).toBeLessThanOrEqual(radio + 1e-9);
      }
    }
  });

  it('girada de lado, el ancho y el alto se cambian', () => {
    const dentro = apiladas([150, 20]);
    expect(cuantoEncoger(dentro, { ancho: 200, alto: 80 }, false, 0)).toBe(1);
    expect(cuantoEncoger(dentro, { ancho: 200, alto: 80 }, false, 90)).toBeLessThan(1);
  });

  it('si nada cabe sin encoger de más, la de menos filas, encogida lo que haga falta', () => {
    const elegida = laQueCabe(
      [apiladas([200, 20], [200, 20]), apiladas([150, 20])],
      { ancho: 60, alto: 40 },
      false,
      0,
    );
    expect(elegida.cual).toBe(1);
    expect(150 * elegida.escala).toBeLessThanOrEqual(60 - 12);
  });
});
