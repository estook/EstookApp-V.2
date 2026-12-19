import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { LoQueSabeLaMesa } from '@estook/dominio';
import type { CuentaEnElPlano, EstadoDeLaMesa, MesaDelPlano } from '../datos/tipos.ts';
import { faltanBebidas, MesaEnElPlano } from './MesaEnElPlano.tsx';

/**
 * **La copa es solo un añadido** (0199, punto 3; Richi, 19-dic: «las mesas funcionan muy bien, no
 * quiero cagarla con eso»): se pinta cada mesa con copa y sin ella y, quitando la copa, tienen que
 * ser **idénticas**, letra a letra.
 */

const ESTADOS: readonly EstadoDeLaMesa[] = [
  'sin_pedir',
  'por_mandar',
  'bebidas',
  'cocina',
  'listo',
  'toca_marchar',
  'para_cobrar',
];

/** Lo que una mesa puede llevar encima, además de su estado. */
const LO_QUE_LLEVA: readonly Partial<CuentaEnElPlano>[] = [
  {},
  { campana: true },
  { retraso: true, retrasoPor: { por: 'bebida', minutos: 14 } },
  { retraso: true, campana: true, retrasoPor: { por: 'cocina', minutos: 25 } },
  { cuentaPedida: true, pagadoCentimos: 1000, pendienteCentimos: 3600 },
  { suCamareroSeHaIdo: true, minutos: 200 },
];

const sabe = (bebidaPorServir: boolean) => ({ bebidaPorServir }) as unknown as LoQueSabeLaMesa;

function laMesa(
  estado: EstadoDeLaMesa,
  lleva: Partial<CuentaEnElPlano>,
  faltan: boolean,
  forma: MesaDelPlano['forma'],
): MesaDelPlano {
  return {
    id: 'm1',
    nombre: '4',
    forma,
    x: 10,
    y: 10,
    ancho: 16,
    fondo: 10,
    giro: 0,
    plazas: 4,
    estado,
    cuenta: {
      cuentaId: 'c',
      titulo: 'Mesa 4',
      tipo: 'mesa',
      personas: 2,
      camarero: 'Ana',
      camareroId: 'p1',
      iniciales: 'AN',
      esMia: true,
      minutos: 30,
      totalCentimos: 4600,
      porPases: true,
      notaParaCocina: null,
      conPrisa: false,
      cocinaLlamaEn: null,
      loSiguiente: { que: 'marchar', pase: 2 },
      suCamareroSeHaIdo: false,
      enMarcha: [{ pase: 1, hechos: 2, de: 4 }],
      minutosEnElEstado: 6,
      sabe: sabe(faltan),
      ...lleva,
    },
  } as MesaDelPlano;
}

const pintada = (mesa: MesaDelPlano, enElPlano: boolean) =>
  renderToStaticMarkup(createElement(MesaEnElPlano, { mesa, enElPlano, alTocar: () => undefined }));

/** La copa entera: no lleva ningún otro `span` dentro, solo su dibujo. */
const LA_COPA = /<span aria-hidden="true" data-copa="true"[^>]*><svg.*?<\/svg><\/span>/;

describe('la copa de «faltan bebidas» (0199, punto 3)', () => {
  // React avisa de que los `useLayoutEffect` no corren al pintar fuera del navegador: aquí no hacen falta.
  beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterAll(() => {
    vi.restoreAllMocks();
  });

  it('quitando la copa, la mesa es idéntica: color, estado, texto, minutos y marcas', () => {
    for (const enElPlano of [true, false]) {
      for (const forma of ['cuadrada', 'redonda', 'rectangular'] as MesaDelPlano['forma'][]) {
        for (const estado of ESTADOS) {
          for (const lleva of LO_QUE_LLEVA) {
            const sin = pintada(laMesa(estado, lleva, false, forma), enElPlano);
            const con = pintada(laMesa(estado, lleva, true, forma), enElPlano);
            expect(sin).not.toMatch(LA_COPA);
            expect(con).toMatch(LA_COPA);
            // Lo único más que cambia es lo que oye quien no ve la pantalla.
            expect(con.replace(LA_COPA, '').replace(', bebidas sin servir"', '"')).toBe(sin);
          }
        }
      }
    }
  });

  it('abajo a la derecha, y el dedo la atraviesa: al tocarla se abre la mesa', () => {
    for (const enElPlano of [true, false]) {
      const copa = LA_COPA.exec(pintada(laMesa('cocina', {}, true, 'cuadrada'), enElPlano))?.[0];
      expect(copa).toContain('pointer-events-none');
      expect(copa).toContain(enElPlano ? '-bottom-e2 -right-e2' : '-bottom-e1 -right-e1');
    }
  });

  it('sale con lo que mira el servidor, y se quita al pagar', () => {
    expect(faltanBebidas(laMesa('cocina', {}, true, 'cuadrada').cuenta)).toBe(true);
    expect(faltanBebidas(laMesa('cocina', {}, false, 'cuadrada').cuenta)).toBe(false);
    expect(faltanBebidas(laMesa('listo', { pagada: true }, true, 'cuadrada').cuenta)).toBe(false);
    expect(faltanBebidas(null)).toBe(false);
  });

  it('una API de antes no lo dice, y el taburete sigue con un solo distintivo (0171)', () => {
    const deAntes = { ...laMesa('cocina', {}, true, 'cuadrada') };
    const cuenta: Record<string, unknown> = { ...(deAntes.cuenta as CuentaEnElPlano) };
    delete cuenta['sabe'];
    expect(pintada({ ...deAntes, cuenta: cuenta as unknown as CuentaEnElPlano }, true)).not.toMatch(
      LA_COPA,
    );
    expect(pintada(laMesa('cocina', {}, true, 'taburete'), true)).not.toMatch(LA_COPA);
  });
});
