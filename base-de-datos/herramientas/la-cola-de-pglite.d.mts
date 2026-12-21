/** Los tipos de `la-cola-de-pglite.mjs`, para su prueba. */
export interface LaCola {
  paraQuienLee<T>(seHaIdo: () => boolean, hacer: () => T): T;
  deUnaEnUna<T>(hacer: () => T | Promise<T>): Promise<T>;
}

export function crearLaCola(): LaCola;
