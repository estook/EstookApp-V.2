import { centimos, conSimbolo } from '@estook/dominio';

/**
 * Dos utilidades de Compras que no pintan nada (M7).
 *
 * Viven aparte de los componentes para que el recargado en caliente de Vite siga
 * funcionando en `Comun.tsx`: un fichero que exporta componentes y funciones a la
 * vez obliga a recargar la página entera en cada cambio.
 */

/** Copia un texto. Devuelve falso si el navegador no deja. */
export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

/**
 * Un número escrito a mano, con coma o con punto.
 *
 * Nulo si no hay nada escrito o no es un número: el campo vacío es «no lo sé»,
 * que no es lo mismo que cero.
 */
export function numeroEscrito(escrito: string): number | null {
  const limpio = escrito.trim().replace(',', '.');
  if (limpio === '') return null;
  const numero = Number(limpio);
  return Number.isFinite(numero) && numero >= 0 ? numero : null;
}

/** «76 €», sin céntimos: una cuenta al mes no los necesita. Por debajo de un euro, con ellos. */
export function enEurosRedondos(c: number): string {
  const euros = Math.abs(c) / 100;
  const decimales = euros > 0 && euros < 1 ? 2 : 0;
  return `${euros.toLocaleString('es-ES', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })} €`;
}

/** «820,30 €», y en negativo con su signo de verdad: «−36,50 €». */
export const enEur = (c: number): string =>
  `${c < 0 ? '−' : ''}${conSimbolo(centimos(Math.abs(c)))}`;
