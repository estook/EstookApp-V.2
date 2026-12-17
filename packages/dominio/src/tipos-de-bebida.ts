import type { ColorDeLaBotonera, IconoDeLaSeccion } from './botonera.ts';
import type { TipoDeBebida } from './bebidas.ts';
import { sinAcentos } from './parecido.ts';

/**
 * **Los tipos de bebida** (0185, 5.2; 0190, la parte 2). Un tipo es una sección de Bebidas: Aguas,
 * Refrescos, Cervezas, Cafés e infusiones… Cada uno dice qué es para Hacienda y cuándo sale, y **sus
 * bebidas lo heredan**. Vive aquí, y no solo en la Carta, porque **«Añadir bebida» pone cada bebida
 * nueva en su tipo** (0190, la parte 3): la caña, en Cervezas; el combinado, en Copas y cócteles;
 * los cafés, en Cafés e infusiones. Y eso lo hace el servidor, en la app y en el TPV.
 */

/** Lo que puede ser un tipo para Hacienda: las tres de beber (0185). */
export type ParaHaciendaDelTipo =
  'bebida_refrescante' | 'bebida_refrescante_azucarada' | 'bebida_alcoholica';

export const PARA_HACIENDA_DEL_TIPO: readonly ParaHaciendaDelTipo[] = [
  'bebida_refrescante',
  'bebida_refrescante_azucarada',
  'bebida_alcoholica',
];

/** Un tipo que viene de serie (0185, 5.2): se añade con un toque si el local no lo tiene. */
export interface TipoDeBebidaDeSerie {
  readonly nombre: string;
  readonly icono: IconoDeLaSeccion;
  readonly color: ColorDeLaBotonera;
  readonly paraHacienda: ParaHaciendaDelTipo;
  readonly saleAlFinal: boolean;
}

/** **Los de serie**, en el orden de la maqueta. Los cafés, las copas y los licores, al final. */
export const TIPOS_DE_BEBIDA_DE_SERIE: readonly TipoDeBebidaDeSerie[] = [
  {
    nombre: 'Aguas',
    icono: 'glass-water',
    color: 'azul',
    paraHacienda: 'bebida_refrescante',
    saleAlFinal: false,
  },
  {
    nombre: 'Refrescos',
    icono: 'cup-soda',
    color: 'rojo',
    paraHacienda: 'bebida_refrescante_azucarada',
    saleAlFinal: false,
  },
  {
    nombre: 'Zumos y batidos',
    icono: 'milk',
    color: 'naranja',
    paraHacienda: 'bebida_refrescante',
    saleAlFinal: false,
  },
  {
    nombre: 'Cervezas',
    icono: 'beer',
    color: 'ambar',
    paraHacienda: 'bebida_alcoholica',
    saleAlFinal: false,
  },
  {
    nombre: 'Vinos y cava',
    icono: 'wine',
    color: 'morado',
    paraHacienda: 'bebida_alcoholica',
    saleAlFinal: false,
  },
  {
    nombre: 'Cafés e infusiones',
    icono: 'coffee',
    color: 'marron',
    paraHacienda: 'bebida_refrescante',
    saleAlFinal: true,
  },
  {
    nombre: 'Copas y cócteles',
    icono: 'martini',
    color: 'rosa',
    paraHacienda: 'bebida_alcoholica',
    saleAlFinal: true,
  },
  {
    nombre: 'Licores y chupitos',
    icono: 'martini',
    color: 'turquesa',
    paraHacienda: 'bebida_alcoholica',
    saleAlFinal: true,
  },
];

/** Los de serie que el local no tiene todavía (por el nombre, sin acentos ni mayúsculas). */
export function losDeSerieQueFaltan(
  secciones: readonly { readonly nombre: string }[],
): TipoDeBebidaDeSerie[] {
  const tiene = new Set(secciones.map((s) => sinAcentos(s.nombre).trim()));
  return TIPOS_DE_BEBIDA_DE_SERIE.filter((t) => !tiene.has(sinAcentos(t.nombre).trim()));
}

/** Cómo se añade una bebida (la maqueta, «Añadir bebida»): lo que decide su tipo si no se elige. */
export type ComoSeAnade = TipoDeBebida | 'combinado' | 'cafe' | 'elaborada';

const EL_TIPO_DE_CADA_UNA: Readonly<Record<ComoSeAnade, string>> = {
  agua: 'Aguas',
  refresco: 'Refrescos',
  zumo: 'Zumos y batidos',
  cerveza: 'Cervezas',
  vino: 'Vinos y cava',
  destilado: 'Licores y chupitos',
  combinado: 'Copas y cócteles',
  cafe: 'Cafés e infusiones',
  elaborada: 'Zumos y batidos',
};

/**
 * **El tipo de serie de una bebida nueva**: la caña, Cervezas; el combinado, Copas y cócteles; los
 * cafés, Cafés e infusiones. Nulo si no se sabe qué es (va a «Sin tipo», a la vista).
 */
export function elTipoDeSerieQueToca(como: ComoSeAnade | null): TipoDeBebidaDeSerie | null {
  if (como === null) return null;
  const nombre = EL_TIPO_DE_CADA_UNA[como];
  return TIPOS_DE_BEBIDA_DE_SERIE.find((t) => t.nombre === nombre) ?? null;
}

/**
 * **La sección del local que hace de ese tipo**: la que se llama igual, o la que empieza igual
 * («Cervezas de grifo» hace de Cervezas; «Cafés» de Cafés e infusiones). Nula si no tiene ninguna.
 */
export function laSeccionDelTipo<T extends { readonly nombre: string }>(
  tipo: Pick<TipoDeBebidaDeSerie, 'nombre'>,
  secciones: readonly T[],
): T | null {
  const buscado = sinAcentos(tipo.nombre).trim();
  const exacta = secciones.find((s) => sinAcentos(s.nombre).trim() === buscado);
  if (exacta !== undefined) return exacta;
  const primera = buscado.split(/\s+/)[0] ?? buscado;
  return secciones.find((s) => sinAcentos(s.nombre).trim().split(/\s+/)[0] === primera) ?? null;
}
