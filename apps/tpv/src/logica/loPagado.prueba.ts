import { describe, expect, it } from 'vitest';
import type { LaMesa, PlatoDeLaCuenta } from '../datos/tipos.ts';
import { lasUnidadesPagadas, loPagadoDeLaMesa, loQueFaltaDelPlato, seCobra } from './loPagado.ts';
import { lasLineasDelCobro } from '../sinInternet/cobrarSinInternet.ts';

/** La mesa que paga y se queda (0167): lo consumido, lo pagado y lo pendiente, como la API. */
function plato(id: string, nombre: string, precio: number, extra: Partial<PlatoDeLaCuenta> = {}) {
  return {
    id,
    platoId: null,
    menuId: null,
    parteDe: null,
    nombre,
    cantidad: 1,
    precioCentimos: precio,
    destino: 'cocina' as const,
    pase: 1,
    nota: null,
    estado: 'salio' as const,
    salioEn: null,
    motivoDeQuitar: null,
    vuelve: null,
    ...extra,
  } satisfies PlatoDeLaCuenta;
}

const MESA: LaMesa = {
  cuentaId: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
  titulo: 'Mesa 6',
  tipo: 'mesa',
  mesaId: 'm6',
  personas: 4,
  camarero: 'Saioa',
  porPases: true,
  notaParaCocina: null,
  conPrisa: false,
  cocinaLlamaEn: null,
  abierta: true,
  minutos: 40,
  totalCentimos: 4100,
  platos: [
    plato('canas', 'Caña', 250, { cantidad: 4, destino: 'barra' }),
    plato('croquetas', 'Croquetas', 900),
    plato('entrecot', 'Entrecot', 2200),
    // Pedido en otro aparato y sin mandar: no se ha servido, no entra.
    plato('tarta', 'Tarta de queso', 600, { estado: 'sin_mandar' }),
  ],
  pases: [],
  loSiguiente: { que: 'cobrar' },
};

/** El plato de la mesa con ese id: si no está, la prueba falla. */
function elPlato(mesa: LaMesa, id: string): PlatoDeLaCuenta {
  const p = mesa.platos.find((x) => x.id === id);
  if (p === undefined) throw new Error(`No está ${id}`);
  return p;
}

const RONDA = { importe: 0, como: 'sin_empezar' as const };

describe('lo pagado de una mesa (0167)', () => {
  it('en sala se cobra lo mandado: lo sin mandar no entra, y se cuenta aparte', () => {
    const lo = loPagadoDeLaMesa({
      ...MESA,
      cobrado: { importe: 0, lineas: [], partes: null, ronda: RONDA },
    });
    expect(lo.consumido).toBe(1000 + 900 + 2200);
    expect(lo.pendiente).toBe(4100);
    expect(lo.sinMandar).toBe(1);
    expect(lo.pagada).toBe(false);
    expect(lo.conLaApiNueva).toBe(true);
  });

  it('una caña de cuatro y las croquetas: pagadas a medias y enteras', () => {
    const mesa: LaMesa = {
      ...MESA,
      cobrado: {
        importe: 250 + 900,
        lineas: ['croquetas'],
        partes: null,
        unidades: { canas: 1 },
        ronda: { importe: 1150, como: 'platos' },
      },
    };
    const lo = loPagadoDeLaMesa(mesa);
    expect(lo.pagado).toBe(1150);
    expect(lo.pendiente).toBe(4100 - 1150);
    expect(lasUnidadesPagadas(mesa).get('canas')).toBe(1);
    expect(lasUnidadesPagadas(mesa).get('croquetas')).toBe(1);
    expect(loQueFaltaDelPlato(elPlato(mesa, 'canas'), lo.unidades)).toBe(3);
    expect(loQueFaltaDelPlato(elPlato(mesa, 'croquetas'), lo.unidades)).toBe(0);
  });

  it('sin mandar no se cobra en sala; en la barra, sí (la venta rápida manda y cobra)', () => {
    const tarta = elPlato(MESA, 'tarta');
    expect(seCobra('mesa', tarta, new Map())).toBe(false);
    expect(seCobra('barra', tarta, new Map())).toBe(true);
    expect(seCobra('mesa', { ...tarta, estado: 'quitado' }, new Map())).toBe(false);
  });

  it('todo pagado: «pagada», y con algo nuevo mandado vuelve a quedar algo pendiente', () => {
    const pagada: LaMesa = {
      ...MESA,
      platos: MESA.platos.slice(0, 3),
      cobrado: {
        importe: 4100,
        lineas: ['canas', 'croquetas', 'entrecot'],
        partes: null,
        ronda: { importe: 0, como: 'sin_empezar' },
      },
    };
    expect(loPagadoDeLaMesa(pagada).pagada).toBe(true);
    const otraRonda: LaMesa = { ...pagada, platos: [...pagada.platos, plato('cafe', 'Café', 150)] };
    const lo = loPagadoDeLaMesa(otraRonda);
    expect(lo.pagada).toBe(false);
    expect(lo.pendiente).toBe(150);
  });

  it('con una API de antes, la cuenta entera, mandada o no, como siempre', () => {
    const lo = loPagadoDeLaMesa({ ...MESA, cobrado: { importe: 0, lineas: [], partes: null } });
    expect(lo.conLaApiNueva).toBe(false);
    expect(lo.consumido).toBe(4700);
  });
});

describe('el ticket sin internet, con lo pagado a medias (0167)', () => {
  const mesa: LaMesa = {
    ...MESA,
    cobrado: {
      importe: 250,
      lineas: [],
      partes: null,
      unidades: { canas: 1 },
      ronda: { importe: 250, como: 'platos' },
    },
  };

  it('el resto lleva las cañas que faltan y no la tarta sin mandar', () => {
    const lineas = lasLineasDelCobro(mesa, { que: 'toda' }, 4100 - 250);
    expect(lineas.map((l) => `${String(l.cantidad)} ${l.nombre}`)).toEqual([
      '3 Caña',
      '1 Croquetas',
      '1 Entrecot',
    ]);
  });

  it('tras un importe a cuenta, lo que queda es «el resto», sin platos', () => {
    const aCuenta: LaMesa = {
      ...MESA,
      cobrado: {
        importe: 2000,
        lineas: [],
        partes: null,
        ronda: { importe: 2000, como: 'importe' },
      },
    };
    expect(lasLineasDelCobro(aCuenta, { que: 'toda' }, 2100)).toEqual([
      {
        cantidad: 1,
        nombre: 'Servicio de restauración · Mesa 6 · el resto',
        importeCentimos: 2100,
      },
    ]);
  });
});
