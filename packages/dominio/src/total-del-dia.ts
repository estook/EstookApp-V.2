import { diaDeLaSemana, masDias, type FechaOperativa } from './tiempo.ts';

/**
 * El total del día del plan de gestión (0231): lo único que se pide a cambio de saber cuánto se va en género
 * y en personal. Qué días faltan se decide aquí, una sola vez, para el Panel, Cuentas y los avisos.
 */

/** Hasta dónde se reclama hacia atrás. Lo de más atrás se puede poner, pero no se pide. */
export const DIAS_QUE_SE_RECLAMAN = 7;

/** Los que hacen falta para dar un día por cerrado siempre: «cierra los lunes». */
const VECES_CERRADO = 2;

export interface UnDiaConTotal {
  readonly dia: FechaOperativa;
  readonly noSeAbrio: boolean;
}

/**
 * Los días que faltan, del más antiguo al más nuevo, hasta ayer. **El día que siempre cierra no se pide**: si
 * los dos últimos lunes se marcó que no se abrió, este lunes tampoco se pregunta. Y no se reclama nada de
 * antes del primer total: quien empieza hoy no tiene una semana pendiente.
 */
export function losTotalesQueFaltan(
  puestos: readonly UnDiaConTotal[],
  ayer: FechaOperativa,
): readonly FechaOperativa[] {
  const de = new Map(puestos.map((p) => [p.dia, p]));
  const primero = [...de.keys()].sort()[0];
  if (primero === undefined) return [ayer];
  const cierraSiempre = (dia: FechaOperativa) => {
    const iguales = [...de.values()]
      .filter((p) => p.dia < dia && diaDeLaSemana(p.dia) === diaDeLaSemana(dia))
      .sort((a, b) => (a.dia < b.dia ? 1 : -1))
      .slice(0, VECES_CERRADO);
    return iguales.length === VECES_CERRADO && iguales.every((p) => p.noSeAbrio);
  };
  return Array.from({ length: DIAS_QUE_SE_RECLAMAN }, (_, i) =>
    masDias(ayer, i + 1 - DIAS_QUE_SE_RECLAMAN),
  ).filter((dia) => dia > primero && !de.has(dia) && !cierraSiempre(dia));
}

/**
 * El aviso de la mañana del plan de gestión (0232), en el sitio de «Tu día»: sin el total no hay cifras de
 * ayer que contar. Nulo si no falta ninguno, o si no se ha puesto nunca uno: a quien no lo usa no se le persigue.
 */
export function avisoDelTotalQueFalta(
  local: string,
  faltan: readonly string[],
  ayer: string,
  empezado: boolean,
): { readonly titulo: string; readonly detalle: string } | null {
  if (!empezado || faltan.length === 0) return null;
  const titulo =
    faltan.length === 1
      ? faltan[0] === ayer
        ? `Falta el total de ayer en ${local}`
        : `Falta el total de un día en ${local}`
      : `Faltan los totales de ${String(faltan.length)} días en ${local}`;
  return {
    titulo,
    detalle: `Con ${faltan.length === 1 ? 'él' : 'ellos'} sabes cuánto se fue en género y en personal. Una foto del cierre basta.`,
  };
}
