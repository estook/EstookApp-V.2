/**
 * **La leyenda de los colores** (el sistema de estados, 0163), pequeña al pie del plano: los siete
 * estados de Richi y el rojo del retraso, y detrás (0169) lo que la mesa lleva encima: «Pagada», el
 * borde de abierta demasiado (2 h 30 de fábrica, 0170) y la campana. Entera, con lo que quiere decir cada uno y sus minutos, en
 * Ajustes del TPV › Colores.
 */
export const LOS_COLORES_DE_LA_SALA = [
  { nombre: 'Libre', fondo: 'mesa-libre-vidrio' },
  { nombre: 'Sin pedir', fondo: 'bg-mesa-sin-pedir' },
  { nombre: 'Bebidas', fondo: 'bg-mesa-bebidas' },
  { nombre: 'Cocina', fondo: 'bg-mesa-cocina' },
  { nombre: 'Listo', fondo: 'bg-mesa-listo' },
  { nombre: 'Marchar', fondo: 'bg-mesa-marchar' },
  { nombre: 'Cobro', fondo: 'bg-mesa-cuenta' },
  { nombre: 'Retraso', fondo: 'bg-mesa-retraso' },
] as const;
