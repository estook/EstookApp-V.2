/**
 * La geometría de la gráfica de un precio (0199, 26), sin pintar nada: dónde cae cada mes, cada
 * euro y cada letrero. Aparte del componente para probarla con números.
 */

/** El hueco de los euros a la izquierda, y el del último precio de cada línea a la derecha. */
export const IZQUIERDA = 44;
export const DERECHA = 62;
const ARRIBA = 14;
const ABAJO = 26;
/** Lo que ocupa un letrero: dos más juntos que esto se pisan. */
const ALTO_DEL_LETRERO = 16;

export interface Escala {
  readonly minimo: number;
  readonly maximo: number;
  readonly marcas: readonly number[];
  readonly decimales: number;
}

/** De tres a cinco rayas con números redondos (1, 2 o 5), que abarcan todos los precios. */
export function escalaDe(valores: readonly number[]): Escala {
  const menor = Math.min(...valores);
  const mayor = Math.max(...valores);
  // Con todos iguales no hay de dónde a dónde: se abre un poco alrededor.
  const ancho = mayor - menor || Math.max(mayor * 0.2, 0.02);
  const potencia = 10 ** Math.floor(Math.log10(ancho / 3));
  const paso = ([1, 2, 5, 10].find((n) => ancho / (n * potencia) <= 3) ?? 10) * potencia;
  const primero = Math.floor(menor / paso + 1e-9);
  const ultimo = Math.max(Math.ceil(mayor / paso - 1e-9), primero + 1);
  const decimales = Math.max(0, -Math.floor(Math.log10(paso) + 1e-9));
  const marcas = Array.from({ length: ultimo - primero + 1 }, (_, i) =>
    Number(((primero + i) * paso).toFixed(decimales)),
  );
  return {
    minimo: marcas[0] ?? 0,
    maximo: marcas.at(-1) ?? 1,
    marcas,
    decimales,
  };
}

export interface Medidas {
  readonly ancho: number;
  readonly alto: number;
  readonly cuantos: number;
  readonly escala: Escala;
}

export const xDe = (i: number, m: Medidas): number =>
  IZQUIERDA + (m.cuantos < 2 ? 0 : (i * (m.ancho - IZQUIERDA - DERECHA)) / (m.cuantos - 1));

export const yDe = (euros: number, m: Medidas): number =>
  m.alto -
  ABAJO -
  ((euros - m.escala.minimo) / (m.escala.maximo - m.escala.minimo)) * (m.alto - ABAJO - ARRIBA);

/** El trazo de una línea. Donde no se compraba no hay raya: no se inventa un precio. */
export function trazoDe(euros: readonly (number | null)[], m: Medidas): string {
  let trazo = '';
  let seguido = false;
  euros.forEach((v, i) => {
    if (v !== null) {
      trazo += `${seguido ? 'L' : 'M'}${xDe(i, m).toFixed(1)} ${yDe(v, m).toFixed(1)}`;
    }
    seguido = v !== null;
  });
  return trazo;
}

/** El mes que queda más cerca del dedo o del ratón. */
export function mesDe(x: number, m: Medidas): number {
  const paso = (m.ancho - IZQUIERDA - DERECHA) / Math.max(1, m.cuantos - 1);
  return Math.min(m.cuantos - 1, Math.max(0, Math.floor((x - IZQUIERDA) / paso + 0.5)));
}

/** Separa los letreros que se pisarían, sin que se salgan por abajo. */
export function separados(alturas: readonly number[], hasta: number): number[] {
  const orden = alturas.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  orden.forEach((uno, k) => {
    const antes = orden[k - 1];
    if (antes !== undefined) uno.y = Math.max(uno.y, antes.y + ALTO_DEL_LETRERO);
  });
  let tope = hasta;
  for (const uno of [...orden].reverse()) {
    uno.y = Math.min(uno.y, tope);
    tope = uno.y - ALTO_DEL_LETRERO;
  }
  const salida = [...alturas];
  for (const uno of orden) salida[uno.i] = uno.y;
  return salida;
}

/** Hay historia que dibujar si algún proveedor tiene precio en dos meses o más. */
export function hayHistoria(lineas: readonly { readonly euros: readonly (number | null)[] }[]) {
  return lineas.some((l) => l.euros.filter((v) => v !== null).length >= 2);
}
