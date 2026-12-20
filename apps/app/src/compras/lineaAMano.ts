import { centimos, comoHaCambiado, comoSePide, conIva, porCantidad, sinIva } from '@estook/dominio';

/**
 * Una línea de una compra apuntada a mano (0199, apartado 20).
 *
 * El precio es **lo que pone el papel**, con IVA o sin él según se diga una vez para toda la compra.
 * Se guarda siempre sin IVA, y la cuenta se hace sobre el importe de la línea: quitarle el IVA a
 * cada unidad y multiplicar se come céntimos.
 */
export interface LineaAMano {
  readonly productoId: string;
  readonly nombre: string;
  readonly formato: string | null;
  readonly factor: number;
  readonly unidadDeUso: string;
  readonly pesoVariable: boolean;
  /** El IVA de compra. Nulo donde no hay (Canarias). */
  readonly iva: number | null;
  /** Lo que había, en su unidad de uso. */
  readonly hay: number;
  /** En formatos; en lo que va a peso, en su unidad de uso. */
  readonly cantidad: number;
  /** De cada formato; en lo que va a peso, de cada kilo. Como se ha escrito. */
  readonly precio: number | null;
  /** El de la última vez con ese proveedor, por formato y sin IVA. */
  readonly antes: number | null;
  readonly lote: string;
  readonly caducaEl: string;
  readonly nota: string;
  readonly rechazada: boolean;
}

/** Lo que entra en el almacén, en su unidad de uso. */
export function loQueEntra(l: LineaAMano): number {
  if (l.rechazada) return 0;
  return Number((l.pesoVariable ? l.cantidad : l.cantidad * l.factor).toFixed(3));
}

/** De qué es el precio: «kg» en lo que va a peso, el formato en lo demás. */
export function precioDeCada(
  l: Pick<LineaAMano, 'pesoVariable' | 'formato' | 'unidadDeUso'>,
): string {
  return l.pesoVariable || l.formato === null || l.formato.trim() === ''
    ? l.unidadDeUso
    : l.formato;
}

/** «5 kg», «3 × Caja 5 kg». */
export function cuantoLlega(l: LineaAMano): string {
  return l.pesoVariable
    ? comoSePide(l.cantidad, null, 1, l.unidadDeUso)
    : comoSePide(l.cantidad, l.formato, l.factor, l.unidadDeUso);
}

/** El precio de la última vez, en lo mismo en que se está escribiendo. */
export function elDeAntes(l: LineaAMano, escritoConIva: boolean): number | null {
  if (l.antes === null) return null;
  const suyo = l.pesoVariable ? porCantidad(centimos(l.antes), 1 / l.factor) : centimos(l.antes);
  return escritoConIva && l.iva !== null ? conIva(suyo, l.iva) : suyo;
}

/** «sube un 7 %», «baja un 3 %». Nulo si es igual o no hay con qué comparar. */
export function comoCambia(
  l: LineaAMano,
  escritoConIva: boolean,
): { readonly sube: boolean; readonly frase: string } | null {
  const antes = elDeAntes(l, escritoConIva);
  if (l.precio === null || antes === null) return null;
  const cambio = comoHaCambiado(antes, l.precio);
  if (cambio.variacion === null || cambio.variacion === 0) return null;
  const cuanto = String(Number(Math.abs(cambio.variacion * 100).toFixed(1))).replace('.', ',');
  if (cuanto === '0') return null;
  const sube = cambio.variacion > 0;
  return { sube, frase: `${sube ? 'sube' : 'baja'} un ${cuanto} %` };
}

/** Lo que cobra la línea, como se ha escrito. Lo que no se acepta no se paga. */
export function loQueCobra(l: LineaAMano): number | null {
  if (l.rechazada) return 0;
  return l.precio === null ? null : porCantidad(centimos(l.precio), l.cantidad);
}

/** Lo que cobra la línea, sin IVA: lo que se guarda. */
export function loQueCobraSinIva(l: LineaAMano, escritoConIva: boolean): number | null {
  const importe = loQueCobra(l);
  if (importe === null || !escritoConIva || l.iva === null) return importe;
  return sinIva(centimos(importe), l.iva);
}

/** Lo que suma la compra y cuántas líneas van sin precio. */
export function loQueSuma(lineas: readonly LineaAMano[]): {
  readonly total: number;
  readonly sinPrecio: number;
} {
  return {
    total: lineas.reduce((s, l) => s + (loQueCobra(l) ?? 0), 0),
    sinPrecio: lineas.filter((l) => loQueCobra(l) === null).length,
  };
}

/** La línea, como la pide `recibir_albaran`. */
export function comoSeManda(l: LineaAMano, escritoConIva: boolean, conPrecios: boolean) {
  const importe = l.rechazada ? null : loQueCobraSinIva(l, escritoConIva);
  return {
    producto_id: l.productoId,
    ...(l.pesoVariable ? { cantidad: l.cantidad } : { formatos: l.cantidad }),
    ...(conPrecios && importe !== null ? { importe_centimos: importe } : {}),
    ...(l.rechazada ? { rechazada: true } : {}),
    ...(l.lote.trim() === '' ? {} : { lote: l.lote.trim() }),
    ...(l.caducaEl === '' ? {} : { caduca_el: l.caducaEl }),
    ...(l.nota.trim() === '' ? {} : { nota: l.nota.trim() }),
  };
}
