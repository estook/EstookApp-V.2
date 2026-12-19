import { queEsLaBebida, type ProductoQueSeMira } from './bebidas.ts';
import { sinAcentos } from './parecido.ts';

/**
 * **La copa y sus refrescos** (0199, parte 2, punto 12: «el ron Brugal pregunta cosas sin sentido»).
 *
 * En los datos no hay «copas»: hay un plato con su botella en una dosis y un grupo de opciones, el
 * «¿Con qué?» (0114). Aquí se dice qué botón es una copa y cuál de sus grupos son sus refrescos, para
 * enseñarle su hoja y no la de cualquier plato.
 */

export interface GrupoQueSeMira {
  readonly nombre: string;
  readonly maximo: number;
  readonly opciones: readonly {
    /** Lo del almacén que gasta; nulo si no gasta nada («Solo, con hielo»). */
    readonly producto: ProductoQueSeMira | null;
    readonly quitaAlgo: boolean;
  }[];
}

/** El nombre con el que nacen los refrescos de una copa; los repetidos, «¿Con qué? · Red Label». */
export const CON_QUE = '¿Con qué?';
export const SOLO_CON_HIELO = 'Solo, con hielo';

/** Se elige una, y lo que se elige es beber algo con ella: ni una guarnición ni quitar un ingrediente. */
function esDeRefrescos(grupo: GrupoQueSeMira): boolean {
  return (
    grupo.maximo === 1 &&
    grupo.opciones.every(
      (o) => !o.quitaAlgo && (o.producto === null || queEsLaBebida(o.producto) === 'bebida'),
    )
  );
}

/**
 * **Cuál de sus grupos son sus refrescos**: el que se llama «¿Con qué?»; y, en una copa de botella, el
 * que solo tenga refrescos aunque se llame de otra forma. Nulo si no pregunta con qué.
 */
export function elConQueDe<G extends GrupoQueSeMira>(
  suyos: readonly G[],
  esDeBotella: boolean,
): G | null {
  const deRefrescos = suyos.filter(esDeRefrescos);
  return (
    deRefrescos.find((g) => sinAcentos(g.nombre).startsWith(sinAcentos(CON_QUE))) ??
    (esDeBotella
      ? deRefrescos.find((g) => g.opciones.some((o) => o.producto !== null))
      : undefined) ??
    null
  );
}

/**
 * **Si un plato es una copa**: se sirve de una botella de las de copas (el ron, la ginebra), o pregunta
 * «¿Con qué?» (el vermut con sifón). Una caña o un vino, no.
 */
export function esUnaCopa(
  producto: ProductoQueSeMira | null,
  suyos: readonly GrupoQueSeMira[],
): boolean {
  const esDeBotella = producto !== null && queEsLaBebida(producto) === 'botella_para_copas';
  return esDeBotella || elConQueDe(suyos, false) !== null;
}
