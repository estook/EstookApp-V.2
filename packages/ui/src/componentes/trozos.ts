export const FILAS_POR_TROZO = 20;

export interface Trozo<T> {
  /** El sitio de su primera fila en la lista entera, desde cero. */
  readonly desde: number;
  readonly filas: readonly T[];
}

/** La lista en trozos, o nulo si es corta: entonces se dibuja entera, como siempre. */
export function enTrozos<T>(filas: readonly T[]): readonly Trozo<T>[] | null {
  if (filas.length <= FILAS_POR_TROZO * 2) return null;
  const trozos: Trozo<T>[] = [];
  for (let desde = 0; desde < filas.length; desde += FILAS_POR_TROZO) {
    trozos.push({ desde, filas: filas.slice(desde, desde + FILAS_POR_TROZO) });
  }
  return trozos;
}
