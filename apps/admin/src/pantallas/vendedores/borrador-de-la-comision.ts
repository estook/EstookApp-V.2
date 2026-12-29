import {
  PLANES_CON_OFERTA,
  loMismoEnTodos,
  type Comision,
  type MenosPorPlan,
  type PagoInicial,
  type TipoDeComision,
} from '@estook/dominio';
import { EN_BLANCO, losEscalones, type Escalon, type LoEscrito } from './borrador.ts';

/**
 * La comisión que se está escribiendo (0245, 0248). Guarda lo de cada tipo a la vez, como la de un código:
 * quien prueba «escalonado» y vuelve a «lineal» se encuentra lo que había escrito.
 */
export interface BorradorDeComision extends LoEscrito {
  readonly tipo: TipoDeComision;
  /** Con la lineal y con el escalonado, el pago inicial es un añadido. */
  readonly conInicial: boolean;
  readonly inicial: PagoInicial;
}

/** Con los números de ejemplo de la maqueta: se cambian escribiendo encima. */
export const COMISION_EN_BLANCO: BorradorDeComision = {
  tipo: 'lineal',
  igual: true,
  menos: loMismoEnTodos(20),
  meses: null,
  escalones: EN_BLANCO.escalones,
  resto: EN_BLANCO.resto,
  conInicial: false,
  inicial: { mes: 2, importes: { gestion: 1000, esencial: 2500, pro: 4500, pay: 5500 } },
};

/** Lo escrito, como lo entiende Estook. */
export function laComisionDelBorrador(b: BorradorDeComision): Comision {
  const { tipo } = b;
  return {
    tipo,
    escalones:
      tipo === 'inicial'
        ? []
        : tipo === 'lineal'
          ? [{ meses: b.meses, menos: b.menos }]
          : losEscalones(b),
    inicial: tipo === 'inicial' || b.conInicial ? b.inicial : null,
  };
}

const igualEnTodos = (menos: MenosPorPlan) =>
  PLANES_CON_OFERTA.every((p) => menos[p] === menos.pro);

/** La que ya tiene, para cambiarla: se parte de la suya y no de la de ejemplo. */
export function elBorradorDe(c: Comision | null): BorradorDeComision {
  if (c === null) return COMISION_EN_BLANCO;
  const comun = {
    ...COMISION_EN_BLANCO,
    tipo: c.tipo,
    igual: c.escalones.every((e) => igualEnTodos(e.menos)),
    conInicial: c.tipo !== 'inicial' && c.inicial !== null,
    inicial: c.inicial ?? COMISION_EN_BLANCO.inicial,
  };
  const [primero] = c.escalones;
  if (primero === undefined) return comun;
  if (c.tipo === 'lineal') return { ...comun, menos: primero.menos, meses: primero.meses };
  return {
    ...comun,
    escalones: c.escalones.flatMap((e): readonly Escalon[] =>
      e.meses === null ? [] : [{ meses: e.meses, menos: e.menos }],
    ),
    resto: c.escalones.find((e) => e.meses === null)?.menos ?? loMismoEnTodos(0),
  };
}
