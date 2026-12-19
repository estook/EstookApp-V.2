import { sinAcentos } from '@estook/dominio';

/**
 * **Las bebidas de marca, con su logo** (0199, punto 24; la maqueta «las-bebidas-de-marca»). Los logos
 * los dio Richi y van en `public/nuestras-fotos/`. **Cada logo, solo en la bebida de esa marca**: la ley
 * deja nombrar el producto de otro para decir cuál es, y nada más (lo investigado, «el logo de una marca»).
 *
 * Por eso, ante la duda **no se elige**: «Fanta» a secas no dice si es de naranja o de limón, la de uva
 * no la tenemos, y un «Brugal con Coca-Cola» no es una Coca-Cola.
 */

export type GrupoDeMarcas = 'Refrescos' | 'Té e isotónicas' | 'Cervezas';

export interface Marca {
  readonly id: string;
  readonly nombre: string;
  /** Las que se enseñan juntas: las tres de Coca-Cola. */
  readonly familia: string;
  readonly grupo: GrupoDeMarcas;
}

const marca = (id: string, nombre: string, familia: string, grupo: GrupoDeMarcas): Marca => ({
  id,
  nombre,
  familia,
  grupo,
});

export const MARCAS: readonly Marca[] = [
  marca('coca-cola', 'Coca-Cola', 'Coca-Cola', 'Refrescos'),
  marca('coca-cola-light', 'Coca-Cola light', 'Coca-Cola', 'Refrescos'),
  marca('coca-cola-zero', 'Coca-Cola Zero', 'Coca-Cola', 'Refrescos'),
  marca('pepsi', 'Pepsi', 'Pepsi', 'Refrescos'),
  marca('pepsi-zero', 'Pepsi Zero', 'Pepsi', 'Refrescos'),
  marca('fanta-naranja', 'Fanta naranja', 'Fanta', 'Refrescos'),
  marca('fanta-limon', 'Fanta limón', 'Fanta', 'Refrescos'),
  marca('kas-naranja', 'Kas naranja', 'Kas', 'Refrescos'),
  marca('kas-limon', 'Kas limón', 'Kas', 'Refrescos'),
  marca('sprite', 'Sprite', 'Sprite', 'Refrescos'),
  marca('7up', '7Up', '7Up', 'Refrescos'),
  marca('schweppes', 'Schweppes', 'Schweppes', 'Refrescos'),
  marca('red-bull', 'Red Bull', 'Red Bull', 'Refrescos'),
  marca('nestea', 'Nestea', 'Nestea', 'Té e isotónicas'),
  marca('lipton', 'Lipton', 'Lipton', 'Té e isotónicas'),
  marca('fuze-tea-limon', 'Fuze Tea limón', 'Fuze Tea', 'Té e isotónicas'),
  marca('aquarius', 'Aquarius', 'Aquarius', 'Té e isotónicas'),
  marca('aquarius-naranja', 'Aquarius naranja', 'Aquarius', 'Té e isotónicas'),
  marca('estrella-galicia', 'Estrella Galicia', 'Estrella Galicia', 'Cervezas'),
  marca('1906', '1906', '1906', 'Cervezas'),
  marca('mahou', 'Mahou', 'Mahou', 'Cervezas'),
  marca('heineken', 'Heineken', 'Heineken', 'Cervezas'),
];

/** Qué sabores no tienen su logo: con ellos se ofrece la familia, y se elige a mano. */
const OTRO_SABOR =
  /\b(uva|fresa|pina|mango|maracuya|melocoton|frambuesa|frutas?|tropical|sandia|cereza|cherry|vainilla|vanilla|lima|manzana|pomelo|mora|coco)\b/;
const NARANJA = /\bnaranjas?\b/;
const LIMON = /\blimon(es)?\b/;
const ZERO = /\b(zero|sin azucar(es)?)\b/;
const LIGHT = /\blight\b/;

/** Lo que dice cada familia del nombre: el logo exacto, o nulo si no se sabe cuál. */
const FAMILIAS: readonly {
  readonly familia: string;
  readonly patron: RegExp;
  readonly cual: (nombre: string) => string | null;
}[] = [
  {
    familia: 'Coca-Cola',
    patron: /\b(coca[ -]?colas?|cocas?|coke)\b/,
    cual: (n) =>
      OTRO_SABOR.test(n) || LIMON.test(n) || NARANJA.test(n)
        ? null
        : ZERO.test(n)
          ? 'coca-cola-zero'
          : LIGHT.test(n)
            ? 'coca-cola-light'
            : 'coca-cola',
  },
  {
    familia: 'Pepsi',
    patron: /\bpepsi(cola)?\b/,
    cual: (n) =>
      OTRO_SABOR.test(n) || LIGHT.test(n) || LIMON.test(n)
        ? null
        : ZERO.test(n)
          ? 'pepsi-zero'
          : /\bmax\b/.test(n)
            ? null
            : 'pepsi',
  },
  { familia: 'Fanta', patron: /\bfantas?\b/, cual: deNaranjaODeLimon('fanta') },
  // El Bitter Kas es otra bebida, con otro logo.
  { familia: 'Kas', patron: /^(?!.*\bbitter\b).*\bkas\b/, cual: deNaranjaODeLimon('kas') },
  { familia: 'Sprite', patron: /\bsprite\b/, cual: () => 'sprite' },
  { familia: '7Up', patron: /\b(7 ?-?up|seven ?-?up)\b/, cual: () => '7up' },
  { familia: 'Schweppes', patron: /\bsch?weppes\b/, cual: () => 'schweppes' },
  { familia: 'Red Bull', patron: /\bred ?bull\b/, cual: () => 'red-bull' },
  { familia: 'Nestea', patron: /\bnestea\b/, cual: () => 'nestea' },
  { familia: 'Lipton', patron: /\blipton\b/, cual: () => 'lipton' },
  {
    familia: 'Fuze Tea',
    patron: /\bfuze ?tea\b/,
    cual: (n) => (LIMON.test(n) && !OTRO_SABOR.test(n) ? 'fuze-tea-limon' : null),
  },
  {
    familia: 'Aquarius',
    patron: /\baquarius\b/,
    cual: (n) => (OTRO_SABOR.test(n) ? null : NARANJA.test(n) ? 'aquarius-naranja' : 'aquarius'),
  },
  // «Estrella» a secas, no: en media España es la Damm.
  { familia: 'Estrella Galicia', patron: /\bestrella galicia\b/, cual: () => 'estrella-galicia' },
  { familia: '1906', patron: /\b1906\b/, cual: () => '1906' },
  { familia: 'Mahou', patron: /\bmahou\b/, cual: () => 'mahou' },
  { familia: 'Heineken', patron: /\bheineken\b/, cual: () => 'heineken' },
];

function deNaranjaODeLimon(cual: 'fanta' | 'kas'): (nombre: string) => string | null {
  return (n) => {
    if (OTRO_SABOR.test(n) || NARANJA.test(n) === LIMON.test(n)) return null;
    return NARANJA.test(n) ? `${cual}-naranja` : `${cual}-limon`;
  };
}

/** Una copa, un cubata o un calimocho llevan el refresco dentro: no son ese refresco. */
const ES_UNA_MEZCLA =
  /\b(con|y|o|cubatas?|cubalibres?|combinados?|calimochos?|kalimotxos?|copas?|chupitos?|cocteles|coctel|gin|ginebra|ron|whisky|whiskey|vodka|tequila|brandy|licor|vermut|vermouth|tinto|vino|sangria|clara|brugal|barcelo|bacardi|havana|larios|beefeater|tanqueray|seagrams?|ballantines?|jameson|dyc|absolut|jagermeister|malibu)\b|[+/&]/;

/** Marcas que no tenemos: si el nombre dice una, no se mira el almacén. */
const DE_OTRA_MARCA =
  /\b(damm|alhambra|san miguel|cruzcampo|amstel|ambar|moritz|keler|corona|coronita|guinness|paulaner|budweiser|desperados|turia|victoria|monster|burn|trina|casera|mirinda|royal bliss|fever|bitter|estrella)\b/;

export interface LaMarcaQueSale {
  /** La exacta. Nula si se sabe la familia pero no cuál («Fanta» a secas). */
  readonly marca: Marca | null;
  readonly familia: string;
}

/** La marca que dice un nombre. Nula si no dice ninguna, o si dice más de una. */
export function laMarcaDelNombre(nombre: string): LaMarcaQueSale | null {
  // «1906» de Estrella Galicia es la 1906: su logo es otro. Y «0,0» se lee igual que «sin».
  const limpio = sinAcentos(nombre)
    .replace(/[·().,'’´`-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (ES_UNA_MEZCLA.test(limpio)) return null;
  const salen = FAMILIAS.filter((f) => f.patron.test(limpio));
  const suyas =
    salen.length === 2 && salen.some((f) => f.familia === '1906')
      ? salen.filter((f) => f.familia !== 'Estrella Galicia')
      : salen;
  const unica = suyas.length === 1 ? suyas[0] : undefined;
  if (unica === undefined) return null;
  const id = unica.cual(limpio);
  return { familia: unica.familia, marca: MARCAS.find((m) => m.id === id) ?? null };
}

export interface LaFotoQueSePropone extends LaMarcaQueSale {
  /** Por qué: se dice siempre, para que se vea de un vistazo si acierta. */
  readonly porque: 'nombre' | 'almacen';
}

/**
 * **La marca de una bebida**: por su nombre, y si no dice ninguna, por el producto del almacén que se
 * vende tal cual (la caña no dice de quién es, pero su barril sí). Lo de comer, nunca: un pollo a la
 * Coca-Cola no es una Coca-Cola.
 */
export function laMarcaDeLaBebida(bebida: {
  readonly nombre: string;
  readonly esBebida: boolean;
  readonly delAlmacen: string | null;
}): LaFotoQueSePropone | null {
  if (!bebida.esBebida) return null;
  const porNombre = laMarcaDelNombre(bebida.nombre);
  if (porNombre !== null) return { ...porNombre, porque: 'nombre' };
  const nombre = sinAcentos(bebida.nombre);
  if (
    bebida.delAlmacen === null ||
    DE_OTRA_MARCA.test(nombre) ||
    ES_UNA_MEZCLA.test(nombre) ||
    FAMILIAS.some((f) => f.patron.test(nombre.replace(/-/g, ' ')))
  ) {
    return null;
  }
  const porAlmacen = laMarcaDelNombre(bebida.delAlmacen);
  return porAlmacen === null ? null : { ...porAlmacen, porque: 'almacen' };
}

/** Las de la misma familia, para cambiar de una a otra con un toque. */
export function lasDeLaFamilia(familia: string): readonly Marca[] {
  return MARCAS.filter((m) => m.familia === familia);
}
