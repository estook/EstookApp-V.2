/**
 * **Las puertas de la ley** (0273 y 0275): lo que tiene que estar puesto antes de vender.
 *
 * Cada una cierra **una cosa**, nunca la app, y se dice **al encenderla**, no con el cliente delante. Ninguna
 * para una mesa ni la cocina. Aquí está lo que se dice; quien lo sabe es el servidor, y la base también lo
 * niega (0218).
 */

/** Lo que le falta a un local para poder hacer un ticket. Las mismas palabras que la base. */
export const LO_QUE_FALTA_PARA_VENDER = [
  'falta_la_empresa',
  'sin_tickets_ahi',
  'empresa_sin_terminar',
  'sin_envio_sin_caja',
  'falta_la_serie',
] as const;
export type LoQueFaltaParaVender = (typeof LO_QUE_FALTA_PARA_VENDER)[number];

export function esLoQueFaltaParaVender(v: unknown): v is LoQueFaltaParaVender {
  return LO_QUE_FALTA_PARA_VENDER.some((x) => x === v);
}

/** Dicho a quien lleva el local, con lo que tiene que hacer. */
export const COMO_SE_DICE_LO_QUE_FALTA: Readonly<Record<LoQueFaltaParaVender, string>> = {
  falta_la_empresa: 'Faltan los datos de tu empresa.',
  sin_tickets_ahi: 'Donde tributa tu empresa, Estook todavía no puede hacer tickets.',
  falta_la_serie: 'Faltan las series de tus tickets.',
  empresa_sin_terminar: 'Falta acabar el alta con Hacienda.',
  sin_envio_sin_caja: 'Falta elegir la caja que firma los tickets, en los Ajustes de Estook TPV.',
};

/**
 * Lo que la ley pide enseñar de quien vende por internet (Ley 34/2002, art. 10.1). La empresa trae su nombre, su
 * NIF y su domicilio, que no se puede poner sin él.
 */
export const LO_DE_QUIEN_VENDE = ['empresa', 'telefono', 'correo'] as const;
export type LoDeQuienVende = (typeof LO_DE_QUIEN_VENDE)[number];

const hay = (v: string | null | undefined) => v != null && v.trim() !== '';

/** Qué falta de quien vende, en el orden en que se pone. Vacío: se puede abrir la tienda. */
export function loQueFaltaDeQuienVende(v: {
  readonly nif: string | null;
  readonly telefono: string | null;
  readonly correo: string | null;
}): readonly LoDeQuienVende[] {
  return [
    ...(hay(v.nif) ? [] : (['empresa'] as const)),
    ...(hay(v.telefono) ? [] : (['telefono'] as const)),
    ...(hay(v.correo) ? [] : (['correo'] as const)),
  ];
}

/**
 * **Si a un plato le faltan sus alérgenos**: ninguno puesto, ninguno de su receta, y nadie ha dicho que no
 * lleva. «Sin ninguno» no quiere decir «no lleva»: quiere decir que nadie lo ha mirado.
 *
 * Lo que se sirve embotellado y no es alcohol (un agua, un refresco) no se pregunta: no lleva ninguno de los
 * catorce. La cerveza y el vino, sí: gluten y sulfitos.
 */
export function faltanSusAlergenos(p: {
  readonly alergenos: readonly string[];
  readonly deLaReceta: readonly string[];
  readonly sinAlergenos: boolean;
  /** Lo que es para Hacienda: con ella se sabe si es una bebida. */
  readonly categoria: string | null;
}): boolean {
  if (p.alergenos.length > 0 || p.deLaReceta.length > 0 || p.sinAlergenos) return false;
  return p.categoria !== 'bebida_refrescante' && p.categoria !== 'bebida_refrescante_azucarada';
}
