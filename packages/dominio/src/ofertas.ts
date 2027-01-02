import { centimos, porFraccion } from './dinero.ts';
import { enMinuscula } from './facturacion.ts';
import type { CodigoDePlan } from './registro.ts';
import {
  laCuota,
  laCuotaDe,
  losDeCadaPlan,
  type Intervalo,
  type LoQuePaga,
} from './suscripcion.ts';
import { comoCodigoDeVendedor } from './vendedores.ts';

/**
 * Las ofertas (0245, apartado 4; decisión 0247): lo que da el código de un vendedor y el descuento
 * general. Son **la misma cosa** —unos meses, un tanto por ciento en cada plan y, si acaso, unos días
 * gratis—, así que los precios de la web, de la app y del admin salen todos de aquí.
 *
 * **Los meses son del cliente y cuentan desde su primer cobro**: con días gratis delante, el mes 1 es el
 * del primer cobro. Al cambiar de plan sigue en el mismo mes, con el tanto por ciento de su plan nuevo.
 */

/** Los que se venden. La Pausa no: su precio ya es el de estar parado. */
export const PLANES_CON_OFERTA = ['gestion', 'esencial', 'pro', 'pay'] as const;
export type PlanConOferta = (typeof PLANES_CON_OFERTA)[number];

/** Cuánto menos paga cada plan, en tanto por ciento. */
export type MenosPorPlan = Readonly<Record<PlanConOferta, number>>;

/** Un escalón: cuántos meses dura y cuánto menos se paga. Sin fin, `null`: solo el último. */
export interface EscalonDeOferta {
  readonly meses: number | null;
  readonly menos: MenosPorPlan;
}

/** Los cuatro tipos de código. */
export const TIPOS_DE_CODIGO = ['sin', 'fijo', 'escalonado', 'dias'] as const;
export type TipoDeCodigo = (typeof TIPOS_DE_CODIGO)[number];

export interface Oferta {
  readonly tipo: TipoDeCodigo;
  /** Vacío: no descuenta nada. Acabados los escalones, el precio normal. */
  readonly escalones: readonly EscalonDeOferta[];
  /** Los días gratis de antes del primer cobro. Nulo: los que haya para todos. */
  readonly dias: number | null;
}

/** El descuento para todos, como se enciende en el admin. */
export interface DescuentoGeneral {
  readonly porcentaje: number;
  /** Nulo: para siempre. */
  readonly meses: number | null;
  readonly planes: readonly PlanConOferta[];
  /** El último día que se ofrece, `AAAA-MM-DD`. Nulo: hasta que se apague. */
  readonly hasta: string | null;
}

export const ESCALONES_COMO_MUCHO = 10;
export const MESES_COMO_MUCHO = 120;
export const DIAS_GRATIS_COMO_MUCHO = 90;
/** De medio en medio punto: 12,5 % vale y 12,3 % no. */
export const PASO_DEL_DESCUENTO = 0.5;

export function loMismoEnTodos(menos: number): MenosPorPlan {
  return { gestion: menos, esencial: menos, pro: menos, pay: menos };
}

export function esPorcentajeDeOferta(n: number): boolean {
  return n >= 0 && n <= 100 && Number.isInteger(n / PASO_DEL_DESCUENTO);
}

/** Por qué no vale, en una frase para quien la escribe. Nulo: vale. */
export function porQueNoValeLaOferta(o: Oferta): string | null {
  const { tipo, escalones, dias } = o;
  if (dias !== null && (!Number.isInteger(dias) || dias < 1 || dias > DIAS_GRATIS_COMO_MUCHO)) {
    return `Los días gratis van de 1 a ${String(DIAS_GRATIS_COMO_MUCHO)}.`;
  }
  if (tipo === 'sin') {
    return escalones.length === 0 && dias === null ? null : 'Un código sin descuento no da nada.';
  }
  if (tipo === 'dias') {
    if (escalones.length > 0) return 'Un código de días gratis no lleva descuento.';
    return dias === null ? 'Escribe cuántos días gratis da.' : null;
  }
  if (escalones.length === 0) return 'Escribe cuánto descuenta.';
  if (tipo === 'fijo' && escalones.length > 1) return 'Un descuento fijo no lleva escalones.';
  if (escalones.length > ESCALONES_COMO_MUCHO) {
    return `Son ${String(ESCALONES_COMO_MUCHO)} escalones como mucho.`;
  }
  for (const [i, e] of escalones.entries()) {
    if (e.meses === null) {
      if (i < escalones.length - 1) return 'Solo el último escalón puede ser para siempre.';
    } else if (!Number.isInteger(e.meses) || e.meses < 1 || e.meses > MESES_COMO_MUCHO) {
      return `Los meses van de 1 a ${String(MESES_COMO_MUCHO)}.`;
    }
    if (!PLANES_CON_OFERTA.every((p) => esPorcentajeDeOferta(e.menos[p]))) {
      return 'El descuento va de 0 a 100, de medio en medio punto.';
    }
  }
  return escalones.some((e) => PLANES_CON_OFERTA.some((p) => e.menos[p] > 0))
    ? null
    : 'Escribe cuánto descuenta. Para no descontar nada, elige «Sin descuento».';
}

/** El descuento general, con la misma forma que el de un código. */
export function losEscalonesDelGeneral(g: DescuentoGeneral): readonly EscalonDeOferta[] {
  const de = (p: PlanConOferta) => (g.planes.includes(p) ? g.porcentaje : 0);
  return [
    {
      meses: g.meses,
      menos: {
        gestion: de('gestion'),
        esencial: de('esencial'),
        pro: de('pro'),
        pay: de('pay'),
      },
    },
  ];
}

// ── Lo que toca en cada mes ──────────────────────────────────────────────────

/** Unos meses seguidos de un plan con el mismo descuento. `a` nulo: desde ahí, siempre. */
export interface TramoDelPlan {
  readonly de: number;
  readonly a: number | null;
  readonly menos: number;
}

const esConOferta = (plan: CodigoDePlan): plan is PlanConOferta =>
  (PLANES_CON_OFERTA as readonly string[]).includes(plan);

/** Los escalones vistos desde un plan, con el precio normal al final y sin dos iguales seguidos. */
export function losTramosDelPlan(
  escalones: readonly EscalonDeOferta[],
  plan: CodigoDePlan,
): readonly [TramoDelPlan, ...TramoDelPlan[]] {
  const tramos: TramoDelPlan[] = [];
  const poner = (de: number, a: number | null, menos: number) => {
    const ultimo = tramos.at(-1);
    if (ultimo?.menos === menos) tramos[tramos.length - 1] = { de: ultimo.de, a, menos };
    else tramos.push({ de, a, menos });
  };
  let de = 1;
  for (const e of esConOferta(plan) ? escalones : []) {
    const menos = esConOferta(plan) ? e.menos[plan] : 0;
    if (e.meses === null) {
      poner(de, null, menos);
      break;
    }
    poner(de, de + e.meses - 1, menos);
    de += e.meses;
  }
  if (tramos.at(-1)?.a !== null) poner(de, null, 0);
  return tramos as unknown as readonly [TramoDelPlan, ...TramoDelPlan[]];
}

/** El tanto por ciento de su mes `mes`, contado desde el primer cobro. */
export function loQueDescuentaElMes(
  escalones: readonly EscalonDeOferta[],
  plan: CodigoDePlan,
  mes: number,
): number {
  return losTramosDelPlan(escalones, plan).find((t) => t.a === null || mes <= t.a)?.menos ?? 0;
}

/**
 * Si vale **pagando al año**: solo los descuentos por años enteros y los de siempre. Uno de tres meses
 * rebajaría el año entero (0245).
 */
export function valeAlAno(escalones: readonly EscalonDeOferta[], plan: CodigoDePlan): boolean {
  return losTramosDelPlan(escalones, plan).every((t) => (t.de - 1) % 12 === 0);
}

/**
 * El tanto por ciento de **un cobro**: el del mes en que cae, o el del año que empieza en ese mes. Quien
 * pasa a pagar al año a mitad de un escalón paga la media de los doce meses que cubre ese cobro.
 */
export function loQueDescuentaElCobro(
  escalones: readonly EscalonDeOferta[],
  de: { readonly plan: CodigoDePlan; readonly intervalo: Intervalo },
  mes: number,
): number {
  if (de.intervalo === 'mes') return loQueDescuentaElMes(escalones, de.plan, mes);
  if (!valeAlAno(escalones, de.plan)) return 0;
  let suma = 0;
  for (let k = 0; k < 12; k += 1) suma += loQueDescuentaElMes(escalones, de.plan, mes + k);
  return Math.trunc((suma / 12) * 100 + 0.5) / 100;
}

/**
 * El de un cobro con **cada local en su plan** (0286). Stripe rebaja la factura entera con un solo cupón, y la
 * oferta puede ser distinta en cada plan: va el tanto por ciento que deja justo lo mismo.
 */
export function loQueDescuentaATodos(
  escalones: readonly EscalonDeOferta[],
  de: LoQuePaga,
  mes: number,
): number {
  const { intervalo } = de;
  const cada = losDeCadaPlan(de).map(({ plan, locales }) => ({
    cuesta: (laCuota(plan, intervalo, 1) ?? 0) * locales,
    menos: loQueDescuentaElCobro(escalones, { plan, intervalo }, mes),
  }));
  const [primero] = cada;
  if (primero === undefined) return 0;
  if (cada.every((c) => c.menos === primero.menos)) return primero.menos;
  const todo = cada.reduce((suma, c) => suma + c.cuesta, 0);
  const menos = cada.reduce((suma, c) => suma + c.cuesta * c.menos, 0);
  return Math.trunc((menos / todo) * 100 + 0.5) / 100;
}

/**
 * En qué mes está un cliente un día, contado desde su primer cobro, que es el mes 1. Un cobro del 31 cae
 * el 28 o el 30 en los meses cortos, y ese día ya empieza el mes.
 */
export function elMesDelCliente(primerCobro: Date, dia: Date): number {
  const meses =
    (dia.getUTCFullYear() - primerCobro.getUTCFullYear()) * 12 +
    dia.getUTCMonth() -
    primerCobro.getUTCMonth();
  const ultimo = new Date(Date.UTC(dia.getUTCFullYear(), dia.getUTCMonth() + 1, 0)).getUTCDate();
  const cumplido = dia.getUTCDate() >= Math.min(primerCobro.getUTCDate(), ultimo);
  return Math.max(1, meses + (cumplido ? 1 : 0));
}

/** Lo que le queda de su oferta desde ese mes: los mismos escalones, con los meses ya pasados fuera. */
export function loQueLeQueda(
  escalones: readonly EscalonDeOferta[],
  mes: number,
): readonly EscalonDeOferta[] {
  let pasados = mes - 1;
  const quedan: EscalonDeOferta[] = [];
  for (const e of escalones) {
    if (e.meses === null) quedan.push(e);
    else if (e.meses > pasados) {
      quedan.push({ ...e, meses: e.meses - pasados });
      pasados = 0;
    } else pasados -= e.meses;
  }
  return quedan;
}

// ── El precio ────────────────────────────────────────────────────────────────

/** Un importe con su descuento, en céntimos. */
export function conSuDescuento(importe: number, menos: number): number {
  return menos <= 0
    ? importe
    : importe - porFraccion(centimos(importe), Math.min(100, menos) / 100);
}

export interface PrecioConOferta {
  /** Lo que se paga al empezar, en céntimos. */
  readonly precio: number;
  /** El normal, para tacharlo. Nulo si no hay descuento. */
  readonly antes: number | null;
  /** Cuántos meses dura ese precio. Nulo: siempre. */
  readonly meses: number | null;
  /** Los precios que vienen después, en orden. */
  readonly despues: readonly number[];
}

/** Lo que se paga con una oferta, pagando al mes o al año, y lo que viene después. */
export function elPrecioConOferta(
  escalones: readonly EscalonDeOferta[],
  plan: CodigoDePlan,
  intervalo: Intervalo,
  normal: number,
): PrecioConOferta {
  const tramos = losTramosDelPlan(escalones, plan);
  const [primero, ...siguen] = tramos;
  if (tramos.every((t) => t.menos === 0) || (intervalo === 'ano' && !valeAlAno(escalones, plan))) {
    return { precio: normal, antes: null, meses: null, despues: [] };
  }
  return {
    precio: conSuDescuento(normal, primero.menos),
    antes: primero.menos > 0 ? normal : null,
    meses: primero.a,
    despues: siguen.map((t) => conSuDescuento(normal, t.menos)),
  };
}

/**
 * Lo mismo con **cada local en su plan** (0286): cada tramo lleva el tanto por ciento que le toca a toda la
 * factura, que es como lo cobra Stripe.
 */
export function elPrecioDeTodosConOferta(
  escalones: readonly EscalonDeOferta[],
  paga: LoQuePaga,
): PrecioConOferta {
  const { plan, intervalo } = paga;
  const normal = laCuotaDe(paga) ?? 0;
  if (paga.porPlan == null || plan === 'pausa') {
    return elPrecioConOferta(escalones, plan, intervalo, normal);
  }
  const deTodos = escalones.map((e) => ({
    ...e,
    menos: { ...e.menos, [plan]: loQueDescuentaATodos([{ ...e, meses: null }], paga, 1) },
  }));
  return elPrecioConOferta(deTodos, plan, intervalo, normal);
}

// ── Dicho en palabras ────────────────────────────────────────────────────────

/** «20 %», «12,5 %». */
export function elPorcentajeEnLetra(n: number): string {
  return `${String(n).replace('.', ',')} %`;
}

/** «para siempre», «el primer mes», «los 12 primeros meses»; al año, «el primer año». */
export function duranteEnLetra(meses: number | null, intervalo: Intervalo = 'mes'): string {
  if (meses === null) return 'para siempre';
  const [cuantos, uno, varios] =
    intervalo === 'ano' && meses % 12 === 0 ? [meses / 12, 'año', 'años'] : [meses, 'mes', 'meses'];
  return cuantos === 1 ? `el primer ${uno}` : `los ${String(cuantos)} primeros ${varios}`;
}

/** «Siempre», «Mes 1», «Meses 1 a 12», «Desde el mes 13». */
export function elTramoEnLetra(t: Pick<TramoDelPlan, 'de' | 'a'>): string {
  if (t.a === null) return t.de === 1 ? 'Siempre' : `Desde el mes ${String(t.de)}`;
  return t.de === t.a ? `Mes ${String(t.de)}` : `Meses ${String(t.de)} a ${String(t.a)}`;
}

const NOMBRE: Readonly<Record<PlanConOferta, string>> = {
  gestion: 'Gestión',
  esencial: 'Esencial',
  pro: 'Pro',
  pay: 'Pay',
};

const lista = (l: readonly string[]) =>
  l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1) ?? ''}`;
const enMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * El tanto por ciento de un escalón si es uno solo: el mismo en todos los planes, o el mismo en los que
 * descuentan. Nulo si cada plan lleva el suyo.
 */
function elUnico(menos: MenosPorPlan): { cuanto: number; en: readonly PlanConOferta[] } | null {
  const con = PLANES_CON_OFERTA.filter((p) => menos[p] > 0);
  const [primero] = con;
  if (primero === undefined) return { cuanto: 0, en: PLANES_CON_OFERTA };
  const cuanto = menos[primero];
  return con.every((p) => menos[p] === cuanto) ? { cuanto, en: con } : null;
}

function elDescuentoDicho(escalones: readonly EscalonDeOferta[]): string {
  const [primero, ...siguen] = escalones;
  if (primero === undefined) return '';
  const dichos = escalones.map((e) => elUnico(e.menos));
  const suyo = dichos[0] ?? null;
  const losMismos = dichos.every(
    (d) => d !== null && (d.cuanto === 0 || d.en.length === suyo?.en.length),
  );
  const { meses } = primero;
  if (siguen.length === 0) {
    if (suyo === null) return `Un descuento según el plan, ${duranteEnLetra(meses)}`;
    const en =
      suyo.en.length === PLANES_CON_OFERTA.length
        ? ''
        : `, en ${lista(suyo.en.map((p) => NOMBRE[p]))}`;
    if (suyo.cuanto >= 100) {
      return meses === null
        ? `Gratis para siempre${en}`
        : `${enMayuscula(duranteEnLetra(meses))}, gratis${en}`;
    }
    return `${elPorcentajeEnLetra(suyo.cuanto)} menos ${duranteEnLetra(meses)}${en}`;
  }
  if (suyo === null || !losMismos || suyo.en.length !== PLANES_CON_OFERTA.length) {
    return 'Un descuento que va bajando, según el plan';
  }
  const resto = siguen.map((_, i) => dichos[i + 1]?.cuanto ?? 0);
  const con = resto.filter((n) => n > 0).map(elPorcentajeEnLetra);
  // Se queda en algo para siempre, o acaba en el precio normal.
  const seQueda = escalones.at(-1)?.meses === null && (resto.at(-1) ?? 0) > 0;
  const despues =
    con.length === 0
      ? 'el precio normal'
      : `${lista(con)}${seQueda ? '' : ', hasta el precio normal'}`;
  return `${elPorcentajeEnLetra(suyo.cuanto)} menos ${duranteEnLetra(meses)}, y después ${despues}`;
}

/**
 * Lo que da una oferta, en una frase: «20 % menos el primer mes», «30 días gratis», «15 días gratis, y
 * después 20 % menos el primer mes», «20 % menos los 12 primeros meses, y después 15 %, 10 % y 5 %».
 */
export function laOfertaEnPalabras(o: Oferta): string {
  if (o.tipo === 'sin') return 'Sin descuento';
  const dias =
    o.dias === null ? '' : `${String(o.dias)} ${o.dias === 1 ? 'día gratis' : 'días gratis'}`;
  const menos = elDescuentoDicho(o.escalones);
  if (dias === '') return menos;
  return menos === '' ? dias : `${dias}, y después ${enMinuscula(menos)}`;
}

/** Lo que lee el restaurante de su código. Uno sin descuento no promete nada (0245). */
export function loQueLeDaSuCodigo(o: Oferta): string {
  return o.tipo === 'sin' ? 'Código de vendedor apuntado' : laOfertaEnPalabras(o);
}

/** Un importe con sus decimales solo si los tiene: «69», «55,20». */
export function elPrecioEnLetra(importe: number): string {
  return (importe / 100).toLocaleString('es-ES', {
    minimumFractionDigits: importe % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

/** La línea de debajo de un precio: cuánto dura y qué viene después. */
export function laNotaDelPrecio(
  p: PrecioConOferta,
  intervalo: Intervalo,
  dias: number | null,
): string {
  const gratis =
    dias === null ? '' : `${String(dias)} ${dias === 1 ? 'día gratis' : 'días gratis'}`;
  if (p.antes === null) return gratis === '' ? '' : `${gratis}. Después, este precio`;
  const [luego] = p.despues;
  const ultimo = p.despues.length > 1 ? p.despues.at(-1) : undefined;
  const nota =
    luego === undefined
      ? 'Para siempre, más IVA'
      : `${enMayuscula(duranteEnLetra(p.meses, intervalo))}. Después, ${elPrecioEnLetra(luego)} €${
          ultimo === undefined ? '' : `, y al final ${elPrecioEnLetra(ultimo)} €`
        }`;
  return gratis === '' ? nota : `${gratis} antes. ${nota}`;
}

// ── El nombre que se propone para un código ──────────────────────────────────

/** El nombre de pila en letras de código: «Íñigo Sáez» es `INIGO`. */
export function laRaizDelCodigo(nombre: string): string {
  const letras = (nombre.trim().split(/\s+/)[0] ?? '')
    .normalize('NFD')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase();
  // La base pide tres letras: «Jo» da `JO-1`.
  return letras.length === 0 ? 'VENDEDOR' : letras.length < 3 ? `${letras}-1` : letras.slice(0, 20);
}

/**
 * Cómo se llamaría un código nuevo: `MARTA`, `MARTA20-1M`, `MARTA5-SIEMPRE`, `MARTA-30DIAS`. Si ya existe
 * o existió, con un número detrás: un código no se repite nunca.
 */
export function elCodigoQueSePropone(
  nombre: string,
  o: Oferta,
  existe: (codigo: string) => boolean,
): string {
  const raiz = laRaizDelCodigo(nombre);
  const [primero] = o.escalones;
  const cuanto = primero === undefined ? '' : String(primero.menos.pro).replace('.', '');
  const cola =
    o.tipo === 'sin'
      ? ''
      : o.tipo === 'dias'
        ? `-${String(o.dias ?? 0)}DIAS`
        : o.tipo === 'escalonado'
          ? '-ESCALONADO'
          : `${cuanto}-${
              o.dias !== null
                ? `${String(o.dias)}DIAS`
                : primero?.meses == null
                  ? 'SIEMPRE'
                  : `${String(primero.meses)}M`
            }`;
  const base = `${raiz.slice(0, 20 - cola.length)}${cola}`;
  for (let k = 1; k < 1000; k += 1) {
    const detras = k === 1 ? '' : `-${String(k)}`;
    const codigo = `${base.slice(0, 20 - detras.length).replace(/-+$/, '')}${detras}`;
    if (comoCodigoDeVendedor(codigo) !== null && !existe(codigo)) return codigo;
  }
  return base;
}

// ── Lo que llega por la red ──────────────────────────────────────────────────

/**
 * Los escalones guardados o recibidos, comprobados. Lo que no tenga su forma no descuenta nada: un dato
 * raro nunca puede acabar en un cobro.
 */
export function comoEscalones(cosa: unknown): readonly EscalonDeOferta[] {
  if (!Array.isArray(cosa)) return [];
  const escalones: EscalonDeOferta[] = [];
  for (const uno of cosa as readonly unknown[]) {
    if (typeof uno !== 'object' || uno === null) return [];
    const { meses, menos } = uno as { meses?: unknown; menos?: unknown };
    if (meses !== null && (typeof meses !== 'number' || !Number.isInteger(meses) || meses < 1)) {
      return [];
    }
    if (typeof menos !== 'object' || menos === null) return [];
    const de = (p: PlanConOferta): number => {
      const n = (menos as Record<string, unknown>)[p];
      return typeof n === 'number' && esPorcentajeDeOferta(n) ? n : 0;
    };
    escalones.push({
      meses,
      menos: {
        gestion: de('gestion'),
        esencial: de('esencial'),
        pro: de('pro'),
        pay: de('pay'),
      },
    });
  }
  return escalones;
}
