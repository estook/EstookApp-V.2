/**
 * **Lo que te queda** (0242, Negocio › Resumen y Dinero): de lo vendido, a dónde va cada euro. Todo sin IVA, en
 * céntimos y **antes de impuestos**: Estook no los calcula.
 *
 * Aquí, sin base ni red, están las cuentas; el servidor lee y suma. Las fechas son jornadas del local.
 */
import { alCentimo } from './lo-que-se-vende.ts';

export const PARTES_DEL_DINERO = ['genero', 'merma', 'personal', 'plataformas', 'fijos'] as const;
export type ParteDelDinero = (typeof PARTES_DEL_DINERO)[number];

export const NOMBRE_DE_LA_PARTE: Readonly<Record<ParteDelDinero, string>> = {
  genero: 'Género',
  merma: 'Mermas',
  personal: 'Personal',
  plataformas: 'Uber Eats y Glovo',
  fijos: 'Gastos fijos',
};

const UN_DIA = 86_400_000;
const comoFecha = (dia: string) => Date.parse(`${dia}T00:00:00Z`);
const masDias = (dia: string, dias: number) =>
  new Date(comoFecha(dia) + dias * UN_DIA).toISOString().slice(0, 10);

/** Cuántos días tiene el mes de una fecha. */
export function diasDelMes(dia: string): number {
  const [ano, mes] = dia.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

// ── Los gastos fijos ─────────────────────────────────────────────────────────

/** Lo que se paga cada mes, se venda o no. Un gasto puede tener varias cifras, cada una con sus fechas. */
export interface UnGastoFijo {
  readonly gastoId: string;
  readonly nombre: string;
  /** Al mes, sin IVA. */
  readonly centimos: number;
  /** Nulo: desde siempre. */
  readonly desde: string | null;
  /** El último día que cuenta. Nulo: sigue. */
  readonly hasta: string | null;
}

/**
 * Los gastos fijos de unos días: cada uno, lo de su mes entre los días que tiene. Un mes entero suma lo que se
 * puso, tenga 28 o 31.
 */
export function losGastosFijosDe(gastos: readonly UnGastoFijo[], dias: readonly string[]): number {
  let suma = 0;
  for (const dia of dias) {
    let alMes = 0;
    for (const g of gastos) {
      if ((g.desde === null || g.desde <= dia) && (g.hasta === null || g.hasta >= dia)) {
        alMes += g.centimos;
      }
    }
    if (alMes > 0) suma += alMes / diasDelMes(dia);
  }
  return alCentimo(suma);
}

export interface UnGastoEscrito {
  /** Nulo: es nuevo. */
  readonly gastoId: string | null;
  readonly nombre: string;
  readonly centimos: number;
}

export interface UnGastoGuardado extends UnGastoFijo {
  readonly id: string;
  /** El día en que se puso. */
  readonly puestoEl: string;
}

export interface LoQueCambiaEnLosGastos {
  readonly corregir: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly centimos: number;
  }[];
  /** El de antes acaba el último día del mes pasado y empieza el nuevo. */
  readonly cambiar: readonly {
    readonly id: string;
    readonly gastoId: string;
    readonly nombre: string;
    readonly centimos: number;
  }[];
  readonly cerrar: readonly string[];
  readonly borrar: readonly string[];
  readonly poner: readonly { readonly nombre: string; readonly centimos: number }[];
  /** El último día de lo de antes, y el primero de lo nuevo. */
  readonly hasta: string;
  readonly desde: string;
}

/**
 * Qué se hace con cada gasto al guardar la lista. **Lo de los meses pasados no cambia**: si el alquiler sube,
 * cuenta desde el día uno de este mes. Lo que se puso este mismo mes se corrige sin más: es que se escribió mal.
 */
export function loQueCambiaEnLosGastos(
  guardados: readonly UnGastoGuardado[],
  escritos: readonly UnGastoEscrito[],
  hoy: string,
): LoQueCambiaEnLosGastos {
  const desde = `${hoy.slice(0, 7)}-01`;
  const enMarcha = guardados.filter((g) => g.hasta === null);
  const deEsteMes = (g: UnGastoGuardado) => g.puestoEl >= desde;
  const siguen = new Map(
    escritos.flatMap((e) => (e.gastoId === null ? [] : [[e.gastoId, e] as const])),
  );
  const seVan = enMarcha.filter((g) => !siguen.has(g.gastoId));
  const cambian = enMarcha.flatMap((g) => {
    const e = siguen.get(g.gastoId);
    return e === undefined || (e.nombre === g.nombre && e.centimos === g.centimos)
      ? []
      : [{ g, e }];
  });
  // El nombre se corrige siempre: que «Luz» pase a «Luz y gas» no es otro gasto.
  const seCorrige = ({ g, e }: (typeof cambian)[number]) =>
    e.centimos === g.centimos || deEsteMes(g);
  return {
    corregir: cambian
      .filter(seCorrige)
      .map(({ g, e }) => ({ id: g.id, nombre: e.nombre, centimos: e.centimos })),
    cambiar: cambian
      .filter((c) => !seCorrige(c))
      .map(({ g, e }) => ({
        id: g.id,
        gastoId: g.gastoId,
        nombre: e.nombre,
        centimos: e.centimos,
      })),
    cerrar: seVan.filter((g) => !deEsteMes(g)).map((g) => g.id),
    borrar: seVan.filter(deEsteMes).map((g) => g.id),
    poner: escritos
      .filter((e) => e.gastoId === null)
      .map((e) => ({ nombre: e.nombre, centimos: e.centimos })),
    hasta: masDias(desde, -1),
    desde,
  };
}

// ── Qué días cuentan ─────────────────────────────────────────────────────────

export interface UnDiaParaContar {
  readonly dia: string;
  /** Si se sabe lo que se vendió: por las mesas de Estook TPV o por su cierre de caja. */
  readonly seSabe: boolean;
  readonly conTpv: boolean;
}

export interface LosDiasQueCuentan {
  readonly cuentan: ReadonlySet<string>;
  /** Los que se abrió y no se sabe lo que se vendió: les falta el cierre de caja. */
  readonly faltan: readonly string[];
}

const SEMANAS_PARA_SABER_SI_SE_ABRE = 4;

/**
 * **De qué días se suman los gastos.** De todos los que han pasado desde el primero con ventas: un martes
 * cerrado también paga el alquiler. Solo se dejan fuera los que les falta el cierre de caja, porque contar su
 * género y su personal sin sus ventas diría que se ha perdido dinero.
 *
 * Con Estook TPV, un día sin ventas es que no se abrió. Sin él, se mira si ese día de la semana se suele abrir.
 */
export function losDiasQueCuentan(
  dias: readonly UnDiaParaContar[],
  hoy: string,
  primerDia: string | null,
): LosDiasQueCuentan {
  if (primerDia === null) return { cuentan: new Set(), faltan: [] };
  const seSaben = new Set(dias.filter((d) => d.seSabe).map((d) => d.dia));
  const primeroConTpv = dias.find((d) => d.conTpv)?.dia ?? null;
  const cuentan = new Set<string>();
  const faltan: string[] = [];
  for (const { dia, seSabe } of dias) {
    if (dia < primerDia || dia > hoy) continue;
    if (seSabe || (primeroConTpv !== null && dia >= primeroConTpv)) {
      cuentan.add(dia);
      continue;
    }
    const seSueleAbrir = Array.from({ length: SEMANAS_PARA_SABER_SI_SE_ABRE }, (_, i) =>
      masDias(dia, -7 * (i + 1)),
    ).some((d) => seSaben.has(d));
    if (dia === hoy) continue;
    if (seSueleAbrir) faltan.push(dia);
    else cuentan.add(dia);
  }
  return { cuentan, faltan };
}

// ── Lo que queda ─────────────────────────────────────────────────────────────

/** Lo de un periodo. Una parte nula es que su puesto no la ve, o que no se ha puesto (los gastos fijos). */
export interface ElDineroDeUnPeriodo {
  readonly vendido: number;
  readonly caja: number;
  readonly uber: number;
  readonly glovo: number;
  readonly genero: number | null;
  readonly merma: number | null;
  readonly personal: number | null;
  readonly plataformas: number;
  readonly fijos: number | null;
}

/**
 * Lo que queda después de todo. Nulo si falta por ver el género, las mermas o el personal; **y si se ha vendido
 * y no hay ni un coste apuntado** (ni escandallos, ni sueldos, ni gastos fijos): «te quedan 100 € de cada 100»
 * no es una cuenta, es que falta todo.
 */
export function loQueQueda(d: ElDineroDeUnPeriodo): number | null {
  if (d.genero === null || d.merma === null || d.personal === null) return null;
  if (d.vendido > 0 && d.genero === 0 && d.personal === 0 && (d.fijos ?? 0) === 0) return null;
  return d.vendido - d.genero - d.merma - d.personal - d.plataformas - (d.fijos ?? 0);
}

/** De cada euro vendido, lo que se va con la venta: género, mermas y plataformas. En fracción. */
function loQueSeVaConLaVenta(d: ElDineroDeUnPeriodo): number | null {
  if (d.vendido <= 0 || d.genero === null || d.merma === null) return null;
  const parte = (d.genero + d.merma + d.plataformas) / d.vendido;
  return parte < 1 ? Math.max(0, parte) : null;
}

/**
 * **Lo que hay que vender** para pagar unos costes que no cambian con la venta (el personal y los gastos fijos):
 * entre lo que deja cada euro después de su género. Nulo si aún no se ha vendido nada o se vende por debajo de
 * lo que cuesta: entonces no hay cifra que lo cubra.
 */
export function loQueHayQueVender(d: ElDineroDeUnPeriodo, costes: number): number | null {
  const seVa = loQueSeVaConLaVenta(d);
  return seVa === null ? null : alCentimo(costes / (1 - seVa));
}

/** El primer día en que lo vendido llega a una cifra. Nulo si no ha llegado. */
export function elDiaQueSeCubre(
  dias: readonly { readonly dia: string; readonly ventas: number }[],
  cifra: number,
): string | null {
  let suma = 0;
  for (const d of dias) {
    suma += d.ventas;
    if (suma >= cifra) return d.dia;
  }
  return null;
}

// ── A este ritmo ─────────────────────────────────────────────────────────────

/** Con menos días vendidos, el ritmo no dice nada todavía. */
export const DIAS_PARA_VER_EL_RITMO = 5;

export interface UnDiaDelRitmo {
  readonly dia: string;
  /** Nulo si no se abrió o no ha llegado. */
  readonly ventas: number | null;
  /** Lo normal en uno como él. Nulo si ese día se cierra. */
  readonly normal: number | null;
}

/**
 * **En cuánto acabará el mes a este ritmo**: lo vendido, más lo normal de cada día que queda, subido o bajado lo
 * que va el mes frente a lo normal. Así un domingo cerrado no cuenta y un diciembre fuerte se nota.
 */
export function aEsteRitmo(dias: readonly UnDiaDelRitmo[], hoy: string): number | null {
  const pasados = dias.filter(
    (d): d is UnDiaDelRitmo & { ventas: number; normal: number } =>
      d.dia < hoy && d.ventas !== null && d.normal !== null && d.normal > 0,
  );
  if (pasados.length < DIAS_PARA_VER_EL_RITMO) return null;
  const van = pasados.reduce((s, d) => s + d.ventas, 0) / pasados.reduce((s, d) => s + d.normal, 0);
  return alCentimo(
    dias.reduce((s, d) => {
      if (d.dia < hoy) return s + (d.ventas ?? 0);
      const suyo = (d.normal ?? 0) * van;
      // Lo de hoy, a medias: o lo que lleva, o lo que le toca, lo que sea más.
      return s + Math.max(d.ventas ?? 0, suyo);
    }, 0),
  );
}

// ── Las horas fuertes ────────────────────────────────────────────────────────

export interface LasHorasFuertes {
  /** Las que tienen ventas, en su orden: de la mañana a la madrugada. */
  readonly horas: readonly number[];
  readonly dias: readonly {
    /** De 1, el lunes, a 7. */
    readonly dia: number;
    /** De media en cada hora, sin IVA. Lo mismo de largo que `horas`. */
    readonly ventas: readonly number[];
  }[];
}

const CUARTOS = 96;

/**
 * **Lo que se vende de media en cada hora** de cada día de la semana, de los cuartos de hora guardados. Entre las
 * veces que se abrió ese día: dos lunes flojos no parecen uno bueno.
 */
export function lasHorasFuertes(
  corte: string,
  dias: readonly { readonly dia: string; readonly cuartos: readonly number[] }[],
): LasHorasFuertes {
  const [h = 0, m = 0] = corte.split(':').map(Number);
  const laHora = (cuarto: number) => Math.floor(((h * 60 + m + cuarto * 15) % 1440) / 60);
  const enOrden: number[] = [];
  for (let c = 0; c < CUARTOS; c += 1) {
    const hora = laHora(c);
    if (!enOrden.includes(hora)) enOrden.push(hora);
  }
  const porDia = new Map<number, { veces: number; horas: Map<number, number> }>();
  for (const { dia, cuartos } of dias) {
    if (cuartos.every((v) => v <= 0)) continue;
    const semana = ((new Date(comoFecha(dia)).getUTCDay() + 6) % 7) + 1;
    const suyo = porDia.get(semana) ?? { veces: 0, horas: new Map<number, number>() };
    porDia.set(semana, suyo);
    suyo.veces += 1;
    cuartos.forEach((v, c) => {
      const hora = laHora(c);
      suyo.horas.set(hora, (suyo.horas.get(hora) ?? 0) + v);
    });
  }
  const media = (d: { veces: number; horas: ReadonlyMap<number, number> }, hora: number) =>
    alCentimo(Math.max(0, d.horas.get(hora) ?? 0) / d.veces);
  const total = [...porDia.values()].reduce(
    (s, d) => s + enOrden.reduce((x, hora) => x + media(d, hora), 0),
    0,
  );
  // Un café suelto a las cinco no merece una columna: cada hora, al menos uno de cada doscientos euros.
  const horas = enOrden.filter(
    (hora) => [...porDia.values()].reduce((s, d) => s + media(d, hora), 0) * 200 >= total,
  );
  return {
    horas: total <= 0 ? [] : horas,
    dias: [...porDia]
      .sort(([a], [b]) => a - b)
      .map(([dia, d]) => ({ dia, ventas: horas.map((hora) => media(d, hora)) })),
  };
}

// ── A cuánto habría que venderlo ─────────────────────────────────────────────

/** De lo que se cobra sin IVA, hasta cuánto se puede ir en género antes de avisar. */
export const MUCHO_FOOD_COST = 40;

/**
 * **A cuánto habría que tener un plato en la carta** para que deje una cantidad, o para que el género no pase del
 * 40 %. Con IVA, que es como se lee en la carta, y subido al medio euro: nadie pone 21,37 €.
 */
export function elPrecioQueHaceFalta(
  coste: number,
  para: { readonly deje: number } | 'food_cost',
  iva: number,
): number {
  const sinIva = para === 'food_cost' ? coste / (MUCHO_FOOD_COST / 100) : coste + para.deje;
  const conIva = sinIva * (1 + iva);
  const MEDIO_EURO = 50;
  return Math.ceil((conIva - 0.5) / MEDIO_EURO) * MEDIO_EURO;
}
