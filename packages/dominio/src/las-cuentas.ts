/**
 * **De lo que se vende, cuánto se va** (0232), del plan de gestión: cómo se dicen los porcentajes en el
 * Panel y en Cuentas. En enteros, porque salen de lo comprado cada día y un decimal prometería una
 * exactitud que no hay; y que los tres sumen cien.
 */

export interface LoQueSeVa {
  /** En puntos. Nulo si no se vendió nada, o si su puesto no lo ve. */
  readonly genero: number | null;
  readonly personal: number | null;
}

function enPuntos(porciento: number): number {
  // eslint-disable-next-line no-restricted-syntax -- son puntos de un porcentaje, no dinero
  return Math.round(porciento);
}

/** Los tres, en enteros. Lo que queda es lo que falta hasta cien; en negativo, se ha ido más de lo vendido. */
export function elRepartoDeCien(seVa: LoQueSeVa): {
  readonly genero: number | null;
  readonly personal: number | null;
  readonly queda: number | null;
} {
  const genero = seVa.genero === null ? null : enPuntos(seVa.genero);
  const personal = seVa.personal === null ? null : enPuntos(seVa.personal);
  return {
    genero,
    personal,
    queda: genero === null || personal === null ? null : 100 - genero - personal,
  };
}

/** «5 puntos sobre tu objetivo» o «Dentro de tu objetivo». Sin objetivo puesto, nada. */
export function frenteASuObjetivo(
  porciento: number,
  objetivo: number | null,
): { readonly texto: string; readonly como: 'bien' | 'mal' } | null {
  if (objetivo === null) return null;
  const deMas = enPuntos(porciento) - enPuntos(objetivo);
  if (deMas <= 0) return { texto: 'Dentro de tu objetivo', como: 'bien' };
  return {
    texto: `${String(deMas)} ${deMas === 1 ? 'punto' : 'puntos'} sobre tu objetivo`,
    como: 'mal',
  };
}

/** Lo que ocupa cada trozo de la barra, en tanto por ciento. Si se ha ido más de lo vendido, no queda verde. */
export function losTrozosDeLaBarra(seVa: LoQueSeVa): {
  readonly genero: number;
  readonly personal: number;
  readonly queda: number;
} {
  const genero = Math.max(0, seVa.genero ?? 0);
  const personal = Math.max(0, seVa.personal ?? 0);
  const juntos = genero + personal;
  const de = Math.max(100, juntos);
  return {
    genero: (genero / de) * 100,
    personal: (personal / de) * 100,
    queda: (Math.max(0, 100 - juntos) / de) * 100,
  };
}
