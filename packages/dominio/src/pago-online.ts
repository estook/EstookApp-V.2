/**
 * **Pagar un pedido online con tarjeta** (0267): las reglas, sin base ni Tapaya.
 *
 * El dinero se retiene al pedir y se cobra cuando el local acepta. Si no lo acepta, se suelta. Lo que toca en
 * cada momento sale de dos cosas, cómo está el pago y cómo está el pedido, y de nada más: así da igual si lo
 * pregunta un aviso de Tapaya, el reloj o la caja, y da igual en qué orden lleguen.
 */
export type EstadoDelPagoOnline = 'abierto' | 'retenido' | 'cobrado' | 'soltado';

/** El pedido, en lo que importa para su dinero. */
export type ElPedidoParaElPago =
  'sin_pagar' | 'no_pagado' | 'nuevo' | 'aceptado' | 'rechazado' | 'cancelado' | 'caducado';

export type LoQueTocaConElPago =
  /** Nada: ya está, o se espera a que el local conteste. */
  | 'nada'
  /** Preguntar a Tapaya si ha pagado. */
  | 'mirar'
  /** El local lo ha aceptado: cobrar lo retenido. */
  | 'cobrar'
  /** No se va a hacer: que su tarjeta quede como estaba. */
  | 'soltar'
  /** Cobrado: el cobro y el ticket, en la caja. */
  | 'apuntar'
  /** Se anuló con el dinero ya cobrado y sin ticket: se devuelve entero. */
  | 'devolver';

export function loQueTocaConElPago(p: {
  readonly pago: EstadoDelPagoOnline;
  readonly pedido: ElPedidoParaElPago;
  /** La cuenta de Para llevar se anuló en la caja. */
  readonly cuentaAnulada: boolean;
  /** Ya tiene su cobro y su ticket. */
  readonly enLaCaja: boolean;
}): LoQueTocaConElPago {
  const seHace = p.pedido === 'aceptado' && !p.cuentaAnulada;
  switch (p.pago) {
    case 'soltado':
      return 'nada';
    case 'abierto':
      return p.pedido === 'sin_pagar' ? 'mirar' : 'soltar';
    case 'retenido':
      if (seHace) return 'cobrar';
      // «sin_pagar» con el dinero ya retenido: falta meterlo en la caja, y eso lo hace quien mira.
      return p.pedido === 'nuevo' ? 'nada' : p.pedido === 'sin_pagar' ? 'mirar' : 'soltar';
    case 'cobrado':
      if (p.enLaCaja) return 'nada';
      return seHace ? 'apuntar' : 'devolver';
  }
}

/** Lo que dura su página de pago, según Tapaya («The session accepts payments for 30 minutes»). */
export const MINUTOS_PARA_PAGAR_ONLINE = 30;

/**
 * Cuándo se vuelve a mirar un pago a medias, en minutos: seguido al principio, que es cuando hay alguien
 * esperando, y con calma después. Nunca se deja de mirar: puede haber dinero de alguien retenido.
 */
export function cuandoSeVuelveAMirar(intentos: number): number {
  if (intentos < 3) return 1;
  if (intentos < 12) return 5;
  if (intentos < 36) return 30;
  return 6 * 60;
}

/** Cómo puede pagar el cliente. Nunca ninguna: si no se puede online, se paga allí. */
export function comoSePuedePagar(p: {
  readonly aqui: boolean;
  readonly online: boolean;
  /** Si de verdad puede cobrar por internet: Estook Pay, y Tapaya le deja. */
  readonly seCobraPorInternet: boolean;
}): { readonly aqui: boolean; readonly online: boolean } {
  const online = p.online && p.seCobraPorInternet;
  return { aqui: p.aqui || !online, online };
}
