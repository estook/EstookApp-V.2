import { PASE_DEL_POSTRE } from '@estook/dominio';
import type { LaMesa } from '../datos/tipos.ts';
import type { Borrador } from './comanda.ts';
import {
  elPaseDeLaComida,
  elPaseQueSeAnade,
  estaCerrado,
  type PestanaDelPase,
} from './losPases.ts';

/**
 * **El catálogo de la mesa** (el rediseño de cristal, 0162, entrega 2 · 2; maqueta aprobada el
 * 4-dic): las secciones en un raíl a la izquierda, los platos en medio y la comanda a la derecha.
 *
 * - **Tres tamaños por sección**: Lista, Normal y Grande. Se eligen con los tres botones de arriba
 *   y se quedan guardados para esa sección **en este aparato** (Richi: «el tamaño de las fotos, por
 *   aparato»). De fábrica, Normal.
 * - **Sin foto, las iniciales** del plato sobre el color de su sección: «Carrillera al vino» → CV.
 * - **Al tocar una sección se marca su pase**: lo de beber a Bebidas y los postres a Postre; la
 *   comida se queda en el pase marcado si sigue abierto.
 */

export type ElTamano = 'lista' | 'normal' | 'grande';

export const LOS_TAMANOS: readonly { readonly id: ElTamano; readonly nombre: string }[] = [
  { id: 'lista', nombre: 'Lista' },
  { id: 'normal', nombre: 'Normal' },
  { id: 'grande', nombre: 'Grande' },
];

/** Dónde se guardan en el aparato: `{ "<sección>": "grande" }`. */
export const CLAVE_DE_LOS_TAMANOS = 'estook.tpv.tamanos';

const ES_TAMANO = new Set<string>(['lista', 'normal', 'grande']);

/** Lo guardado, sin fiarse: lo que no es un tamaño se ignora y la sección vuelve a Normal. */
export function leerLosTamanos(guardado: string | null): Readonly<Record<string, ElTamano>> {
  if (guardado === null) return {};
  try {
    const leido: unknown = JSON.parse(guardado);
    if (typeof leido !== 'object' || leido === null || Array.isArray(leido)) return {};
    const tamanos: Record<string, ElTamano> = {};
    for (const [seccion, tamano] of Object.entries(leido)) {
      if (typeof tamano === 'string' && ES_TAMANO.has(tamano)) {
        tamanos[seccion] = tamano as ElTamano;
      }
    }
    return tamanos;
  } catch {
    return {};
  }
}

export function elTamanoDe(tamanos: Readonly<Record<string, ElTamano>>, seccion: string): ElTamano {
  return tamanos[seccion] ?? 'normal';
}

/** Las palabras que no dan inicial: «Tarta **de** queso» → TQ. */
const SIN_INICIAL = new Set(['de', 'del', 'la', 'el', 'al', 'a', 'y', 'con', 'las', 'los', 'en']);

/**
 * **Las iniciales de un plato sin foto** (la maqueta de cristal): la primera letra de sus dos
 * primeras palabras con sentido. «Carrillera al vino» → CV; «Costillas a la barbacoa» → CB;
 * «Brownie» → B.
 */
export function lasInicialesDelPlato(nombre: string): string {
  const palabras = nombre
    .split(/[\s\-–—/·,.()]+/)
    .filter((p) => p !== '' && !SIN_INICIAL.has(p.toLowerCase()));
  const iniciales = palabras
    .slice(0, 2)
    .map((p) => Array.from(p)[0] ?? '')
    .join('')
    .toUpperCase();
  return iniciales === '' ? '·' : iniciales;
}

/** De qué es una sección, para marcar su pase al tocarla. */
export type DeQueEsLaSeccion = 'bebida' | 'postre' | 'comida';

/**
 * **El pase que se marca al tocar una sección** (la maqueta de cristal: «al tocar una sección se
 * marca su pase: bebidas, vinos y cafés a Bebidas; postres a Postre»):
 *
 * - lo de beber, **Bebidas**
 * - los postres, **Postre**; si el postre ya se marchó, el pase que se añade
 * - la comida, **el pase que ya estaba marcado** si es de comida y sigue abierto; si no (venía de
 *   Bebidas o del Postre), el de la comida, como al tocar un plato con Bebidas marcada
 */
export function elPaseDeLaSeccion(
  deQue: DeQueEsLaSeccion,
  marcada: PestanaDelPase,
  mesa: LaMesa | undefined,
  borrador: Borrador,
): PestanaDelPase {
  if (deQue === 'bebida') return 'bebidas';
  if (deQue === 'postre') {
    return estaCerrado(mesa, PASE_DEL_POSTRE) ? elPaseQueSeAnade(mesa) : PASE_DEL_POSTRE;
  }
  if (marcada !== 'bebidas' && marcada < PASE_DEL_POSTRE && !estaCerrado(mesa, marcada)) {
    return marcada;
  }
  return elPaseDeLaComida(mesa, borrador);
}
