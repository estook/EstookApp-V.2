/**
 * **Qué se vuelve a leer con cada toque** (0106, 0197). El servidor avisa por tres canales:
 *
 *   · `servicio:<local>`  lo que cambia en la sala: un plato listo, un pedido, un cobro. Sale muchas veces.
 *   · `carta:<local>`     lo que cambia en la carta: un nombre, un precio, un agotado. Sale pocas, y pesa.
 *   · `caja:<local>`      lo que cambia en la caja: se abre, se cierra, se entrega o entra y sale dinero (0225).
 *
 * Los demás (los papeles de la caja, el chat) no son de la sala.
 */
export const LO_QUE_ENSENA_LA_CARTA: readonly (readonly string[])[] = [
  ['carta_de_la_sala'],
  ['sala', 'los_agotados'],
  // Ajustes del TPV › Productos y precios, y sus bebidas.
  ['botonera'],
  ['mi_carta'],
  ['mis_fichas'],
  // La hoja de una copa, con sus refrescos (0199, parte 2).
  ['la_copa'],
];

/** La sala y la caja: lo primero que se pone al día al volver a la app o a la red. */
export const LO_QUE_CAMBIA_A_MENUDO: readonly (readonly string[])[] = [['sala'], ['caja']];

export function loQueSeRelee(canal: string): readonly (readonly string[])[] {
  if (canal.startsWith('servicio:')) return [['sala']];
  if (canal.startsWith('caja:')) return [['caja']];
  if (canal.startsWith('carta:')) return LO_QUE_ENSENA_LA_CARTA;
  return [];
}
