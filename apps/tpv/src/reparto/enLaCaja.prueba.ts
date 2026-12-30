import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';
import type {
  LoDeLlevar,
  LoQueLlevaUnaPersona,
  PedidoEnReparto,
  PedidoParaLlevar,
} from '../datos/tipos.ts';
import { comoVaElReparto, lasFasesDe, laHoraDelResguardo, vaTarde } from '../llevar/lasFases.ts';
import { leerLoNuevo, loNuevo, olvidarLoNuevo, yaSeMira } from '../llevar/loNuevo.ts';
import { loQueDiceDe } from './LaGente.tsx';

const AHORA = Date.parse('2026-12-30T20:30:00Z');
const en = (minutos: number) => new Date(AHORA + minutos * 60_000).toISOString();

const pedido = (reparto: PedidoEnReparto | null): PedidoParaLlevar => ({
  cuentaId: 'uno',
  nombre: 'Ane',
  como: 'domicilio',
  telefono: null,
  direccion: 'Calle Mayor, 10',
  piso: null,
  nota: null,
  formaPrevista: 'efectivo',
  pagaCon: null,
  abiertoEn: en(-30),
  mandadoEn: en(-30),
  paraLas: null,
  saleALas: en(-5),
  llegaALas: en(10),
  numero: 14,
  listo: true,
  listoEn: en(-5),
  platos: [],
  unidades: 1,
  totalCentimos: 2100,
  pendienteCentimos: 2100,
  pagada: false,
  reparto,
});
const EN_LA_CALLE = {
  personaId: 'iker',
  nombre: 'Iker',
  salioEn: en(-3),
  importeCentimos: 2100,
  entregadoEn: null,
  forma: null,
  porTraer: false,
  noEntregado: null,
};
const HA_VUELTO = { ...EN_LA_CALLE, noEntregado: { en: en(0), motivo: 'no_contesta' as const } };
const tablero = (p: PedidoParaLlevar): LoDeLlevar => ({
  minutosDePreparacion: 15,
  minutosDelAmbar: 5,
  enMarcha: [],
  listos: [p],
  salieron: [],
  salieronHoy: 0,
  leidoEn: en(0),
});

describe('por dónde va lo que lleva alguien del local (0255)', () => {
  beforeEach(olvidarLoNuevo);

  it('esperando, por la calle, o de vuelta', () => {
    expect(comoVaElReparto(pedido(null))).toBe('en_el_local');
    expect(comoVaElReparto(pedido(EN_LA_CALLE))).toBe('en_la_calle');
    expect(comoVaElReparto(pedido(HA_VUELTO))).toBe('ha_vuelto');
    // Una API de antes no lo dice: como si nadie lo llevara.
    const deAntes = { ...pedido(null) };
    delete deAntes.reparto;
    expect(comoVaElReparto(deAntes)).toBe('en_el_local');
  });

  it('por la calle no está en «Para repartir»; de vuelta, sí, y en rojo', () => {
    expect(lasFasesDe(tablero(pedido(EN_LA_CALLE)), AHORA).get('uno')).toBe('calle');
    expect(lasFasesDe(tablero(pedido(HA_VUELTO)), AHORA).get('uno')).toBe('repartir');
    expect(vaTarde(pedido(HA_VUELTO), 'repartir', AHORA)).toBe(true);
    expect(laHoraDelResguardo(pedido(HA_VUELTO), 'repartir', AHORA, 5)).toBeNull();
  });

  it('salir a la calle no avisa; volver sin entregar, sí', () => {
    leerLoNuevo('local', tablero(pedido(null)), AHORA);
    leerLoNuevo('local', tablero(pedido(EN_LA_CALLE)), AHORA);
    expect(loNuevo()?.sinVer.size).toBe(0);
    leerLoNuevo('local', tablero(pedido(HA_VUELTO)), AHORA);
    expect([...(loNuevo()?.sinVer ?? [])].sort()).toEqual(['arriba', 'repartir']);
    yaSeMira('repartir');
    // Volver a enviarlo lo deja en su sitio: no es nada nuevo.
    leerLoNuevo('local', tablero(pedido(null)), AHORA);
    expect(loNuevo()?.sinVer.has('repartir')).toBe(false);
  });
});

describe('lo que dice la caja de cada uno', () => {
  const g = (cambios: Partial<LoQueLlevaUnaPersona>): LoQueLlevaUnaPersona => ({
    salidaId: 's',
    personaId: 'iker',
    nombre: 'Iker',
    enLaCalle: 0,
    cambio: 0,
    porDar: 0,
    cobrado: [],
    tieneQueEntregar: 0,
    ...cambios,
  });
  const COBRADO = [{ cuentaId: 'uno', numero: 14, nombre: 'Ane', importeCentimos: 2100 }];

  it('primero darle el cambio, luego dónde está, y al volver lo que trae', () => {
    expect(loQueDiceDe(g({ porDar: 2000, cambio: 2000, enLaCalle: 2 }))).toMatchObject({
      texto: 'Dale 20,00 €',
      apremia: true,
    });
    expect(
      loQueDiceDe(g({ enLaCalle: 2, cobrado: COBRADO, tieneQueEntregar: 4100 })),
    ).toMatchObject({ texto: '2 en la calle', apremia: false });
    expect(loQueDiceDe(g({ cobrado: COBRADO, tieneQueEntregar: 4100 }))).toMatchObject({
      texto: 'Trae 41,00 €',
      apremia: true,
    });
    // Solo con su cambio encima no apremia: puede salir otra vez.
    expect(loQueDiceDe(g({ cambio: 2000, tieneQueEntregar: 2000 }))).toMatchObject({
      texto: 'Lleva 20,00 €',
      apremia: false,
    });
  });
});

/**
 * Los importes de la API ya van en céntimos, y «euros()» solo admite céntimos enteros: dividir entre cien
 * rompía la pantalla del pedido cancelado en cuanto un plato tenía coste (30-dic).
 */
it('ninguna pantalla divide entre cien antes de escribir un importe', () => {
  const raiz = fileURLToPath(new URL('..', import.meta.url));
  const malas = readdirSync(raiz, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f) && !f.includes('.prueba.'))
    .filter((f) =>
      /\beuros(ConSimbolo)?\([^()]*\/ ?100\)/.test(readFileSync(join(raiz, f), 'utf8')),
    );
  expect(malas).toEqual([]);
});
