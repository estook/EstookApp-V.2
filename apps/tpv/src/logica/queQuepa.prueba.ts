import { describe, expect, it } from 'vitest';
import {
  cuantoEncoger,
  laMejorManera,
  laQueCabe,
  LO_MENOS_QUE_SE_ENCOGE,
  type LoDeDentro,
} from './queQuepa.ts';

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

describe('la mejor manera de colocarlo (0170, Richi, 7-dic: «ajústate al tamaño y la forma»)', () => {
  /** El número a la izquierda y las filas a su lado, apiladas: la mesa alargada. */
  function enFila(numero: [number, number], ...resto: [number, number][]): LoDeDentro {
    const lado = apiladas(...resto);
    const ancho = numero[0] + 10 + lado.ancho;
    const alto = Math.max(numero[1], lado.alto);
    return {
      ancho,
      alto,
      filas: [
        { arriba: (alto - numero[1]) / 2, alto: numero[1], ancho: numero[0], izquierda: 0 },
        ...lado.filas.map((f) => ({
          ...f,
          arriba: f.arriba + (alto - lado.alto) / 2,
          izquierda: numero[0] + 10,
        })),
      ],
    };
  }

  it('la Mesa 4 de Richi, alargada y baja: con el número al lado caben los minutos', () => {
    // 10 personas, 260 por 64: en columna no caben ni encogiendo lo que se lee.
    const mesa = { ancho: 260, alto: 64 };
    const maneras = [
      { quitadas: 0, dentro: apiladas(NUMERO, ESTADO, MINUTOS, TOTAL) },
      { quitadas: 0, dentro: enFila(NUMERO, ESTADO, MINUTOS, TOTAL) },
      { quitadas: 1, dentro: apiladas(NUMERO, ESTADO, MINUTOS) },
      { quitadas: 2, dentro: apiladas(NUMERO, ESTADO) },
    ];
    expect(cuantoEncoger(apiladas(NUMERO, ESTADO, MINUTOS, TOTAL), mesa, false, 0)).toBeLessThan(
      LO_MENOS_QUE_SE_ENCOGE,
    );
    expect(laMejorManera(maneras, mesa, false, 0)).toEqual({ cual: 1, escala: 1 });
  });

  it('si en columna cabe todo, se queda en columna, como siempre', () => {
    const mesa = { ancho: 120, alto: 120 };
    const maneras = [
      { quitadas: 0, dentro: apiladas(NUMERO, ESTADO, MINUTOS, TOTAL) },
      { quitadas: 0, dentro: enFila(NUMERO, ESTADO, MINUTOS, TOTAL) },
    ];
    expect(laMejorManera(maneras, mesa, false, 0).cual).toBe(0);
  });

  it('antes de quitar una fila, prueba las otras maneras; y si ninguna se lee, quita', () => {
    const mesa = { ancho: 70, alto: 50 };
    const maneras = [
      { quitadas: 0, dentro: apiladas(NUMERO, ESTADO, MINUTOS, TOTAL) },
      { quitadas: 0, dentro: enFila(NUMERO, ESTADO, MINUTOS, TOTAL) },
      { quitadas: 2, dentro: apiladas(NUMERO, ESTADO) },
    ];
    expect(laMejorManera(maneras, mesa, false, 0).cual).toBe(2);
  });

  it('en una redonda, cuenta las esquinas de las filas que no van centradas', () => {
    const dentro = enFila(NUMERO, ESTADO, TOTAL);
    const centrada = { ...dentro, filas: dentro.filas.map(({ izquierda: _, ...f }) => f) };
    // Pegadas a un lado llegan más lejos del centro que centradas: encogen más.
    expect(cuantoEncoger(dentro, { ancho: 90, alto: 90 }, true, 0)).toBeLessThanOrEqual(
      cuantoEncoger(centrada, { ancho: 90, alto: 90 }, true, 0),
    );
  });
});
