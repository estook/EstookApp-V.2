import {
  cantidad,
  comoPrecioPorUnidad,
  costeDeLinea,
  eurosPorUnidadVisible,
  milesimas,
} from './coste.ts';
import { centimos, type Centimos } from './dinero.ts';
import { diasEntre, masDias, type FechaOperativa } from './tiempo.ts';

/**
 * Compras · Precios (0199, apartado 26): qué sube, qué baja y dónde ahorrar.
 *
 * Todo se compara **por unidad de uso**, nunca por la caja: el envase cambia y el litro no. Y se dice
 * **en euros al mes, con lo que se compra de verdad**: un 19 % no dice nada si compras poco.
 */

/** Lo comprado se mira en los tres últimos meses: menos, y un pedido grande engaña. */
export const DIAS_DE_LO_COMPRADO = 90;
/** Un precio se compara con el que valía hace un mes, como lo que han cambiado los platos. */
export const DIAS_DEL_CAMBIO = 30;
/** El precio de otro proveedor que no se ve desde hace más de seis meses no cuenta como ahorro. */
export const DIAS_QUE_VALE_UN_PRECIO = 180;
/** Los meses de la gráfica. */
export const MESES_DE_LA_GRAFICA = 6;

/** Un precio de la historia de un producto con un proveedor. */
export interface PrecioApuntado {
  readonly costeMilesimas: number;
  readonly desde: FechaOperativa;
  /** Nulo: es el que vale hoy. */
  readonly hasta: FechaOperativa | null;
}

/**
 * Lo que se compra al mes, a partir de lo comprado en los últimos noventa días.
 *
 * Si el producto se compra desde hace menos, se reparte entre los días que hay; **nunca menos de un
 * mes**: una caja comprada anteayer no son quince cajas al mes.
 */
export function loQueSeCompraAlMes(comprado: number, diasQueHay: number): number {
  if (comprado <= 0) return 0;
  return (comprado * 30) / Math.min(DIAS_DE_LO_COMPRADO, Math.max(30, diasQueHay));
}

/**
 * Quita lo que se corrigió el mismo día. Quien teclea 82 y lo cambia a 8,20 en el momento no ha
 * tenido una bajada de precio: de cada día vale el último. Los trae en el orden en que se pusieron.
 */
export function sinLoCorregido<T extends PrecioApuntado>(precios: readonly T[]): T[] {
  const porDia = new Map<string, T>();
  for (const p of precios) porDia.set(p.desde, p);
  return [...porDia.values()].sort((a, b) => (a.desde < b.desde ? -1 : 1));
}

/**
 * Pone cada precio **en el día de su papel**. Un precio se guarda desde el día en que se registra; si
 * el albarán era de la semana pasada, te lo cobraron la semana pasada. Los trae en el orden en que se
 * pusieron, con el día del papel en `desde`: ninguno empieza después que el siguiente, y cada uno
 * acaba la víspera del que viene.
 */
export function enSuDia<T extends PrecioApuntado>(precios: readonly T[]): T[] {
  const puestos: T[] = [];
  let siguiente: FechaOperativa | null = null;
  for (const p of [...precios].reverse()) {
    if (siguiente === null) {
      puestos.unshift(p);
      siguiente = p.desde;
      continue;
    }
    const desde: FechaOperativa = p.desde > siguiente ? siguiente : p.desde;
    const vispera: FechaOperativa = masDias(siguiente, -1);
    puestos.unshift({
      ...p,
      desde,
      hasta: p.hasta !== null && p.hasta < vispera ? p.hasta : vispera,
    });
    siguiente = desde;
  }
  return sinLoCorregido(puestos);
}

/** El precio que valía un día. Nulo si ese día no había ninguno. */
export function precioDelDia<T extends PrecioApuntado>(
  precios: readonly T[],
  fecha: FechaOperativa,
): T | null {
  return (
    sinLoCorregido(precios)
      .filter((p) => p.desde <= fecha && (p.hasta === null || p.hasta >= fecha))
      .at(-1) ?? null
  );
}

export interface CambioDeUnPrecio {
  readonly antesMilesimas: number;
  readonly ahoraMilesimas: number;
  /** 0,19 es un 19 % más. */
  readonly variacion: number;
  /** Desde cuándo vale el de hoy. */
  readonly desde: FechaOperativa;
}

/**
 * Lo que ha cambiado un precio **frente a hace un mes**. Si entonces todavía no se le compraba, frente
 * al primero que hubo. Nulo si vale lo mismo, o si no hay con qué compararlo.
 */
export function loQueHaCambiadoElPrecio(
  precios: readonly PrecioApuntado[],
  hoy: FechaOperativa,
): CambioDeUnPrecio | null {
  const limpios = sinLoCorregido(precios);
  const ahora = limpios.findLast((p) => p.hasta === null);
  if (ahora === undefined) return null;
  const haceUnMes = masDias(hoy, -DIAS_DEL_CAMBIO);
  if (ahora.desde <= haceUnMes) return null;
  const antes = precioDelDia(limpios, haceUnMes) ?? limpios.find((p) => p.desde > haceUnMes);
  if (antes === undefined || antes === ahora || antes.costeMilesimas <= 0) return null;
  const variacion = (ahora.costeMilesimas - antes.costeMilesimas) / antes.costeMilesimas;
  if (variacion === 0) return null;
  return {
    antesMilesimas: antes.costeMilesimas,
    ahoraMilesimas: ahora.costeMilesimas,
    variacion,
    desde: ahora.desde,
  };
}

/** Lo que cuesta al mes una diferencia de precio, con su signo. Nulo si no se compra. */
export function diferenciaAlMes(
  antesMilesimas: number,
  ahoraMilesimas: number,
  alMes: number,
): Centimos | null {
  if (alMes <= 0) return null;
  const diferencia = ahoraMilesimas - antesMilesimas;
  const cuanto = costeDeLinea(milesimas(Math.abs(diferencia)), cantidad(alMes));
  return diferencia < 0 && cuanto !== 0 ? centimos(0 - cuanto) : cuanto;
}

/** «+19 %», «−4 %»; por debajo del uno, con un decimal, que «+0 %» no dice nada. */
export function comoVariacion(variacion: number): string {
  const tanto = Math.abs(variacion * 100);
  const escrito = tanto < 1 ? tanto.toFixed(1).replace('.', ',') : tanto.toFixed(0);
  return `${variacion < 0 ? '−' : '+'}${escrito} %`;
}

/** «6,90 → 8,20 €/l»: la unidad, una sola vez. */
export function comoHaPasado(
  antesMilesimas: number,
  ahoraMilesimas: number,
  unidad: string,
): string {
  const antes = comoPrecioPorUnidad(milesimas(antesMilesimas), unidad);
  const ahora = comoPrecioPorUnidad(milesimas(ahoraMilesimas), unidad);
  const [cifra, ...resto] = antes.split(' ');
  // Solo si las dos se dicen igual: lo muy barato se dice por cien, y ahí van enteras.
  return resto.join(' ') === ahora.split(' ').slice(1).join(' ')
    ? `${cifra ?? ''} → ${ahora}`
    : `${antes} → ${ahora}`;
}

/** A quién se le compra de verdad: al que más; y si no hay compras, al que tiene puesto. */
export function aQuienSeLeCompra(
  comprado: ReadonlyMap<string, number>,
  elSuyo: string | null,
): string | null {
  let quien: string | null = null;
  let cuanto = 0;
  for (const [proveedorId, suma] of comprado) {
    // Con lo mismo a dos, el que tiene puesto: así no baila de un día a otro.
    if (suma > cuanto || (suma === cuanto && suma > 0 && proveedorId === elSuyo)) {
      quien = proveedorId;
      cuanto = suma;
    }
  }
  return quien ?? elSuyo;
}

/** Si el precio de otro proveedor se ha visto hace poco: puesto, o cobrado en una compra. */
export function valeParaAhorrar(vistoEl: FechaOperativa, hoy: FechaOperativa): boolean {
  return diasEntre(vistoEl, hoy) <= DIAS_QUE_VALE_UN_PRECIO;
}

// ── Lo pactado ───────────────────────────────────────────────────────────────

export type ComoVaLoPactado = 'lo_respeta' | 'por_encima' | 'sin_cobrar' | 'acabado';

/**
 * Si te cobran lo pactado. Por la caja si es la misma; si ha cambiado de tamaño, por la unidad: una
 * garrafa de 8 l a 36 € no está «por encima» de una de 5 l a 24 €.
 */
export function comoVaLoPactado(
  pactado: {
    readonly precioCentimos: number;
    readonly factor: number;
    readonly costeMilesimas: number;
    readonly hasta: FechaOperativa | null;
  },
  cobrado: {
    readonly precioCentimos: number;
    readonly factor: number;
    readonly costeMilesimas: number;
  } | null,
  hoy: FechaOperativa,
): ComoVaLoPactado {
  if (pactado.hasta !== null && pactado.hasta < hoy) return 'acabado';
  if (cobrado === null) return 'sin_cobrar';
  const porEncima =
    cobrado.factor === pactado.factor
      ? cobrado.precioCentimos > pactado.precioCentimos
      : cobrado.costeMilesimas > pactado.costeMilesimas;
  return porEncima ? 'por_encima' : 'lo_respeta';
}

// ── La gráfica ───────────────────────────────────────────────────────────────

const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

export interface MesDeLaGrafica {
  /** «dic» */
  readonly nombre: string;
  /** El día del que se dice el precio: el último del mes, y del mes en que se está, hoy. */
  readonly dia: FechaOperativa;
}

/** Los seis últimos meses, del más viejo al de ahora. */
export function losMesesDeLaGrafica(hoy: FechaOperativa): MesDeLaGrafica[] {
  const meses: MesDeLaGrafica[] = [];
  let dia = hoy;
  for (let i = 0; i < MESES_DE_LA_GRAFICA; i++) {
    meses.unshift({ nombre: MESES_CORTOS[Number(dia.slice(5, 7)) - 1] ?? '', dia });
    // El último día del mes de antes: el día uno de este, menos uno.
    dia = masDias(dia, -Number(dia.slice(8, 10)));
  }
  return meses;
}

/** Lo que costaba cada mes, en euros por la unidad que se lee (€/kg, €/l). Nulo si no se compraba. */
export function preciosPorMes(
  precios: readonly PrecioApuntado[],
  meses: readonly MesDeLaGrafica[],
  unidad: string,
): (number | null)[] {
  return meses.map((mes) => {
    const valia = precioDelDia(precios, mes.dia);
    if (valia === null) return null;
    // Sin la cola de decimales de la división: 13,9 y no 13,899999.
    return Number(eurosPorUnidadVisible(milesimas(valia.costeMilesimas), unidad).euros.toFixed(4));
  });
}
