import { diasEntre, type FechaOperativa } from './tiempo.ts';
import type { UnidadDeUso } from './referencia.ts';

/**
 * Por qué no cuadra un producto · la causa más probable de que esté en negativo (0199, 27, la B).
 *
 * El almacén deja vender lo que dice que no queda (Manifiesto 28): si se ha vendido, estaba. Así que
 * un negativo no es un producto agotado: es que **falta algo por apuntar, o hay algo mal apuntado**.
 * Ponerlo a cero tapa el fallo y vuelve a salir; por eso se dice por qué y se arregla ahí.
 *
 * El orden es la regla: **primero lo que se puede comprobar** (un pedido sin recibir, una salida
 * enorme, un escandallo que resta de más) y contar, lo último.
 *
 * Aquí no se lee nada: el servidor trae lo que sabe del producto (`lo-que-no-cuadra.ts`) y esto decide.
 */

export const CAUSAS_DE_NO_CUADRAR = [
  'pedido',
  'salida',
  'nunca',
  'escandallo',
  'compra',
  'contado',
] as const;
export type CausaDeNoCuadrar = (typeof CAUSAS_DE_NO_CUADRAR)[number];

export interface PedidoSinRecibir {
  readonly pedidoId: string;
  readonly numero: number;
  readonly proveedor: string;
  /** Lo que trae de este producto, en su unidad de uso. */
  readonly cuanto: number;
  readonly llegaba: string | null;
}

/** Una salida o una merma apuntada a mano, que todavía se puede anular. */
export interface SalidaAMano {
  readonly movimientoId: string;
  readonly cuanto: number;
  /** Lo que constaba justo antes. */
  readonly habia: number;
  readonly fecha: string;
  readonly hora: string;
  readonly quien: string | null;
}

/** Lo que ha restado un plato desde que se contó, y lo que resta hoy su escandallo. */
export interface PlatoQueLoResta {
  readonly platoId: string;
  readonly nombre: string;
  readonly raciones: number;
  readonly cuanto: number;
  readonly ahoraPorRacion: number | null;
}

export interface LoQueSeSabeDelNegativo {
  /** Lo que consta: siempre por debajo de cero. */
  readonly hay: number;
  readonly unidad: UnidadDeUso;
  readonly hoy: FechaOperativa;
  readonly pedidos: readonly PedidoSinRecibir[];
  readonly salidas: readonly SalidaAMano[];
  /** Ni contado, ni comprado, ni dado de alta con algo. */
  readonly nuncaContado: boolean;
  readonly platos: readonly PlatoQueLoResta[];
  /** Los días en que ha entrado una compra, sin repetir. */
  readonly compras: readonly FechaOperativa[];
}

export type PorQueNoCuadra =
  | ({ readonly que: 'pedido' } & PedidoSinRecibir)
  | ({ readonly que: 'salida'; readonly loNormal: number | null } & SalidaAMano)
  | { readonly que: 'nunca' }
  | {
      readonly que: 'escandallo';
      readonly platoId: string;
      readonly plato: string;
      readonly raciones: number;
      readonly porRacion: number;
      /** Lo que restan los demás platos que lo llevan, de menos a más. Nulo: no hay otro. */
      readonly losDemas: readonly [number, number] | null;
    }
  | { readonly que: 'compra'; readonly cadaCuantos: number; readonly hace: number }
  | {
      readonly que: 'contado';
      /** El plato cuyo escandallo ya se ha corregido: lo vendido antes se restó de más. */
      readonly yaCorregido: string | null;
    };

/** Cuántas veces más que lo normal tiene que ser una salida para dudar de ella. */
const VECES_LO_NORMAL = 4;
/** Sin otra salida con la que comparar, frente a lo que constaba. */
const VECES_LO_QUE_HABIA = 10;
/** Y un plato, frente a los demás que llevan lo mismo. */
const VECES_LOS_DEMAS = 4;

/**
 * Lo que resta una ración para que llame la atención: junto a otros platos, y si es el único que lo
 * lleva. En unidades no se juzga un plato suelto: doce ostras son una ración.
 */
const MUCHO_EN_UNA_RACION: Readonly<
  Record<UnidadDeUso, { readonly conOtros: number; readonly solo: number | null }>
> = {
  g: { conOtros: 400, solo: 1500 },
  ml: { conOtros: 400, solo: 1500 },
  kg: { conOtros: 0.4, solo: 1.5 },
  l: { conOtros: 0.4, solo: 1.5 },
  ud: { conOtros: 10, solo: null },
};

/** Con menos compras no se sabe cada cuánto se compra. */
const COMPRAS_PARA_SABERLO = 3;

function laDeEnMedio(valores: readonly number[]): number | null {
  if (valores.length === 0) return null;
  const orden = [...valores].sort((a, b) => a - b);
  const mitad = Math.floor(orden.length / 2);
  const alto = orden[mitad] ?? 0;
  return orden.length % 2 === 1 ? alto : ((orden[mitad - 1] ?? 0) + alto) / 2;
}

/**
 * La salida que explica el negativo: sacó **más de lo que constaba**, sin ella no estaría en negativo
 * y es muchas veces lo que se suele sacar. Una de verdad, de un producto sin compra apuntada, saca
 * también más de lo que consta: por eso no basta con eso.
 */
function laSalidaDesproporcionada(lo: LoQueSeSabeDelNegativo): PorQueNoCuadra | null {
  const [mayor, ...otras] = [...lo.salidas].sort((a, b) => b.cuanto - a.cuanto);
  if (mayor === undefined) return null;
  if (mayor.cuanto <= Math.max(mayor.habia, 0) || lo.hay + mayor.cuanto < 0) return null;
  const loNormal = laDeEnMedio(otras.map((s) => s.cuanto));
  // Sin nada con lo que comparar —ni otra salida, ni lo que había— no se acusa a nadie de teclear mal.
  const demasiado =
    loNormal === null ? VECES_LO_QUE_HABIA * mayor.habia : VECES_LO_NORMAL * loNormal;
  if (demasiado <= 0 || mayor.cuanto < demasiado) return null;
  return { que: 'salida', ...mayor, loNormal };
}

interface ElPlatoRaro {
  readonly plato: PlatoQueLoResta;
  readonly porRacion: number;
  readonly losDemas: readonly [number, number] | null;
}

/** El plato que resta mucho más que los demás, o una barbaridad él solo, y se lleva casi todo. */
function elPlatoQueRestaDeMas(lo: LoQueSeSabeDelNegativo): ElPlatoRaro | null {
  const platos = lo.platos
    .filter((p) => p.raciones > 0 && p.cuanto > 0)
    .map((plato) => ({ plato, porRacion: plato.cuanto / plato.raciones }))
    .sort((a, b) => b.porRacion - a.porRacion);
  const [primero, ...otros] = platos;
  if (primero === undefined) return null;
  const vendido = platos.reduce((suma, p) => suma + p.plato.cuanto, 0);
  if (primero.plato.cuanto * 2 < vendido) return null;

  const mucho = MUCHO_EN_UNA_RACION[lo.unidad];
  const normal = laDeEnMedio(otros.map((p) => p.porRacion));
  if (normal === null) {
    return mucho.solo !== null && primero.porRacion >= mucho.solo
      ? { ...primero, losDemas: null }
      : null;
  }
  if (primero.porRacion < mucho.conOtros || primero.porRacion < VECES_LOS_DEMAS * normal) {
    return null;
  }
  return {
    ...primero,
    losDemas: [otros[otros.length - 1]?.porRacion ?? normal, otros[0]?.porRacion ?? normal],
  };
}

/** Se compra cada pocos días y hace bastante más que no entra. */
function laCompraQueFalta(lo: LoQueSeSabeDelNegativo): PorQueNoCuadra | null {
  const dias = [...new Set(lo.compras)].sort();
  const ultima = dias[dias.length - 1];
  if (ultima === undefined || dias.length < COMPRAS_PARA_SABERLO) return null;
  const huecos = dias.slice(1).map((dia, i) => diasEntre(dias[i] ?? dia, dia));
  // eslint-disable-next-line no-restricted-syntax -- son días, no dinero
  const cadaCuantos = Math.round(laDeEnMedio(huecos) ?? 0);
  const hace = diasEntre(ultima, lo.hoy);
  if (cadaCuantos < 1 || hace < cadaCuantos * 1.5 || hace < cadaCuantos + 2) return null;
  return { que: 'compra', cadaCuantos, hace };
}

/** **Una sola causa, la más probable.** Arreglada, se vuelve a preguntar: si sigue, sale la siguiente. */
export function porQueNoCuadra(lo: LoQueSeSabeDelNegativo): PorQueNoCuadra {
  const [pedido] = [...lo.pedidos].sort((a, b) => (a.llegaba ?? '').localeCompare(b.llegaba ?? ''));
  if (pedido !== undefined) return { que: 'pedido', ...pedido };

  const salida = laSalidaDesproporcionada(lo);
  if (salida !== null) return salida;

  if (lo.nuncaContado) return { que: 'nunca' };

  const raro = elPlatoQueRestaDeMas(lo);
  // Corregido el escandallo, lo que ya se restó de más no vuelve: lo que falta es contar.
  const yaCorregido =
    raro !== null &&
    raro.plato.ahoraPorRacion !== null &&
    raro.plato.ahoraPorRacion < raro.porRacion / 2;
  if (raro !== null && !yaCorregido) {
    return {
      que: 'escandallo',
      platoId: raro.plato.platoId,
      plato: raro.plato.nombre,
      raciones: raro.plato.raciones,
      porRacion: raro.porRacion,
      losDemas: raro.losDemas,
    };
  }
  if (raro !== null) return { que: 'contado', yaCorregido: raro.plato.nombre };

  return laCompraQueFalta(lo) ?? { que: 'contado', yaCorregido: null };
}

/**
 * Desde cuántos productos sin contar nunca se dice una sola cosa, «Haz tu primer inventario», en vez
 * de una fila por cada uno: es un local que empieza, y cuarenta avisos no los lee nadie.
 */
export const SIN_CONTAR_PARA_JUNTARLOS = 5;

// ── Que nada cuente dos veces ────────────────────────────────────────────────

/**
 * Qué se propone cuando se registra una compra de género que ya se contó: **si se contó después del
 * día en que llegó, ya estaba** y el almacén no sube. El mismo día no se sabe qué fue primero, y lo
 * normal es registrarla al llegar: se propone que no estaba, y se pregunta igual.
 */
export function yaEstariaAlContar(llego: FechaOperativa, contado: FechaOperativa): boolean {
  return contado > llego;
}
