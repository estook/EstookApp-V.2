/**
 * **Qué se vuelve a leer con cada toque** (0106, 0197). El servidor avisa por dos canales:
 *
 *   · `servicio:<local>`  lo que cambia en la sala: un plato listo, un pedido, un cobro. Sale muchas veces.
 *   · `carta:<local>`     lo que cambia en la carta: un nombre, un precio, un agotado. Sale pocas, y pesa.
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

export function loQueSeRelee(canal: string): readonly (readonly string[])[] {
  if (canal.startsWith('servicio:')) return [['sala']];
  if (canal.startsWith('carta:')) return LO_QUE_ENSENA_LA_CARTA;
  return [];
}
