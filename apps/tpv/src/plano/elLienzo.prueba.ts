import { describe, expect, it } from 'vitest';
import {
  ALTO_DEL_LIENZO,
  ANCHO_DEL_LIENZO,
  TOPE_DEL_REPARTO,
  elEncaje,
  elSitioEnElLienzo,
} from './elLienzo.ts';

/**
 * **El plano del servicio llena su sitio** (Richi, 4-dic): «si pongo la puerta pegada a la derecha,
 * al darle a Listo tiene que salir pegada a la derecha… la sala, la misma proporción a la que la
 * editas a la que lo guardas». Las coordenadas van de 0 a 1000 en los dos ejes, como en el editor.
 */
describe('el encaje del plano en la pantalla', () => {
  it('en 16 por 10 justo, nada se reparte: el plano del editor tal cual', () => {
    const e = elEncaje(1600, 1000);
    expect(e.escala).toBeCloseTo(1.6);
    expect(e.repartoX).toBeCloseTo(1);
    expect(e.repartoY).toBeCloseTo(1);
    expect(e.x).toBeCloseTo(0);
    expect(e.y).toBeCloseTo(0);
  });

  it('en la caja (más ancha que 16 por 10) llena todo el ancho, sin franjas a los lados', () => {
    const e = elEncaje(880, 517);
    expect(e.ancho * e.escala).toBeCloseTo(880);
    expect(e.alto * e.escala).toBeCloseTo(517);
    expect(e.x).toBeCloseTo(0);
    expect(e.y).toBeCloseTo(0);
    expect(e.repartoY).toBeCloseTo(1);
    expect(e.repartoX).toBeGreaterThan(1);
  });

  it('en una tablet de pie, el reparto tiene tope y lo que pasa se centra', () => {
    const e = elEncaje(700, 1400);
    expect(e.repartoY).toBe(TOPE_DEL_REPARTO);
    expect(e.alto).toBeCloseTo(ALTO_DEL_LIENZO * TOPE_DEL_REPARTO);
    expect(e.y).toBeGreaterThan(0);
    expect(e.y * 2 + e.alto * e.escala).toBeCloseTo(1400);
  });

  it('sin medida (aún sin pintar), no se rompe', () => {
    expect(elEncaje(0, 0).escala).toBe(1);
  });
});

describe('dónde va cada cosa en el plano repartido', () => {
  const ancho = { x: 1.1, y: 1 };
  const lienzo = ANCHO_DEL_LIENZO * ancho.x;

  it('la puerta pegada a la derecha en el editor sale pegada a la derecha', () => {
    const puerta = { x: 900, y: 0, ancho: 100, fondo: 32, giro: 0 };
    const sitio = elSitioEnElLienzo(puerta, ancho);
    expect(sitio.izquierda + sitio.ancho).toBeCloseTo(lienzo);
    expect(sitio.arriba).toBeCloseTo(0);
    // Del mismo tamaño: nada se deforma.
    expect(sitio.ancho).toBeCloseTo(100);
  });

  it('girada 90°, cuenta lo que se ve: si toca la pared, se queda pegada', () => {
    // Girada, lo que se ve a lo ancho es su fondo: 100 px, de 900 a 1000. Toca la pared.
    const pegada = { x: 900, y: 300, ancho: 100, fondo: 160, giro: 90 };
    // Esta, girada, se ve de 934 a 966: no toca, y no se pega.
    const suelta = { x: 900, y: 300, ancho: 100, fondo: 32, giro: 90 };
    const bordeQueSeVe = (s: { izquierda: number; ancho: number; alto: number }) =>
      s.izquierda + s.ancho / 2 + s.alto / 2;
    expect(bordeQueSeVe(elSitioEnElLienzo(pegada, ancho))).toBeCloseTo(lienzo);
    expect(bordeQueSeVe(elSitioEnElLienzo(suelta, ancho))).toBeLessThan(lienzo - 1);
  });

  it('lo pegado a la izquierda y arriba no se mueve', () => {
    const sitio = elSitioEnElLienzo({ x: 0, y: 0, ancho: 100, fondo: 160, giro: 0 }, ancho);
    expect(sitio.izquierda).toBeCloseTo(0);
    expect(sitio.arriba).toBeCloseTo(0);
  });

  it('lo alineado por la izquierda en el editor sigue alineado, aunque mida distinto', () => {
    const a = elSitioEnElLienzo({ x: 300, y: 100, ancho: 80, fondo: 128, giro: 0 }, ancho);
    const b = elSitioEnElLienzo({ x: 300, y: 400, ancho: 200, fondo: 128, giro: 0 }, ancho);
    expect(a.izquierda).toBeCloseTo(b.izquierda);
  });

  it('lo que va de pared a pared se estira hasta las dos', () => {
    const pared = elSitioEnElLienzo({ x: 0, y: 500, ancho: 1000, fondo: 16, giro: 0 }, ancho);
    expect(pared.izquierda).toBeCloseTo(0);
    expect(pared.ancho).toBeCloseTo(lienzo);
  });

  it('nada se pisa: dos mesas juntas en el editor siguen sin pisarse', () => {
    const mesas = [
      { x: 0, y: 100, ancho: 300, fondo: 160, giro: 0 },
      { x: 300, y: 100, ancho: 50, fondo: 160, giro: 0 },
      { x: 350, y: 100, ancho: 550, fondo: 160, giro: 0 },
      { x: 900, y: 100, ancho: 100, fondo: 160, giro: 0 },
    ];
    for (const reparto of [ancho, { x: 1.5, y: 1 }]) {
      const sitios = mesas.map((m) => elSitioEnElLienzo(m, reparto));
      for (let i = 1; i < sitios.length; i += 1) {
        const antes = sitios[i - 1];
        const ahora = sitios[i];
        if (antes === undefined || ahora === undefined) throw new Error('falta un sitio');
        expect(ahora.izquierda).toBeGreaterThanOrEqual(antes.izquierda + antes.ancho - 1e-9);
      }
    }
  });

  it('sin nada que repartir, el sitio es el del editor', () => {
    const sitio = elSitioEnElLienzo(
      { x: 420, y: 480, ancho: 120, fondo: 160, giro: 0 },
      { x: 1, y: 1 },
    );
    expect(sitio.izquierda).toBeCloseTo(420);
    expect(sitio.arriba).toBeCloseTo(480 * (ALTO_DEL_LIENZO / 1000));
    expect(sitio.ancho).toBeCloseTo(120);
    expect(sitio.alto).toBeCloseTo(100);
  });

  it('abajo, pegado a la pared de abajo, sale pegado abajo', () => {
    const alto = { x: 1, y: 1.3 };
    const barra = elSitioEnElLienzo({ x: 200, y: 900, ancho: 400, fondo: 100, giro: 0 }, alto);
    expect(barra.arriba + barra.alto).toBeCloseTo(ALTO_DEL_LIENZO * 1.3);
  });
});
