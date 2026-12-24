import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CuentaEnElPlano, ElPlano, LaMesa } from '../datos/tipos.ts';
import type { LineaNueva } from '../logica/comanda.ts';
import { guardarLaMesa } from '../sinInternet/laCopia.ts';
import { laCola, vaciarLaCola } from '../sinInternet/laCola.ts';
import { guardarSinInternet } from './aLaCola.ts';
import { loQueFaltaPorMandar, loQueVaDeCamino, elPlanoConLosEnvios } from './loQueSeVe.ts';
import { loQueDiceAlEnviar, loQueDiceAlMandar, loQueDiceAlMarchar } from './loQueDice.ts';
import type { Envio } from './losEnvios.ts';

/** **Si se va internet a medias** (0215), y lo que enseña la mesa mientras tanto. */

const CUENTA = '44444444-4444-4444-8444-444444444444';
const linea = (id: string, pase: number): LineaNueva => ({
  id,
  platoId: null,
  menuId: null,
  parteDe: null,
  nombre: 'Croquetas',
  cantidad: 2,
  precioCentimos: 800,
  destino: 'cocina',
  pase,
  nota: null,
});
const envio = (lo: Partial<Envio>): Envio => ({
  id: 'el-envio',
  que: 'mandar',
  cuentaId: CUENTA,
  titulo: 'Mesa 4',
  entrada: { cuenta_id: CUENTA, platos: [{ id: 'a' }] },
  lineas: [linea('a', 1)],
  platos: ['a'],
  pase: null,
  quien: { id: 'sara', nombre: 'Sara' },
  turno: 'su-turno',
  hechoEn: 1_000,
  ...lo,
});
const mesa = (lo: Partial<LaMesa> = {}): LaMesa =>
  ({
    cuentaId: CUENTA,
    titulo: 'Mesa 4',
    tipo: 'mesa',
    personas: 2,
    camarero: 'Sara',
    porPases: true,
    notaParaCocina: null,
    alergias: [],
    abierta: true,
    platos: [],
    pases: [],
    loSiguiente: { que: 'pedir' },
    ...lo,
  }) as unknown as LaMesa;

beforeEach(() => {
  const almacen = new Map<string, string>();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => almacen.get(k) ?? null,
      setItem: (k: string, v: string) => {
        almacen.set(k, v);
      },
      removeItem: (k: string) => {
        almacen.delete(k);
      },
    },
  });
  vaciarLaCola();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a la cola de sin internet', () => {
  it('en su orden, a nombre de quien lo mandó, y con lo que la cocina tiene que ver', async () => {
    guardarLaMesa(CUENTA, mesa());
    await guardarSinInternet(
      [
        envio({ lineas: [linea('a', 1), linea('b', 2)], platos: ['a', 'b'] }),
        envio({
          id: 'la-marcha',
          que: 'marchar',
          pase: 2,
          lineas: [],
          platos: [],
          entrada: { cuenta_id: CUENTA, pase: 2 },
        }),
      ],
      'Tablet de la sala',
    );
    const cola = laCola();
    expect(cola.map((c) => c.nombre)).toEqual(['pedir', 'mandar_a_cocina', 'marchar']);
    expect(cola.every((c) => 'turno' in c.con && c.con.turno === 'su-turno')).toBe(true);
    expect(cola.every((c) => c.hechoEn === 1_000 && c.cuentaId === CUENTA)).toBe(true);
    expect(cola[0]?.que).toBe('Mesa 4 · 4 platos pedidos');
    // Lo que se manda ahora no es la misma orden: con la misma clave, Estook la rechazaría.
    expect(cola[1]?.id).not.toBe('el-envio');
    expect(cola[1]?.paraLaCaja).toMatchObject({ que: 'nueva', esperan: [2] });
    // La marcha sí lo es: si el primer intento llegó, Estook contesta lo mismo.
    expect(cola[2]?.id).toBe('la-marcha');
    expect(cola[2]?.paraLaCaja).toMatchObject({ que: 'marcha', pase: 2, platos: [{ id: 'b' }] });
  });

  it('una cuenta recién abierta que aún no se ha leído, con lo que sabe quien la abrió', async () => {
    await guardarSinInternet([envio({ deMomento: mesa({ titulo: 'Para llevar · Ana' }) })], 'Caja');
    expect(laCola()[1]?.paraLaCaja?.mesa.titulo).toBe('Para llevar · Ana');
  });
});

describe('lo que se ve', () => {
  const cuenta = (lo: Partial<CuentaEnElPlano>): CuentaEnElPlano =>
    ({
      cuentaId: CUENTA,
      loSiguiente: { que: 'marchar', pase: 2 },
      retraso: true,
      ...lo,
    }) as unknown as CuentaEnElPlano;
  const plano = {
    zonas: [
      {
        mesas: [{ cuenta: cuenta({}) }, { cuenta: cuenta({ cuentaId: 'otra' }) }, { cuenta: null }],
      },
    ],
    sinMesa: [],
    tocaMarchar: [
      { cuentaId: CUENTA, pase: 2 },
      { cuentaId: 'otra', pase: 2 },
    ],
  } as unknown as ElPlano;

  it('en el plano, solo esa mesa dice «Enviando», y no se pide marcharla otra vez', () => {
    const visto = elPlanoConLosEnvios(plano, [envio({ que: 'marchar', pase: 2 })]);
    const [suya, otra] = visto.zonas[0]?.mesas ?? [];
    expect(suya?.cuenta).toMatchObject({
      enviando: true,
      retraso: false,
      loSiguiente: { que: 'pedir' },
    });
    expect(otra?.cuenta?.enviando).toBeUndefined();
    expect(visto.tocaMarchar.map((t) => t.cuentaId)).toEqual(['otra']);
    expect(elPlanoConLosEnvios(plano, [])).toBe(plano);
  });

  it('en la mesa, lo enviado no sale dos veces ni vuelve como «Sin mandar» si ya llegó', () => {
    const deCamino = loQueVaDeCamino([envio({})], mesa());
    expect(deCamino.lineas.map((l) => l.id)).toEqual(['a']);
    const leida = mesa({
      platos: [{ id: 'a', estado: 'en_marcha' }] as unknown as LaMesa['platos'],
    });
    expect(loQueVaDeCamino([envio({})], leida).lineas).toEqual([]);
    const nada = loQueVaDeCamino([], leida);
    expect(
      loQueFaltaPorMandar([linea('a', 1), linea('c', 1)], nada, leida).map((l) => l.id),
    ).toEqual(['c']);
  });

  it('«la cocina ya lo tiene», solo cuando es verdad', () => {
    expect(loQueDiceAlEnviar([envio({})])).toBe('Enviando a la cocina…');
    expect(loQueDiceAlEnviar([envio({ que: 'marchar', pase: 2 })])).toBe('Enviando: marchar P2…');
    expect(loQueDiceAlMarchar(2, { como: 'llego', datos: null })).toBe(
      'Marchado P2: la cocina ya lo tiene',
    );
    expect(loQueDiceAlMarchar(2, { como: 'guardado', porLaCaja: false })).toBe(
      'Guardado: P2 se marcha al volver internet',
    );
    expect(
      loQueDiceAlMandar({
        como: 'llego',
        datos: { aCocina: 2, aLaBarra: 1, salen: [1], esperan: [2] },
      }),
    ).toBe('Mandado: a cocina 2 y a la barra 1 · sale P1, P2 espera');
    expect(loQueDiceAlMandar({ como: 'no_llego', porque: 'x' })).toBeNull();
  });
});
