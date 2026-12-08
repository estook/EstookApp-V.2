/**
 * **Que lo de dentro de una mesa quepa en la mesa** (Richi, 4-dic: «no caben bien el número ni nada»).
 *
 * Una mesa redonda de cuatro, abierta veinte horas, decía «20 h 02'», los comensales y el total en una
 * fila más ancha que el círculo, y se cortaba por los lados. Ahora, como en la maqueta, lo que no cabe
 * se quita (primero los comensales y los minutos, luego el total), y lo que queda se encoge lo justo
 * para caber dentro de la forma, con su giro.
 */

export interface Medida {
  readonly ancho: number;
  readonly alto: number;
}

/**
 * Una fila de lo de dentro: dónde empieza (desde arriba), lo que mide de alto y de ancho, y dónde
 * empieza a lo ancho (sin decirlo, centrada).
 */
export interface Fila {
  readonly arriba: number;
  readonly alto: number;
  readonly ancho: number;
  readonly izquierda?: number;
}

/** Lo de dentro con unas filas: su caja y sus filas, centradas a lo ancho. */
export interface LoDeDentro extends Medida {
  readonly filas: readonly Fila[];
}

/** Lo menos que se encoge antes de quitar una fila: más pequeño ya no se lee desde lejos. */
export const LO_MENOS_QUE_SE_ENCOGE = 0.85;

/** El aire que se deja hasta el borde de la mesa, en píxeles. */
const AIRE = 6;

/**
 * **Cuánto hay que encoger lo de dentro para que quepa** (1 si ya cabe). En una cuadrada, la caja
 * sin su aire. En una redonda u ovalada, **cada esquina de cada fila dentro del óvalo**: las filas de
 * arriba y de abajo tienen menos sitio que las del medio. Girada de lado, el ancho y el alto se
 * cambian: lo de dentro siempre va derecho.
 */
export function cuantoEncoger(
  dentro: LoDeDentro,
  mesa: Medida,
  redonda: boolean,
  giro: number,
): number {
  if (dentro.ancho <= 0 || dentro.alto <= 0) return 1;
  const deLado = Math.abs(Math.sin((giro * Math.PI) / 180)) > 0.5;
  const ancho = deLado ? mesa.alto : mesa.ancho;
  const alto = deLado ? mesa.ancho : mesa.alto;
  if (!redonda) {
    return Math.max(
      0,
      Math.min(1, (ancho - 2 * AIRE) / dentro.ancho, (alto - 2 * AIRE) / dentro.alto),
    );
  }
  const a = Math.max(1, ancho / 2 - AIRE);
  const b = Math.max(1, alto / 2 - AIRE);
  let escala = 1;
  const filas = dentro.filas.length > 0 ? dentro.filas : [{ arriba: 0, ...dentro }];
  for (const f of filas) {
    // Sus dos lados, desde el centro de lo de dentro: centrada si no dice dónde empieza.
    const izquierda = f.izquierda ?? (dentro.ancho - f.ancho) / 2;
    const lados = [izquierda - dentro.ancho / 2, izquierda + f.ancho - dentro.ancho / 2];
    for (const y of [f.arriba - dentro.alto / 2, f.arriba + f.alto - dentro.alto / 2]) {
      for (const x of lados) {
        const cuanto = Math.sqrt((x / a) ** 2 + (y / b) ** 2);
        if (cuanto > 0) escala = Math.min(escala, 1 / cuanto);
      }
    }
  }
  return escala;
}

/**
 * **Con qué filas se queda**: la primera opción (de más filas a menos) que cabe sin encoger por
 * debajo de lo que se lee; si ninguna, la de menos filas, encogida lo que haga falta.
 */
export function laQueCabe(
  opciones: readonly LoDeDentro[],
  mesa: Medida,
  redonda: boolean,
  giro: number,
): { readonly cual: number; readonly escala: number } {
  for (const [cual, dentro] of opciones.entries()) {
    const escala = cuantoEncoger(dentro, mesa, redonda, giro);
    if (escala >= LO_MENOS_QUE_SE_ENCOGE) return { cual, escala };
  }
  const ultima = Math.max(0, opciones.length - 1);
  const dentro = opciones[ultima];
  return {
    cual: ultima,
    escala: dentro === undefined ? 1 : cuantoEncoger(dentro, mesa, redonda, giro),
  };
}

/** **Una manera de colocar lo de dentro** (0170): con cuánto se queda y cómo va colocado. */
export interface UnaManera {
  /** Cuántas filas se han quitado: 0, todo. Cuanto menos, mejor. */
  readonly quitadas: number;
  readonly dentro: LoDeDentro;
}

/**
 * **La mejor manera de que quepa** (Richi, 7-dic: «ajústate al tamaño y la forma de la mesa para
 * mostrar bien la información, es muy importante»). Primero se guarda todo lo que se pueda: de las
 * maneras que lo enseñan todo (en columna, el estado y los minutos en una línea, el número a la
 * izquierda en una mesa alargada…), la primera que cabe sin encoger, o la que menos encoge si se lee;
 * si ninguna se lee, se quita una fila y se vuelve a probar. Devuelve cuál de `maneras`.
 */
export function laMejorManera(
  maneras: readonly UnaManera[],
  mesa: Medida,
  redonda: boolean,
  giro: number,
): { readonly cual: number; readonly escala: number } {
  const escalas = maneras.map((m) => cuantoEncoger(m.dentro, mesa, redonda, giro));
  const niveles = [...new Set(maneras.map((m) => m.quitadas))].sort((x, y) => x - y);
  let ultima = { cual: 0, escala: escalas[0] ?? 1 };
  for (const nivel of niveles) {
    let mejor: { cual: number; escala: number } | null = null;
    for (const [cual, m] of maneras.entries()) {
      if (m.quitadas !== nivel) continue;
      const escala = escalas[cual] ?? 0;
      if (escala >= 1) return { cual, escala };
      if (mejor === null || escala > mejor.escala) mejor = { cual, escala };
    }
    if (mejor === null) continue;
    if (mejor.escala >= LO_MENOS_QUE_SE_ENCOGE) return mejor;
    ultima = mejor;
  }
  return ultima;
}
