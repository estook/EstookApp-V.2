import { cuantoTrae, type DudaDeLaLinea } from '@estook/dominio';
import type { LineaLeidaDelAlbaran, ProductoLeido } from '../fogon/contrato.ts';

/**
 * Lo que Fogón ha leído y **no está claro** (0199, apartado 18): de cada línea se pregunta una
 * cosa detrás de otra, y hasta que no está todo contestado no entra en la lista. Nunca se
 * pone un 1 por no saber cuántos son.
 */
export interface PorRevisar {
  readonly clave: string;
  /** Lo que pone el papel. */
  readonly texto: string;
  readonly unidad: string;
  readonly delPapel: number | null;
  readonly producto: ProductoLeido | null;
  /** Lo que trae cada unidad del papel, en la unidad en que se guarda. */
  readonly porUnidad: number | null;
  readonly puedeTraer: readonly number[];
  /** Lo que entra, en la unidad en que se guarda. Nulo si falta saberlo. */
  readonly cantidad: number | null;
  readonly importe: number | null;
  /** El papel la trae a cero: se apunta sin precio, ni el del pedido. */
  readonly sinCargo: boolean;
  readonly lote: string | null;
  readonly caducaEl: string | null;
  readonly dudas: readonly DudaDeLaLinea[];
}

export type Pregunta =
  'devolucion' | 'repetida' | 'que_es' | 'es_este' | 'cuanto_trae' | 'cuanto_llega' | 'mira';

/** Una línea leída, con lo que le falta por contestar. Si no le falta nada, entra sola. */
export function comoPorRevisar(
  l: LineaLeidaDelAlbaran,
  clave: string,
  laSumaCuadra: boolean,
): PorRevisar {
  const producto = l.producto ?? l.quiza ?? null;
  const dudas = l.dudas ?? [];
  // Si la cuenta no sale y el papel tampoco suma, el importe puede ser el que está mal leído.
  const importeSeguro = laSumaCuadra || !(dudas.includes('cuenta') || dudas.includes('no_se_lee'));
  return {
    clave,
    texto: l.texto.trim(),
    unidad: l.unidad ?? '',
    delPapel: l.cantidadDelPapel ?? null,
    producto,
    porUnidad: l.porUnidad ?? null,
    puedeTraer: l.puedeTraer ?? [],
    cantidad:
      l.cantidad ??
      (l.formatos === null || producto === null ? null : l.formatos * producto.factor),
    importe: importeSeguro ? (l.importeCentimos ?? null) : null,
    sinCargo: dudas.includes('sin_cargo'),
    lote: l.lote,
    caducaEl: l.caducaEl,
    dudas,
  };
}

/** Lo siguiente que hay que preguntar de esa línea. Nulo: está clara. */
export function laPregunta(p: PorRevisar): Pregunta | null {
  if (p.dudas.includes('devolucion')) return 'devolucion';
  if (p.dudas.includes('repetida')) return 'repetida';
  if (p.producto === null) return 'que_es';
  if (p.dudas.includes('producto')) return 'es_este';
  if (p.cantidad === null) {
    return p.delPapel === null || p.producto.pesoVariable ? 'cuanto_llega' : 'cuanto_trae';
  }
  return p.dudas.length > 0 ? 'mira' : null;
}

const sin = (p: PorRevisar, ...cuales: readonly DudaDeLaLinea[]): PorRevisar => ({
  ...p,
  dudas: p.dudas.filter((d) => !cuales.includes(d)),
});

/** «Sí, es ese». */
export const esEse = (p: PorRevisar): PorRevisar => sin(p, 'producto');

/** «Es otro»: se vuelve a mirar cuánto trae, porque lo de antes era de otro producto. */
export function esOtro(
  p: PorRevisar,
  producto: ProductoLeido & { readonly precioCentimos?: number | null },
): PorRevisar {
  const { porUnidad, puedeTraer } = cuantoTrae(
    { texto: p.texto, unidad: p.unidad, bultos: '' },
    { ...producto, precioCentimos: producto.precioCentimos ?? null },
    p.delPapel,
    p.importe === null || p.delPapel === null ? null : p.importe / p.delPapel,
  );
  return {
    ...sin(p, 'producto', 'unidad', 'precio_raro', 'cantidad_rara'),
    producto: {
      id: producto.id,
      nombre: producto.nombre,
      formato: producto.formato,
      factor: producto.factor,
      unidadDeUso: producto.unidadDeUso,
      pesoVariable: producto.pesoVariable,
    },
    porUnidad,
    puedeTraer,
    cantidad:
      porUnidad === null || p.delPapel === null
        ? null
        : Number((p.delPapel * porUnidad).toFixed(4)),
  };
}

/** Lo que trae cada caja, malla o unidad del papel. */
export const traeCada = (p: PorRevisar, cuanto: number): PorRevisar => ({
  ...sin(p, 'unidad'),
  porUnidad: cuanto,
  cantidad: p.delPapel === null ? null : Number((p.delPapel * cuanto).toFixed(4)),
});

/** La cantidad, dicha por una persona: manda sobre lo que pone el papel. */
export const llegan = (p: PorRevisar, cantidad: number): PorRevisar => ({
  ...sin(p, 'no_se_lee', 'cuenta', 'sin_comprobar', 'unidad', 'cantidad_rara'),
  porUnidad: null,
  cantidad,
});

/** «Sí, está bien» y «Han llegado las dos»: lo que quedaba por mirar, mirado. */
export const mirada = (p: PorRevisar): PorRevisar =>
  p.dudas.includes('repetida') ? sin(p, 'repetida') : { ...p, dudas: [] };

/** Lo contestado, como una línea leída sin dudas. */
export function yaClara(p: PorRevisar): LineaLeidaDelAlbaran & { readonly sinCargo: boolean } {
  return {
    texto: p.texto,
    producto: p.producto,
    formatos: p.cantidad === null ? null : p.cantidad / (p.producto?.factor ?? 1),
    cantidad: p.cantidad,
    importeCentimos: p.importe,
    sinCargo: p.sinCargo,
    lote: p.lote,
    caducaEl: p.caducaEl,
    cantidadDelPapel: p.delPapel,
    unidad: p.unidad,
    porUnidad: p.porUnidad,
    dudas: [],
  };
}
