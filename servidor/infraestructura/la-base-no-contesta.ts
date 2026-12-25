/**
 * **La base no contesta** (0219): está caída, reiniciándose, sin sitio o en modo de solo lectura.
 *
 * Es distinto de un fallo nuestro. Un fallo nuestro se repite igual al volver a pedirlo; esto se pasa
 * solo. La API lo decía igual («Se nos ha roto algo por dentro»), y el TPV, que solo se pone a trabajar
 * sin internet cuando no llega a Estook, se quedaba parado: ni comandas ni cobros. Y lo guardado sin
 * internet que subía en ese momento se daba por fallido, cosa a cosa.
 *
 * Los códigos son los de Postgres (apéndice A: clase 08, 53 y 57P, y 25006) y los de su librería para
 * Node y Deno cuando no llega a conectar o se corta.
 */
const DE_LA_LIBRERIA = new Set([
  'CONNECT_TIMEOUT',
  'CONNECTION_CLOSED',
  'CONNECTION_DESTROYED',
  'CONNECTION_ENDED',
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ENOTFOUND',
  'EPIPE',
  'ETIMEDOUT',
]);

/** 08: la conexión · 53: sin sitio, sin memoria o sin conexiones · 57P: parándose o arrancando. */
const DE_POSTGRES = /^(08...|53[0-3]00|57P0[1-5]|25006)$/;

export function laBaseNoContesta(fallo: unknown): boolean {
  if (typeof fallo !== 'object' || fallo === null) return false;
  const codigo = (fallo as { code?: unknown }).code;
  return typeof codigo === 'string' && (DE_LA_LIBRERIA.has(codigo) || DE_POSTGRES.test(codigo));
}
