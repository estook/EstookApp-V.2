/**
 * **«Monta tus bebidas»** (T3 · 2 · 2, decisión 0114; 0106, puntos 19 a 23; Anexo 11.11): las
 * bebidas del almacén, puestas en el TPV con su precio de una vez.
 *
 * Todo lo que se vende sale de la carta, y todo lo de la carta del almacén (0106, 19). Una
 * bebida se vende de tres formas, y **eso propone Estook por su nombre y su unidad**:
 *
 *   · **entera**: la lata, el botellín, el agua (una unidad)
 *   · **a raciones**: la caña, la doble y la jarra del mismo barril; la copa de vino (150 ml,
 *     la de la casa) y la botella entera
 *   · **con receta**: las copas, que se hacen solas (50 ml de su botella, la dosis de la casa, y
 *     el «¿Con qué?»), y los cafés, que vienen hechos
 *
 * Lo que guarda es lo de siempre: el plato en la carta y su escandallo, «tal cual» o con su
 * receta. Por eso el almacén descontará igual.
 */

import type { UnidadDeUso } from './referencia.ts';
import { sinAcentos } from './parecido.ts';
import { elGrupoDeLaCategoria } from './fiscal/para-hacienda.ts';

/**
 * Las dosis de la casa (0106, punto 6; Richi, 25-oct: «sí»). Cada local las cambia una vez. La del
 * café, 7 g (0185, 9.4; la maqueta de los cafés, «Dosis por café · 7 g»).
 */
export const DOSIS_DE_FABRICA = { copaMl: 50, copaDeVinoMl: 150, cafeG: 7 } as const;

/** Lo que se puede poner de dosis: de un chupito a una copa doble; de café, de 3 a 30 g. */
export const TOPES_DE_LA_DOSIS = { minimoMl: 10, maximoMl: 500, minimoG: 3, maximoG: 30 } as const;

export interface ProductoQueSeMira {
  readonly nombre: string;
  readonly unidad: UnidadDeUso;
  readonly categoria: string | null;
  /**
   * El grupo de su categoría, si lo dice ella (0185, 1 · 3): Comida, Bebida u Otro artículo. Sin él,
   * lo que diga el nombre de la categoría.
   */
  readonly grupo?: string | null;
  /** Lo que trae cada unidad, si lo dice su ficha: la botella de vino, 750 ml. */
  readonly contenido?: { readonly cantidad: number; readonly unidad: UnidadDeUso } | null;
}

export interface RacionQueSePropone {
  readonly nombre: string;
  readonly cantidad: number;
  readonly unidad: UnidadDeUso;
  /** Encendida al proponerla (la jarra, no: se añade con un toque). */
  readonly puesta: boolean;
}

export type QueEsLaBebida = 'bebida' | 'botella_para_copas' | 'cafe' | 'no_es_bebida';

const DESTILADO =
  /(ginebra|^gin |ron |^ron$|whisky|whiskey|vodka|brandy|cognac|coñac|licor|tequila|orujo|pacharan|anis|aguardiente|ratafia|hierbas)/;
const DE_BARRIL = /(barril|grifo|de tirador)/;
const CERVEZA = /(cerveza|caña|lager|ipa|tercio|quinto|botellin)/;
const VINO =
  /(vino|cava|champan|champagne|rioja|ribera|verdejo|albarino|godello|rosado|crianza|reserva|txakoli|txacoli|tinto|blanco)/;
const AGUA = /(^agua|agua mineral|agua con gas|agua sin gas)/;
const REFRESCO =
  /(refresco|cola|tonica|limon|naranja|gaseosa|bitter|zumo|nestea|aquarius|ginger|soda|red bull|energetica)/;

/**
 * **Qué tipo de bebida es** (0190, apartado 2: la Mahou Roja iba a «Bebidas»). Como en los TPV
 * grandes, **manda la categoría del almacén**, que el dueño elige al darla de alta (0185, 1 · 3):
 * Aguas, Refrescos, Zumos, Cervezas, Vinos y cava, Licores y destilados. Solo si su categoría no lo
 * dice (las de antes, «Bebidas con alcohol»; o una que creó el local), **la marca**; y después, lo
 * que diga el nombre. Si nada lo dice, nulo: no se adivina.
 */
export type TipoDeBebida = 'agua' | 'refresco' | 'zumo' | 'cerveza' | 'vino' | 'destilado';

const POR_LA_CATEGORIA: readonly (readonly [RegExp, TipoDeBebida])[] = [
  [/^aguas?\b/, 'agua'],
  [/^refrescos?\b/, 'refresco'],
  [/^zumos?\b/, 'zumo'],
  [/^cervezas?\b/, 'cerveza'],
  [/^(vinos?|cavas?)\b/, 'vino'],
  [/^(licores?|destilados?)\b/, 'destilado'],
];

/**
 * **Las marcas que se ven en cualquier bar de España**, para lo que se dio de alta antes de las
 * categorías por tipo. Solo se miran en lo que ya está en las bebidas del almacén: «Estrella» o
 * «Victoria» no dicen nada en la cocina.
 */
const CERVEZA_POR_SU_MARCA =
  /\b(mahou|estrella|damm|voll ?damm|alhambra|san miguel|cruzcampo|amstel|heineken|ambar|moritz|keler|coronita|corona|guinness|paulaner|leffe|budweiser|desperados|turia|victoria|1906|radler|pilsner|stout|weiss|abadia|carlsberg|grimbergen|affligem|chimay|duvel|franziskaner|erdinger|peroni|moretti|bud|skol|steinburg|ladron de manzanas)\b/;
const VINO_POR_SU_MARCA =
  /\b(rueda|priorat|penedes|somontano|jumilla|bierzo|toro|tempranillo|garnacha|mencia|moscato|lambrusco|sangria|tinto de verano|freixenet|codorniu|moet|marques de|vina|protos|pago de)\b/;
const REFRESCO_POR_SU_MARCA =
  /\b(coca|pepsi|fanta|sprite|kas|schweppes|7 ?up|seven up|trina|mirinda|fever.?tree|monster|burn|lipton|nestea|aquarius|appletiser|bitter kas|casera|la casera|mosto)\b/;
const AGUA_POR_SU_MARCA =
  /\b(font ?vella|lanjaron|bezoya|solan de cabras|vichy|san pellegrino|perrier|evian|aquabona|cabreiroa|mondariz|fuente liviana|veri)\b/;
const DESTILADO_POR_SU_MARCA =
  /\b(beefeater|bombay|tanqueray|hendrick.?s|puerto de indias|larios|seagram.?s|barcelo|brugal|bacardi|havana|cacique|legendario|johnnie|ballantine.?s|dyc|cutty|jack daniel.?s|jameson|absolut|smirnoff|eristoff|grey goose|baileys|jagermeister|cointreau|malibu|ruavieja|tequila)\b/;

export function elTipoDeLaBebida(producto: ProductoQueSeMira): TipoDeBebida | null {
  const categoria = sinAcentos(producto.categoria ?? '').trim();
  for (const [patron, tipo] of POR_LA_CATEGORIA) if (patron.test(categoria)) return tipo;
  const nombre = sinAcentos(producto.nombre);
  if (AGUA.test(nombre) || AGUA_POR_SU_MARCA.test(nombre)) return 'agua';
  if (CERVEZA.test(nombre) || CERVEZA_POR_SU_MARCA.test(nombre)) return 'cerveza';
  if (VINO.test(nombre) || VINO_POR_SU_MARCA.test(nombre)) return 'vino';
  if (DESTILADO.test(`${nombre} `) || DESTILADO_POR_SU_MARCA.test(nombre)) return 'destilado';
  if (/\bzumos?\b/.test(nombre)) return 'zumo';
  if (REFRESCO.test(nombre) || REFRESCO_POR_SU_MARCA.test(nombre)) return 'refresco';
  return null;
}

const LA_CATEGORIA_DE_CADA_TIPO: Readonly<Record<TipoDeBebida, string>> = {
  agua: 'Aguas',
  refresco: 'Refrescos',
  zumo: 'Zumos',
  cerveza: 'Cervezas',
  vino: 'Vinos y cava',
  destilado: 'Licores y destilados',
};

/**
 * **La categoría del almacén que se propone para una bebida nueva**, por su nombre o su marca: al
 * dar de alta una «Mahou Roja» y decir que es una bebida, sale «Cervezas» marcada (se cambia con un
 * toque). Nulo si el nombre no lo dice: entonces se elige, como siempre.
 */
export function laCategoriaQueSeProponeParaLaBebida(nombre: string): string | null {
  const tipo = elTipoDeLaBebida({ nombre, unidad: 'ud', categoria: null });
  return tipo === null ? null : LA_CATEGORIA_DE_CADA_TIPO[tipo];
}

/**
 * **Si el producto está en las bebidas del almacén.** Hasta la 0185 eran dos categorías, «Bebidas sin
 * alcohol» y «Bebidas con alcohol»; ahora son siete (Aguas, Refrescos, Zumos, Cervezas, Vinos y
 * cava, Licores y destilados, Café e infusiones) y las que cree cada local en Bebida. Las de antes
 * siguen valiendo: un local puede no haberlas movido todas.
 */
function esDeBebidas(producto: ProductoQueSeMira): boolean {
  if (producto.categoria === null) return false;
  if (producto.grupo !== undefined && producto.grupo !== null) return producto.grupo === 'bebida';
  return (
    sinAcentos(producto.categoria).startsWith('bebidas') ||
    elGrupoDeLaCategoria(producto.categoria) === 'bebida'
  );
}

/** Qué es un producto del almacén para «Monta tus bebidas». */
export function queEsLaBebida(producto: ProductoQueSeMira): QueEsLaBebida {
  const categoria = sinAcentos(producto.categoria ?? '');
  if (categoria.startsWith('cafe')) return 'cafe';
  if (!esDeBebidas(producto)) return 'no_es_bebida';
  const nombre = sinAcentos(producto.nombre);
  // El vino de cocinar está en las bebidas del almacén, pero no se vende.
  if (/cocinar|cocina$/.test(nombre)) return 'no_es_bebida';
  if (elTipoDeLaBebida(producto) === 'destilado') return 'botella_para_copas';
  return 'bebida';
}

/** Si se puede medir en mililitros: en ml, o por unidades que dicen lo que traen en ml. */
function enMililitros(producto: ProductoQueSeMira): boolean {
  if (producto.unidad === 'ml' || producto.unidad === 'l') return true;
  const contenido = producto.contenido ?? null;
  return contenido !== null && (contenido.unidad === 'ml' || contenido.unidad === 'l');
}

/**
 * **Cómo se propone venderla** (0106, 19): sus raciones, con su nombre y lo que lleva cada una.
 * Una botella de vino que no dice lo que trae se vende entera: para venderla por copas, su ficha
 * del almacén tiene que decirlo (no se adivina, Plan, M9).
 */
export function lasRacionesQueSeProponen(
  producto: ProductoQueSeMira,
  copaDeVinoMl: number = DOSIS_DE_FABRICA.copaDeVinoMl,
): readonly RacionQueSePropone[] {
  const nombre = sinAcentos(producto.nombre);
  const ml = enMililitros(producto);
  const tipo = elTipoDeLaBebida(producto);
  if (tipo === 'cerveza' && (DE_BARRIL.test(nombre) || producto.unidad === 'ml')) {
    return [
      { nombre: 'Caña', cantidad: 200, unidad: 'ml', puesta: true },
      { nombre: 'Doble', cantidad: 330, unidad: 'ml', puesta: true },
      { nombre: 'Jarra', cantidad: 500, unidad: 'ml', puesta: false },
    ];
  }
  if (tipo === 'vino' && !/(vermut|vermouth|sangria|tinto de verano)/.test(nombre)) {
    const botella: RacionQueSePropone =
      producto.unidad === 'ud'
        ? { nombre: 'Botella', cantidad: 1, unidad: 'ud', puesta: true }
        : { nombre: 'Botella', cantidad: 750, unidad: 'ml', puesta: false };
    return ml
      ? [{ nombre: 'Copa', cantidad: copaDeVinoMl, unidad: 'ml', puesta: true }, botella]
      : [botella];
  }
  if (producto.unidad === 'ud') {
    return [{ nombre: 'Entera', cantidad: 1, unidad: 'ud', puesta: true }];
  }
  // Lo que se lleva a granel: el vermut, de 100 ml; el zumo, un vaso. Se cambia al montarlo.
  if (/(vermut|vermouth)/.test(nombre)) {
    return [{ nombre: 'Vaso', cantidad: 100, unidad: 'ml', puesta: true }];
  }
  return [{ nombre: 'Vaso', cantidad: 200, unidad: 'ml', puesta: true }];
}

/** El nombre del botón de cada ración: «Caña», «Rioja crianza · copa», «Coca-Cola». */
export function elNombreDeLaRacion(
  producto: string,
  racion: RacionQueSePropone,
  cuantas: number,
): string {
  if (racion.nombre === 'Entera' || cuantas === 1) return producto;
  if (racion.nombre === 'Caña' || racion.nombre === 'Doble' || racion.nombre === 'Jarra') {
    return racion.nombre;
  }
  return `${producto} · ${racion.nombre.toLocaleLowerCase('es')}`;
}

/** En qué página del TPV va: Refrescos, Cervezas, Vinos… El agua, a «Pan y agua» (0112). */
export function laPaginaDeLaBebida(producto: ProductoQueSeMira): string {
  switch (elTipoDeLaBebida(producto)) {
    case 'agua':
      return 'Pan y agua';
    case 'cerveza':
      return 'Cervezas';
    case 'vino':
      return 'Vinos';
    case 'refresco':
    case 'zumo':
      return 'Refrescos';
    default:
      return 'Bebidas';
  }
}

/** Si un producto sirve para el «¿Con qué?» de las copas: un refresco que se cuenta por unidades. */
export function sirveParaLasCopas(producto: ProductoQueSeMira): boolean {
  return (
    esDeBebidas(producto) &&
    producto.unidad === 'ud' &&
    (elTipoDeLaBebida(producto) === 'refresco' || elTipoDeLaBebida(producto) === 'zumo')
  );
}

// ── Los cafés, sin escandallos (0106, 23; 0185, 5.3) ───────────────────────────

/** Lo que puede llevar un café, por lo que se busca en el almacén. */
export type LoQueLlevaUnCafe =
  | 'cafe'
  | 'descafeinado'
  | 'leche'
  | 'leche_condensada'
  | 'brandy'
  | 'cacao'
  | 'te'
  | 'manzanilla'
  | 'poleo';

export interface CafeDeSerie {
  readonly clave: string;
  readonly nombre: string;
  /**
   * Lo que lleva, por lo que se busca en el almacén. **El café va en la dosis de la casa** (7 g, se
   * cambia una vez): su cantidad aquí es la de fábrica, y `loQueLlevaElCafe` pone la del local.
   */
  readonly lleva: readonly {
    readonly que: LoQueLlevaUnCafe;
    readonly cantidad: number;
    readonly unidad: UnidadDeUso;
  }[];
  /** Encendido al proponerlo: lo que sirve casi cualquier bar. */
  readonly puesto: boolean;
}

const CAFE = { que: 'cafe', cantidad: DOSIS_DE_FABRICA.cafeG, unidad: 'g' } as const;

/**
 * **Los cafés de serie** (la maqueta «Elaborada · tus cafés»), con sus cantidades típicas: la dosis
 * de café de la casa; 30, 100, 120 o 180 ml de leche; 30 g de leche condensada en el bombón y 30 ml
 * de brandy en el carajillo. Las infusiones, una bolsita.
 */
export const CAFES_DE_SERIE: readonly CafeDeSerie[] = [
  { clave: 'solo', nombre: 'Café solo', lleva: [CAFE], puesto: true },
  {
    clave: 'cortado',
    nombre: 'Cortado',
    lleva: [CAFE, { que: 'leche', cantidad: 30, unidad: 'ml' }],
    puesto: true,
  },
  {
    clave: 'con_leche',
    nombre: 'Café con leche',
    lleva: [CAFE, { que: 'leche', cantidad: 120, unidad: 'ml' }],
    puesto: true,
  },
  {
    clave: 'con_leche_vaso',
    nombre: 'Café con leche en vaso',
    lleva: [CAFE, { que: 'leche', cantidad: 180, unidad: 'ml' }],
    puesto: false,
  },
  { clave: 'americano', nombre: 'Americano', lleva: [CAFE], puesto: true },
  {
    clave: 'descafeinado',
    nombre: 'Descafeinado',
    lleva: [{ que: 'descafeinado', cantidad: DOSIS_DE_FABRICA.cafeG, unidad: 'g' }],
    puesto: true,
  },
  {
    clave: 'bombon',
    nombre: 'Bombón',
    lleva: [CAFE, { que: 'leche_condensada', cantidad: 30, unidad: 'g' }],
    puesto: true,
  },
  {
    clave: 'carajillo',
    nombre: 'Carajillo',
    lleva: [CAFE, { que: 'brandy', cantidad: 30, unidad: 'ml' }],
    puesto: true,
  },
  {
    clave: 'capuchino',
    nombre: 'Capuchino',
    lleva: [CAFE, { que: 'leche', cantidad: 100, unidad: 'ml' }],
    puesto: false,
  },
  { clave: 'te', nombre: 'Té', lleva: [{ que: 'te', cantidad: 1, unidad: 'ud' }], puesto: true },
  {
    clave: 'manzanilla',
    nombre: 'Manzanilla',
    lleva: [{ que: 'manzanilla', cantidad: 1, unidad: 'ud' }],
    puesto: true,
  },
  {
    clave: 'poleo',
    nombre: 'Poleo menta',
    lleva: [{ que: 'poleo', cantidad: 1, unidad: 'ud' }],
    puesto: false,
  },
  {
    clave: 'cola_cao',
    nombre: 'Cola Cao',
    lleva: [
      { que: 'leche', cantidad: 180, unidad: 'ml' },
      { que: 'cacao', cantidad: 15, unidad: 'g' },
    ],
    puesto: false,
  },
];

/** Lo que lleva un café con la dosis de café de la casa: la de fábrica (7 g) se cambia por la suya. */
export function loQueLlevaElCafe(
  cafe: Pick<CafeDeSerie, 'lleva'>,
  dosisG: number,
): CafeDeSerie['lleva'] {
  return cafe.lleva.map((l) =>
    l.que === 'cafe' || l.que === 'descafeinado' ? { ...l, cantidad: dosisG } : l,
  );
}

/**
 * **Lo que cuesta más o menos cada cosa** (0106: que.es, la leche a 1 €/l; la maqueta: el kilo de
 * café a 18 €). Solo para lo que aún no está en el almacén, y **la pantalla dice que es aproximado**:
 * el coste de verdad sale en cuanto está (la maqueta: «Mientras no los pongas, sale el coste
 * aproximado de hoy, diciendo que lo es»). En céntimos por gramo, mililitro o unidad.
 */
const LO_QUE_CUESTA_MAS_O_MENOS: Readonly<Record<LoQueLlevaUnCafe, number>> = {
  cafe: 1.8,
  descafeinado: 2,
  leche: 0.1,
  leche_condensada: 0.43,
  brandy: 1.1,
  cacao: 0.6,
  te: 8,
  manzanilla: 8,
  poleo: 8,
};

/** Lo que cuesta más o menos una cosa de un café, en céntimos, si no está en el almacén. */
export function loQueCuestaMasOMenos(linea: CafeDeSerie['lleva'][number]): number {
  return LO_QUE_CUESTA_MAS_O_MENOS[linea.que] * linea.cantidad;
}

const BUSCA: Readonly<Record<LoQueLlevaUnCafe, RegExp>> = {
  cafe: /^cafe(?!.*descafeinado)/,
  descafeinado: /descafeinado/,
  leche: /^leche (entera|semi|desnatada)|^leche$/,
  leche_condensada: /leche condensada/,
  brandy: /(brandy|conac|cognac|veterano|soberano|torres 5|fundador)/,
  cacao: /(cacao|cola ?cao)/,
  te: /^te( |$)|te negro|te verde/,
  manzanilla: /manzanilla/,
  poleo: /poleo/,
};

/** El producto del almacén que hace de cada cosa de un café: el primero que se llama así. */
export function elProductoDelCafe<T extends { readonly nombre: string }>(
  que: CafeDeSerie['lleva'][number]['que'],
  productos: readonly T[],
): T | null {
  return productos.find((p) => BUSCA[que].test(sinAcentos(p.nombre))) ?? null;
}
