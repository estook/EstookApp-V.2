import {
  centimos,
  sinIva,
  type CategoriaFiscal,
  type ColorDeLaBotonera,
  type IconoDeLaSeccion,
} from '@estook/dominio';
import { esUnaBebida } from './comidaYBebidas.ts';
import type { MiCarta, UnaSeccion, UnPlato } from './contrato.ts';

/**
 * **Carta › Bebidas, por tipos** (0185, maqueta 2; 0190, la parte 2).
 *
 * **Un tipo de bebida es una sección de Bebidas**: Cervezas, Refrescos, Cafés e infusiones… Así el
 * TPV, el ticket y los informes no cambian de sitio, y **cambiar una bebida de tipo es cambiarla de
 * sección** (y de página en el TPV). Cada tipo dice qué es para Hacienda y cuándo sale, y **sus
 * bebidas lo heredan**; la distinta, como el carajillo, se cambia en ella.
 */

/** Lo que puede ser un tipo para Hacienda: las tres de beber (0185). */
export type ParaHaciendaDelTipo =
  'bebida_refrescante' | 'bebida_refrescante_azucarada' | 'bebida_alcoholica';

export const PARA_HACIENDA_DEL_TIPO: readonly ParaHaciendaDelTipo[] = [
  'bebida_refrescante',
  'bebida_refrescante_azucarada',
  'bebida_alcoholica',
];

/** Cómo se dice en la tarjeta de cada tipo (la maqueta: «Con alcohol», «Con azúcar o edulcorante»). */
export const ETIQUETA_PARA_HACIENDA: Readonly<Record<ParaHaciendaDelTipo, string>> = {
  bebida_refrescante: 'Sin alcohol',
  bebida_refrescante_azucarada: 'Con azúcar o edulcorante',
  bebida_alcoholica: 'Con alcohol',
};

/** Lo mismo, corto, para elegirlo («Tipos de bebida»: Sin alcohol · Con azúcar · Con alcohol). */
export const ETIQUETA_CORTA_PARA_HACIENDA: Readonly<Record<ParaHaciendaDelTipo, string>> = {
  bebida_refrescante: 'Sin alcohol',
  bebida_refrescante_azucarada: 'Con azúcar',
  bebida_alcoholica: 'Con alcohol',
};

export function esParaHaciendaDeUnTipo(
  valor: CategoriaFiscal | null | undefined,
): valor is ParaHaciendaDelTipo {
  return (PARA_HACIENDA_DEL_TIPO as readonly (string | null | undefined)[]).includes(valor);
}

/** Un tipo que viene de serie (0185, 5.2): se añade con un toque si el local no lo tiene. */
export interface TipoDeSerie {
  readonly nombre: string;
  readonly icono: IconoDeLaSeccion;
  readonly color: ColorDeLaBotonera;
  readonly paraHacienda: ParaHaciendaDelTipo;
  readonly saleAlFinal: boolean;
}

/** **Los de serie**, en el orden de la maqueta. Los cafés, las copas y los licores, al final. */
export const TIPOS_DE_SERIE: readonly TipoDeSerie[] = [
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

function sinAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Los de serie que el local no tiene todavía (por el nombre, sin acentos ni mayúsculas). */
export function losDeSerieQueFaltan(
  secciones: readonly Pick<UnaSeccion, 'nombre'>[],
): TipoDeSerie[] {
  const tiene = new Set(secciones.map((s) => sinAcentos(s.nombre)));
  return TIPOS_DE_SERIE.filter((t) => !tiene.has(sinAcentos(t.nombre)));
}

/**
 * **Qué es un tipo para Hacienda**: lo que dijo el dueño en «Tipos de bebida»; sin decir, lo que son
 * la mayoría de sus bebidas (como hoy, cada una por su nombre); vacío y sin decir, nada.
 */
export function elParaHaciendaDelTipo(
  seccion: Pick<UnaSeccion, 'paraHacienda'>,
  bebidas: readonly Pick<UnPlato, 'paraHacienda'>[],
): ParaHaciendaDelTipo | null {
  if (esParaHaciendaDeUnTipo(seccion.paraHacienda)) return seccion.paraHacienda;
  const cuentas = new Map<ParaHaciendaDelTipo, number>();
  for (const b of bebidas) {
    const categoria = b.paraHacienda?.categoria;
    if (esParaHaciendaDeUnTipo(categoria))
      cuentas.set(categoria, (cuentas.get(categoria) ?? 0) + 1);
  }
  let elMas: ParaHaciendaDelTipo | null = null;
  for (const tipo of PARA_HACIENDA_DEL_TIPO) {
    if ((cuentas.get(tipo) ?? 0) > (elMas === null ? 0 : (cuentas.get(elMas) ?? 0))) elMas = tipo;
  }
  return elMas;
}

/**
 * **Lo que te deja una bebida, en euros y sin IVA** (la maqueta: «Te deja»; 0153): su precio sin el
 * IVA de tu local, menos lo que cuesta. Nulo si falta el precio, el coste o el tipo de IVA: no se
 * inventa. `tipoEnElLocal` es una fracción (0,10 es el 10 %), como la da el motor fiscal.
 */
export function loQueDejaEnCentimos(
  precioConIvaCentimos: number | null,
  tipoEnElLocal: number | null,
  costeCentimos: number | null,
): number | null {
  if (precioConIvaCentimos === null || tipoEnElLocal === null || costeCentimos === null)
    return null;
  return sinIva(centimos(precioConIvaCentimos), tipoEnElLocal) - costeCentimos;
}

/** Un tipo con sus bebidas, para pintarlo. */
export interface UnTipoConSusBebidas {
  readonly seccion: UnaSeccion;
  readonly bebidas: readonly UnPlato[];
  readonly paraHacienda: ParaHaciendaDelTipo | null;
}

/**
 * **Las bebidas, por tipos**: cada sección de Bebidas con sus bebidas activas, en su orden. Lo que no
 * tiene sección va aparte, «Sin tipo», para colocarlo con un toque.
 */
export function lasBebidasPorTipos(bebidas: MiCarta): {
  readonly tipos: readonly UnTipoConSusBebidas[];
  readonly sinTipo: readonly UnPlato[];
} {
  const activas = bebidas.platos
    .filter((p) => p.activo)
    .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'));
  const tipos = bebidas.secciones.map((seccion) => {
    const suyas = activas.filter((p) => p.seccionId === seccion.id);
    return { seccion, bebidas: suyas, paraHacienda: elParaHaciendaDelTipo(seccion, suyas) };
  });
  const ids = new Set(bebidas.secciones.map((s) => s.id));
  return {
    tipos,
    sinTipo: activas.filter((p) => p.seccionId === null || !ids.has(p.seccionId)),
  };
}

/**
 * **Si una bebida es distinta de su tipo** para Hacienda (el carajillo, con alcohol, entre los cafés):
 * se marca en su fila. Lo que no es bebida no se marca: es comida.
 */
export function esDistintaDeSuTipo(
  bebida: Pick<UnPlato, 'paraHacienda'>,
  delTipo: ParaHaciendaDelTipo | null,
): ParaHaciendaDelTipo | null {
  const suya = bebida.paraHacienda?.categoria;
  if (delTipo === null || !esUnaBebida(bebida) || !esParaHaciendaDeUnTipo(suya)) return null;
  return suya === delTipo ? null : suya;
}
