import {
  PLANES_CON_OFERTA,
  centimos,
  conSuDescuento,
  loMismoEnTodos,
  porFraccion,
  type EscalonDeOferta,
  type MenosPorPlan,
  type Oferta,
  type PlanConOferta,
  type TipoDeCodigo,
} from '@estook/dominio';

/**
 * El código que se está escribiendo (0247). Guarda lo de cada tipo a la vez: quien prueba «escalonado» y
 * vuelve a «fijo» se encuentra lo que había escrito.
 */
export interface Escalon {
  readonly meses: number;
  readonly menos: MenosPorPlan;
}

/** Un tanto por ciento por meses y por plan: el descuento de un código o la parte de un vendedor (0248). */
export interface LoEscrito {
  /** El mismo tanto por ciento en todos los planes. */
  readonly igual: boolean;
  /** Lo que no cambia: cuánto y durante cuántos meses. Nulo: siempre. */
  readonly menos: MenosPorPlan;
  readonly meses: number | null;
  /** Lo del escalonado: los escalones con meses, y en qué se queda después. */
  readonly escalones: readonly Escalon[];
  readonly resto: MenosPorPlan;
}

export interface Borrador extends LoEscrito {
  readonly tipo: TipoDeCodigo;
  /** Los días gratis. Nulo: ninguno propio. */
  readonly dias: number | null;
}

/** Con los números de la maqueta: se cambian escribiendo encima. */
export const EN_BLANCO: Borrador = {
  tipo: 'sin',
  igual: true,
  menos: loMismoEnTodos(20),
  meses: 1,
  escalones: [20, 15, 10].map((n) => ({ meses: 12, menos: loMismoEnTodos(n) })),
  resto: loMismoEnTodos(5),
  dias: null,
};

const hayAlgo = (menos: MenosPorPlan) => PLANES_CON_OFERTA.some((p) => menos[p] > 0);

/** Los escalones escritos y, si al final se queda en algo, eso para siempre. */
export const losEscalones = (b: LoEscrito): readonly EscalonDeOferta[] => [
  ...b.escalones,
  ...(hayAlgo(b.resto) ? [{ meses: null, menos: b.resto }] : []),
];

/** Lo escrito, como lo entiende Estook. */
export function laOfertaDelBorrador(b: Borrador): Oferta {
  const { tipo } = b;
  if (tipo === 'sin') return { tipo, escalones: [], dias: null };
  if (tipo === 'dias') return { tipo, escalones: [], dias: b.dias };
  const escalones: readonly EscalonDeOferta[] =
    tipo === 'fijo' ? [{ meses: b.meses, menos: b.menos }] : losEscalones(b);
  return { tipo, escalones, dias: b.dias };
}

const enCadaPlan = (hacer: (plan: PlanConOferta) => number): MenosPorPlan => ({
  gestion: hacer('gestion'),
  esencial: hacer('esencial'),
  pro: hacer('pro'),
  pay: hacer('pay'),
});

/** Al volver a «igual en todos los planes», manda lo que hubiera en Pro. */
export function distintoEnCadaPlan<B extends LoEscrito>(b: B, distinto: boolean): B {
  if (distinto) return { ...b, igual: false };
  return {
    ...b,
    igual: true,
    menos: loMismoEnTodos(b.menos.pro),
    resto: loMismoEnTodos(b.resto.pro),
    escalones: b.escalones.map((e) => ({ ...e, menos: loMismoEnTodos(e.menos.pro) })),
  };
}

/** Un escalón más sigue la misma bajada: lo de «desde el mes…» pasa a ser suyo, y lo de después baja otro. */
export function unEscalonMas<B extends LoEscrito>(b: B): B {
  const ultimo = b.escalones.at(-1);
  const anterior = b.escalones.at(-2);
  const salto = (p: PlanConOferta) =>
    ultimo === undefined || anterior === undefined
      ? 5
      : Math.max(0, anterior.menos[p] - ultimo.menos[p]);
  return {
    ...b,
    escalones: [
      ...b.escalones,
      {
        meses: ultimo?.meses ?? 12,
        menos: enCadaPlan((p) => b.resto[p] || (ultimo?.menos[p] ?? 5) || 5),
      },
    ],
    resto: enCadaPlan((p) => Math.max(0, b.resto[p] - salto(p))),
  };
}

export const sinEseEscalon = <B extends LoEscrito>(b: B, cual: number): B => ({
  ...b,
  escalones: b.escalones.filter((_, i) => i !== cual),
});

/** Cambia el tanto por ciento de un sitio, en un plan o en todos. */
export function conOtroPorcentaje(
  menos: MenosPorPlan,
  plan: PlanConOferta | 'todos',
  cuanto: number,
): MenosPorPlan {
  return plan === 'todos' ? loMismoEnTodos(cuanto) : { ...menos, [plan]: cuanto };
}

/** Qué es el tanto por ciento que se escribe: la tabla es la misma y cambia lo que dice (0248). */
export interface QueEs {
  readonly nombre: string;
  readonly cuanto: string;
  readonly cadaMes: string;
  readonly ejemplo: string;
  /** Lo que sale en un plan con ese tanto por ciento. */
  readonly sale: (alMes: number, tanto: number) => number;
}

export const EL_DESCUENTO: QueEs = {
  nombre: 'Descuento',
  cuanto: 'Cuánto menos paga',
  cadaMes: 'Lo que paga cada mes',
  ejemplo: 'Por ejemplo, más descuento en Pro que en Gestión.',
  sale: conSuDescuento,
};

export const SU_PARTE: QueEs = {
  nombre: 'Su parte',
  cuanto: 'Qué parte se lleva',
  cadaMes: 'Lo que gana cada mes, por local',
  ejemplo: 'Por ejemplo, más por un Pro que por un Gestión.',
  sale: (alMes, tanto) => porFraccion(centimos(alMes), tanto / 100),
};
