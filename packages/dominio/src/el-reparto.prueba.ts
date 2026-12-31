import { describe, expect, it } from 'vitest';
import { MOTIVOS_PARA_METER, MOTIVOS_PARA_SACAR } from './caja.ts';
import {
  elCambioDeTodos,
  elMovimientoDelReparto,
  esUnMovimientoDelReparto,
  hayQuePreguntarElCambio,
  lasCantidadesDeCambio,
  type LoQuePagaUnPedido,
} from './el-reparto.ts';

const el14: LoQuePagaUnPedido = { importe: 4150, forma: 'efectivo', pagaCon: 5000 };
const el17: LoQuePagaUnPedido = { importe: 3500, forma: 'efectivo', pagaCon: 4000 };
const conTarjeta: LoQuePagaUnPedido = { importe: 2350, forma: 'tarjeta', pagaCon: null };
const sinDecir: LoQuePagaUnPedido = { importe: 1200, forma: null, pagaCon: null };
const pagado: LoQuePagaUnPedido = { importe: 0, forma: 'efectivo', pagaCon: 5000 };

describe('el cambio de quien reparte (0255)', () => {
  it('suma lo de todos los que pagan en efectivo', () => {
    expect(elCambioDeTodos([el14, el17])).toBe(1350);
    expect(elCambioDeTodos([el14, conTarjeta, sinDecir])).toBe(850);
  });

  it('lo que ya está pagado no necesita cambio, aunque dijera con cuánto pagaba', () => {
    expect(elCambioDeTodos([pagado])).toBe(0);
    expect(hayQuePreguntarElCambio([pagado], 0)).toBe(false);
  });

  it('solo se pregunta si hace falta', () => {
    expect(hayQuePreguntarElCambio([conTarjeta], 0)).toBe(false);
    expect(hayQuePreguntarElCambio([el14], 0)).toBe(true);
    expect(hayQuePreguntarElCambio([sinDecir], 0)).toBe(true);
    // Ya lleva 20 € de antes: le llega para 13,50 €, y no para más.
    expect(hayQuePreguntarElCambio([el14, el17], 2000)).toBe(false);
    expect(hayQuePreguntarElCambio([el14, el17], 1000)).toBe(true);
  });

  it('nunca ofrece menos de lo que falta, y siempre tres distintas de menor a mayor', () => {
    // Se juntan las que fallan y se mira una vez: 120.000 `expect` seguidos rozaban los cinco segundos.
    const mal = Array.from({ length: 30_000 }, (_, i) => i + 1).filter((falta) => {
      const [una = 0, dos = 0, tres = 0, ...mas] = lasCantidadesDeCambio(falta);
      return !(falta < una && una < dos && dos < tres && mas.length === 0);
    });
    expect(mal).toEqual([]);
    expect(lasCantidadesDeCambio(1350)).toEqual([2000, 3000, 5000]);
    expect(lasCantidadesDeCambio(0)).toEqual([1000, 2000, 3000, 5000]);
  });
});

describe('cómo se lee en la caja', () => {
  it('«Cambio · Iker» es del reparto, y ningún para qué de siempre lo parece', () => {
    expect(elMovimientoDelReparto('Cambio', 'Iker')).toBe('Cambio · Iker');
    expect(esUnMovimientoDelReparto('Cambio · Iker')).toBe(true);
    expect(esUnMovimientoDelReparto('Falta · Iker')).toBe(true);
    for (const m of [...MOTIVOS_PARA_SACAR, ...MOTIVOS_PARA_METER, 'Cambio de monedas', null]) {
      expect(esUnMovimientoDelReparto(m)).toBe(false);
    }
  });
});
