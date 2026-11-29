/**
 * Motor de dinero (M2).
 *
 * Regla 9 del Plan: **nunca se guarda dinero en coma flotante. Centimos en
 * entero.** No es manía: en coma flotante, 0,1 + 0,2 no es 0,3, y un escandallo
 * con veinte ingredientes acaba desviado de la factura por céntimos que nadie
 * sabe explicar.
 *
 * Aquí el dinero es siempre un entero de céntimos. Se convierte a euros al
 * presentar, y solo al presentar (Auditoría, parte 7: «solo al presentar, nunca
 * en un cálculo intermedio»).
 */

/**
 * Céntimos enteros. El tipo va marcado para que el compilador no deje sumar
 * céntimos con gramos ni con porcentajes por accidente.
 */
export type Centimos = number & { readonly __centimos: unique symbol };

/** El céntimo que sobra al repartir va siempre a la primera línea. */
export const A_QUIEN_VA_EL_RESTO = 'primera_linea' as const;

export function centimos(valor: number): Centimos {
  if (!Number.isInteger(valor)) {
    throw new Error(
      `El dinero va en centimos enteros y ha llegado ${valor}. Regla 9: nada de coma flotante.`,
    );
  }
  if (!Number.isSafeInteger(valor)) {
    throw new Error(`La cifra ${valor} se sale de lo que se puede contar sin perder precision.`);
  }
  return valor as Centimos;
}

export const CERO = centimos(0);

/** Convierte euros a céntimos redondeando al céntimo más cercano. Solo al entrar. */
export function desdeEuros(euros: number): Centimos {
  if (!Number.isFinite(euros)) {
    throw new Error(`«${euros}» no es una cantidad de euros.`);
  }
  // Se escala antes de redondear para no arrastrar el error de la coma flotante:
  // 8,115 en binario es 8,114999..., y redondear directo daria 811 en vez de 812.
  return centimos(Math.round(Number((euros * 100).toFixed(4))));
}

export function suma(...cantidades: readonly Centimos[]): Centimos {
  return centimos(cantidades.reduce<number>((total, una) => total + una, 0));
}

export function resta(menos: Centimos, sustraendo: Centimos): Centimos {
  return centimos(menos - sustraendo);
}

/**
 * Multiplica por una cantidad que puede tener decimales (gramos, raciones,
 * unidades) y redondea al céntimo. Es la operación de «cuántos de esto».
 */
export function porCantidad(precio: Centimos, cantidad: number): Centimos {
  if (!Number.isFinite(cantidad)) {
    throw new Error(`«${cantidad}» no es una cantidad.`);
  }
  return centimos(Math.round(Number((precio * cantidad).toFixed(6))));
}

/**
 * Aplica un porcentaje expresado como fracción (0,21 para el 21 %).
 * Los porcentajes van con cuatro decimales como fracción (Auditoría, parte 7).
 */
export function porFraccion(cantidad: Centimos, fraccion: number): Centimos {
  if (!Number.isFinite(fraccion)) {
    throw new Error(`«${fraccion}» no es una fraccion.`);
  }
  return centimos(alCentimoSimetrico(cantidad * fraccion));
}

/**
 * **Reparte a partes iguales, sin perder ni ganar un céntimo** (Anexo 10.5). Los céntimos que no caben
 * van, de uno en uno, a las primeras: 10,01 € entre 3 son 3,34 + 3,34 + 3,33, y 48,50 € entre 4,
 * 12,13 + 12,13 + 12,12 + 12,12. La suma es siempre el total.
 *
 * **Es la única forma de repartir de Estook** (la Auditoría 3, apartado 9): había cuatro, y una daba
 * todo el resto a la primera (3,35 · 3,33 · 3,33). El cobro a partes la usa (`lasPartesIguales`).
 */
export function repartirEnPartesIguales(total: Centimos, cuantas: number): Centimos[] {
  if (!Number.isInteger(cuantas) || cuantas < 1) {
    throw new Error(`No se puede repartir entre ${cuantas} partes.`);
  }
  const base = Math.floor(total / cuantas);
  const sobran = total - base * cuantas;
  return Array.from({ length: cuantas }, (_, i) => centimos(base + (i < sobran ? 1 : 0)));
}

/**
 * **Redondear al céntimo, la mitad hacia fuera en los dos signos** (la Auditoría 3, 8.1). `Math.round`
 * lleva las mitades hacia arriba también en negativo (−12,5 → −12), y una devolución de 0,13 € al 4 %
 * salía con −0,01 de IVA cuando su ticket decía 0,00. Así, lo devuelto es siempre lo cobrado con el
 * signo cambiado.
 */
function alCentimoSimetrico(valor: number): number {
  const exacto = Number(valor.toFixed(6));
  return Math.sign(exacto) * Math.round(Math.abs(exacto));
}

/**
 * Da la cifra en euros para presentarla. **Solo para presentar**: lo que devuelve
 * es texto, precisamente para que no se pueda seguir calculando con ello.
 */
export function enEuros(cantidad: Centimos): string {
  const negativo = cantidad < 0;
  const absoluto = Math.abs(cantidad);
  const entera = Math.trunc(absoluto / 100);
  const decimal = String(absoluto % 100).padStart(2, '0');
  const conMiles = String(entera).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negativo ? '-' : ''}${conMiles},${decimal}`;
}

/** Lo mismo, con el símbolo. En España el euro va detrás y con espacio. */
export function conSimbolo(cantidad: Centimos): string {
  return `${enEuros(cantidad)} €`;
}

/**
 * Divide entre un factor y redondea al céntimo.
 *
 * Es la operación que saca la base imponible de un precio con impuesto incluido:
 * 14,50 € al 10 % tienen una base de 14,50 ÷ 1,10. Vive aquí, y no en el motor
 * fiscal, porque el redondeo del dinero tiene un solo dueño (regla 6).
 */
export function entreFactor(cantidad: Centimos, factor: number): Centimos {
  if (!Number.isFinite(factor) || factor === 0) {
    throw new Error(`No se puede dividir entre «${factor}».`);
  }
  return centimos(alCentimoSimetrico(cantidad / factor));
}
