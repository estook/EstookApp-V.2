/**
 * **Los descuentos al cobrar** (R3 · 2 · 2, decisión 0173). Un solo sitio para la cuenta: lo usan el
 * servidor al cobrar y el aparato sin internet, y los dos llegan al mismo céntimo.
 *
 *   · un descuento es un % (1 a 99) o unos euros (hasta lo que se cobra menos un céntimo)
 *   · **VERI*FACTU no tiene campo de descuento** (Anexo 4.9): se refleja ajustando los importes. Se
 *     reparte entre las líneas en proporción, cuadrando al céntimo, y cada línea guarda su precio de
 *     carta para el papel (`sinDescuento`)
 *   · así una devolución de un plato devuelve lo que se pagó por él
 */

import { centimos, conSimbolo, porFraccion } from './dinero.ts';

export type Descuento =
  | { readonly tipo: 'porcentaje'; readonly valor: number }
  | { readonly tipo: 'importe'; readonly centimos: number };

/** Los tres de un toque que pidió Richi; el cuarto, «Otro», se escribe. */
export const DESCUENTOS_DE_UN_TOQUE: readonly number[] = [5, 10, 20];

/** Cuánto se quita de lo que se cobra, en céntimos. El % se redondea al céntimo (`porFraccion`). */
export function cuantoSeDescuenta(importe: number, d: Descuento): number {
  if (d.tipo === 'importe') return d.centimos;
  return porFraccion(centimos(importe), d.valor / 100);
}

export type PorQueNoVaElDescuento = 'porcentaje_fuera' | 'importe_fuera' | 'sin_nada_que_descontar';

/** Si el descuento cabe en lo que se cobra: algo se paga siempre, y algo se descuenta. */
export function porQueNoVaElDescuento(importe: number, d: Descuento): PorQueNoVaElDescuento | null {
  if (!Number.isInteger(importe) || importe < 2) return 'sin_nada_que_descontar';
  if (d.tipo === 'porcentaje') {
    if (!Number.isInteger(d.valor) || d.valor < 1 || d.valor > 99) return 'porcentaje_fuera';
  } else if (!Number.isInteger(d.centimos) || d.centimos < 1 || d.centimos >= importe) {
    return 'importe_fuera';
  }
  const quita = cuantoSeDescuenta(importe, d);
  if (quita < 1 || quita >= importe) return 'sin_nada_que_descontar';
  return null;
}

export const POR_QUE_NO_VA_EL_DESCUENTO: Readonly<Record<PorQueNoVaElDescuento, string>> = {
  porcentaje_fuera: 'El descuento va del 1 al 99 %.',
  importe_fuera: 'El descuento tiene que ser menos de lo que se cobra.',
  sin_nada_que_descontar: 'Es tan poco que no queda nada que descontar.',
};

/** «10 %» o «5,00 €»: como sale en la pantalla, en el papel y en el cierre de caja. */
export function comoSeDiceElDescuento(d: Descuento): string {
  return d.tipo === 'porcentaje' ? `${String(d.valor)} %` : conSimbolo(centimos(d.centimos));
}

/**
 * **El descuento, repartido entre las líneas** en proporción a su importe (el mayor resto se lleva el
 * céntimo que sobra), sin dejar ninguna en negativo. Las líneas a 0 € (lo de dentro de un menú) no se
 * tocan. Cada línea con descuento guarda el importe de antes en `sinDescuento`.
 */
export function repartirElDescuento<L extends { readonly importe: number }>(
  lineas: readonly L[],
  quita: number,
): (L & { readonly sinDescuento?: number })[] {
  const total = lineas.reduce((s, l) => s + Math.max(0, l.importe), 0);
  if (quita <= 0 || total <= 0) return lineas.map((l) => ({ ...l }));
  const exactos = lineas.map((l) => (l.importe > 0 ? (l.importe * quita) / total : 0));
  const enteros = exactos.map((e) => Math.floor(e));
  let sobra = quita - enteros.reduce((s, e) => s + e, 0);
  // El céntimo que sobra, a quien más resto tenga; a igual resto, a la primera.
  const orden = exactos
    .map((e, i) => ({ i, resto: e - Math.floor(e) }))
    .filter(({ i }) => (lineas[i]?.importe ?? 0) > 0)
    .sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (const { i } of orden) {
    if (sobra <= 0) break;
    enteros[i] = (enteros[i] ?? 0) + 1;
    sobra--;
  }
  return lineas.map((l, i) => {
    const menos = Math.min(enteros[i] ?? 0, Math.max(0, l.importe));
    return menos === 0 ? { ...l } : { ...l, importe: l.importe - menos, sinDescuento: l.importe };
  });
}

/** Lo que se ha descontado en unas líneas ya repartidas: la suma de lo quitado a cada una. */
export function loDescontadoEn(
  lineas: readonly { readonly importe: number; readonly sinDescuento?: number }[],
): number {
  return lineas.reduce(
    (s, l) => s + (l.sinDescuento === undefined ? 0 : l.sinDescuento - l.importe),
    0,
  );
}

/** Si llega de fuera (el aparato, la caja) con la forma de un descuento. */
export function esUnDescuento(valor: unknown): valor is Descuento {
  if (typeof valor !== 'object' || valor === null) return false;
  const v = valor as Record<string, unknown>;
  if (v['tipo'] === 'porcentaje') return Number.isInteger(v['valor']);
  if (v['tipo'] === 'importe') return Number.isInteger(v['centimos']);
  return false;
}
