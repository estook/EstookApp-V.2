/**
 * **El envío a domicilio y el pedido mínimo** (el reparto del local, entrega 4; decisiones 0253 y 0257).
 * Son los mismos de la carta online: aquí solo está lo que el servidor y el TPV tienen que decir igual.
 *
 * **El envío no es un plato.** Va en la cuenta como una línea más, para que salga en el ticket y se cobre,
 * pero no se cocina, no baja del almacén y no cuenta como algo que se vende de la carta.
 */

/** Cómo se llama en la cuenta y en el ticket. Con ello se reconoce su línea: no se cambia a la ligera. */
export const NOMBRE_DEL_ENVIO = 'Envío a domicilio';

/** La línea del envío: ni es de la carta ni es un menú, y se llama así. */
export function esElEnvio(linea: {
  readonly platoId: string | null;
  readonly menuId: string | null;
  readonly nombre: string;
}): boolean {
  return linea.platoId === null && linea.menuId === null && linea.nombre === NOMBRE_DEL_ENVIO;
}

/** **El envase** (0265), en su renglón: con el plástico de un solo uso, la ley pide que se vea en el ticket. */
export const NOMBRE_DEL_ENVASE = 'Envase';

export function esElEnvase(linea: {
  readonly platoId: string | null;
  readonly menuId: string | null;
  readonly nombre: string;
}): boolean {
  return linea.platoId === null && linea.menuId === null && linea.nombre === NOMBRE_DEL_ENVASE;
}

/**
 * **Lo que se suma a un pedido y no es un plato**: el envío y el envase. Van en la cuenta y en el ticket, al
 * tipo de lo que se envía o se envasa (Ley del IVA, art. 78.Dos, 1.º y 6.º), y no se cocinan, no bajan del
 * almacén ni salen en lo que más se vende.
 */
export function esUnSuplementoDelPedido(linea: {
  readonly platoId: string | null;
  readonly menuId: string | null;
  readonly nombre: string;
}): boolean {
  return esElEnvio(linea) || esElEnvase(linea);
}

/** De cuánto en cuánto suben y bajan en Ajustes › Reparto, en céntimos. */
export const PASO_DEL_ENVIO = 50;
export const PASO_DEL_PEDIDO_MINIMO = 100;

/**
 * **Lo que falta para el pedido mínimo**, en céntimos, o cero. Solo a domicilio y sin contar el envío: el
 * mínimo es de lo que se pide. Avisa, y deja seguir (0253): si es un cliente de siempre, decide el local.
 */
export function loQueFaltaParaElMinimo(
  loPedidoCentimos: number,
  pedidoMinimoCentimos: number | null,
  como: 'recoge' | 'domicilio',
): number {
  if (como !== 'domicilio' || pedidoMinimoCentimos === null || loPedidoCentimos <= 0) return 0;
  return Math.max(0, pedidoMinimoCentimos - loPedidoCentimos);
}
