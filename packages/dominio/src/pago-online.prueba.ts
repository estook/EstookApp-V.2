import { describe, expect, it } from 'vitest';
import {
  comoSePuedePagar,
  cuandoSeVuelveAMirar,
  loQueDiceElDatafono,
  loQueTocaConElPago,
  type ElPedidoParaElPago,
  type EstadoDelPagoOnline,
} from './index.ts';

const toca = (
  pago: EstadoDelPagoOnline,
  pedido: ElPedidoParaElPago,
  mas: { cuentaAnulada?: boolean; enLaCaja?: boolean } = {},
) => loQueTocaConElPago({ pago, pedido, cuentaAnulada: false, enLaCaja: false, ...mas });

const LOS_QUE_NO_SALEN = ['no_pagado', 'rechazado', 'cancelado', 'caducado'] as const;

describe('qué toca con el dinero de un pedido', () => {
  it('sin pagar, se mira; y si el pedido ya no sale, se cierra la página', () => {
    expect(toca('abierto', 'sin_pagar')).toBe('mirar');
    for (const pedido of LOS_QUE_NO_SALEN) expect(toca('abierto', pedido)).toBe('soltar');
  });

  it('retenido: solo se cobra si el local lo acepta', () => {
    expect(toca('retenido', 'nuevo')).toBe('nada');
    expect(toca('retenido', 'aceptado')).toBe('cobrar');
    expect(toca('retenido', 'aceptado', { cuentaAnulada: true })).toBe('soltar');
    for (const pedido of LOS_QUE_NO_SALEN) expect(toca('retenido', pedido)).toBe('soltar');
  });

  it('cobrado: o tiene su ticket, o vuelve al cliente. Nunca se queda sin las dos cosas', () => {
    expect(toca('cobrado', 'aceptado')).toBe('apuntar');
    expect(toca('cobrado', 'aceptado', { cuentaAnulada: true })).toBe('devolver');
    for (const pedido of LOS_QUE_NO_SALEN) expect(toca('cobrado', pedido)).toBe('devolver');
    expect(toca('cobrado', 'aceptado', { enLaCaja: true })).toBe('nada');
    expect(toca('soltado', 'aceptado')).toBe('nada');
  });
});

describe('volver a mirar', () => {
  it('cada vez con más calma, y nunca se deja', () => {
    const minutos = [0, 3, 12, 36, 10_000].map(cuandoSeVuelveAMirar);
    expect(minutos).toEqual([1, 5, 30, 360, 360]);
  });
});

describe('cómo se puede pagar', () => {
  it('lo que elige el local, y nunca ninguna', () => {
    const con = (aqui: boolean, online: boolean, seCobraPorInternet: boolean) =>
      comoSePuedePagar({ aqui, online, seCobraPorInternet });
    expect(con(true, true, true)).toEqual({ aqui: true, online: true });
    expect(con(false, true, true)).toEqual({ aqui: false, online: true });
    // Dejó de poder cobrar por internet: se paga allí, aunque lo tuviera quitado.
    expect(con(false, true, false)).toEqual({ aqui: true, online: false });
  });
});

describe('lo que dice el datáfono', () => {
  it('la tarjeta, sin lo devuelto y sin lo de la web', () => {
    expect(loQueDiceElDatafono({ tarjeta: 10_000 })).toBe(10_000);
    // 100 € de tarjeta: 30 por la web, con 10 ya devueltos ahí, y 5 devueltos en el datáfono.
    expect(loQueDiceElDatafono({ tarjeta: 10_000, tarjetaDevuelta: 1_500, enLaWeb: 2_000 })).toBe(
      6_500,
    );
  });
});
