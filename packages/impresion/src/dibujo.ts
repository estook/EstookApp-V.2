/**
 * **Lo dibujado**: filas de puntos, `anchoEnBytes` bytes cada una (el bit más alto es el de la
 * izquierda; 1 es negro). Un dibujo por trozo, en su orden.
 */
export interface Dibujo {
  readonly filas: Uint8Array;
  readonly anchoEnBytes: number;
}
