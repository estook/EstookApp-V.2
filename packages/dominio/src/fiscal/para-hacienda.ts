import type { CategoriaFiscal } from './vocabulario.ts';

/**
 * **Qué es cada plato para Hacienda** (0185).
 *
 * En el local todo es restauración y va al mismo tipo (el 10 % en la península). Para llevar y a
 * domicilio es una entrega de bienes, y cada cosa va al suyo: la comida al 10 %, el pan sin
 * elaborar al 4 %, y el alcohol y los refrescos con azúcar o edulcorante al 21 % (lo investigado,
 * A11 y A28 a A30). Por eso cada plato tiene que saber **qué es**, y por eso Estook lo propone solo.
 *
 * **Lo que no se sabe seguro no se adivina**: sale «Por revisar», con sus dos opciones, y mientras
 * nadie lo mira se vende al tipo más alto de las dos. Si Estook se equivoca, que sea a favor de
 * Hacienda, nunca en contra.
 *
 * Aquí no hay porcentajes: los pone el motor fiscal con las reglas del territorio del local.
 */

/** Lo primero que se pregunta al crear algo. */
export const LO_QUE_PUEDE_SER = ['comida', 'bebida', 'otro_articulo'] as const;
export type LoQuePuedeSer = (typeof LO_QUE_PUEDE_SER)[number];

export interface TipoParaHacienda {
  readonly categoria: CategoriaFiscal;
  readonly queEs: LoQuePuedeSer;
  /** Como sale en la pantalla, con sus palabras de la maqueta aprobada. */
  readonly nombre: string;
  readonly ejemplos: string;
  /** El color, siempre el mismo en la app y en el TPV. */
  readonly color: 'ambar' | 'trigo' | 'turquesa' | 'rojo' | 'morado' | 'pizarra';
}

/** **Los seis tipos**, en el orden de la maqueta. */
export const TIPOS_PARA_HACIENDA: readonly TipoParaHacienda[] = [
  {
    categoria: 'alimento',
    queEs: 'comida',
    nombre: 'Comida elaborada',
    ejemplos: 'Hamburguesa, croquetas, tarta, bocadillo, tostada',
    color: 'ambar',
  },
  {
    categoria: 'alimento_basico',
    queEs: 'comida',
    nombre: 'Pan y básicos sin elaborar',
    ejemplos: 'Pan, leche, huevos, queso, fruta, verdura',
    color: 'trigo',
  },
  {
    categoria: 'bebida_refrescante',
    queEs: 'bebida',
    nombre: 'Bebida sin alcohol',
    ejemplos: 'Agua, café, infusión, zumo natural, batido, horchata',
    color: 'turquesa',
  },
  {
    categoria: 'bebida_refrescante_azucarada',
    queEs: 'bebida',
    nombre: 'Refresco o zumo con azúcar o edulcorante',
    ejemplos: 'Coca-Cola, también Zero; tónica; zumo envasado azucarado',
    color: 'rojo',
  },
  {
    categoria: 'bebida_alcoholica',
    queEs: 'bebida',
    nombre: 'Bebida con alcohol',
    ejemplos: 'Cerveza (también sin alcohol y 0,0), vino, copas, carajillo',
    color: 'morado',
  },
  {
    categoria: 'otros',
    queEs: 'otro_articulo',
    nombre: 'Otro artículo',
    ejemplos: 'Taza, camiseta, delantal: no se come ni se bebe',
    color: 'pizarra',
  },
];

export function elTipoParaHacienda(categoria: CategoriaFiscal): TipoParaHacienda {
  const tipo = TIPOS_PARA_HACIENDA.find((t) => t.categoria === categoria);
  if (tipo === undefined) throw new Error(`«${categoria}» no es un tipo para Hacienda.`);
  return tipo;
}

/**
 * **El orden para «el tipo más alto»**, el de para llevar en la península: lo que va al 21 %, luego
 * lo que va al 10 % y luego el pan y los básicos, al 4 %. Sirve para elegir, entre dos dudosos, el
 * que nunca paga de menos.
 */
const ALTURA: Readonly<Record<CategoriaFiscal, number>> = {
  bebida_alcoholica: 3,
  bebida_refrescante_azucarada: 3,
  otros: 3,
  alimento: 2,
  bebida_refrescante: 2,
  alimento_basico: 1,
};

/** De dos, la que paga más para llevar. */
export function laMasAlta(a: CategoriaFiscal, b: CategoriaFiscal): CategoriaFiscal {
  return ALTURA[b] > ALTURA[a] ? b : a;
}

// ── Lo que propone Estook ────────────────────────────────────────────────────────────

export interface LoQueSabeEstookDeUnPlato {
  readonly nombre: string;
  /** El nombre de su sección de la carta, si tiene. */
  readonly seccion: string | null;
  /**
   * Lo que es para Hacienda lo que lleva del almacén (su escandallo). Una caña lleva la cerveza del
   * barril; un café con leche, el café y la leche.
   */
  readonly delAlmacen: readonly CategoriaFiscal[];
}

export interface LoQuePropone {
  /** Lo que se usa mientras nadie lo cambie: en lo dudoso, la más alta de las dos. */
  readonly categoria: CategoriaFiscal;
  /** La otra opción, si no lo sabe seguro: entonces sale «Por revisar». */
  readonly dudaCon: CategoriaFiscal | null;
  /** Por qué, en corto: «Por su nombre», «Es pan, sin nada más»… */
  readonly porque: string;
}

/** Sin mayúsculas ni acentos, con espacios sencillos: «Café con Leche» → «cafe con leche». */
function llano(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ,.]+/g, ' ')
    .trim();
}

/** ¿Lleva alguna de estas palabras, enteras? «cana» no está en «canasta». */
function lleva(texto: string, palabras: readonly string[]): boolean {
  return palabras.some((p) => new RegExp(`(^| )${p}( |$)`).test(texto));
}

function empiezaPor(texto: string, palabras: readonly string[]): boolean {
  return palabras.some((p) => new RegExp(`^${p}( |$)`).test(texto));
}

/** Las secciones que son de beber: «Bebidas», «Cervezas», «Vinos», «Cafés e infusiones»… */
const SECCION_DE_BEBER = [
  'bebida',
  'bebidas',
  'refresco',
  'refrescos',
  'cerveza',
  'cervezas',
  'vino',
  'vinos',
  'bodega',
  'cava',
  'cavas',
  'cafe',
  'cafes',
  'cafeteria',
  'infusion',
  'infusiones',
  'copa',
  'copas',
  'coctel',
  'cocteles',
  'cocteleria',
  'combinados',
  'licor',
  'licores',
  'destilados',
  'chupitos',
  'zumo',
  'zumos',
  'agua',
  'aguas',
  'batidos',
  'sidras',
];

/** Con alcohol, sin duda (A29: por poco que lleve; también la cerveza «sin alcohol» y la 0,0). */
const CON_ALCOHOL = [
  'cerveza',
  'cervezas',
  'cana',
  'canas',
  'tercio',
  'quinto',
  'botellin',
  'clara',
  'claras',
  'jarra de cerveza',
  'vino',
  'vinos',
  'tinto',
  'rosado',
  'verdejo',
  'albarino',
  'godello',
  'rioja',
  'ribera',
  'txakoli',
  'lambrusco',
  'cava',
  'champan',
  'champagne',
  'sidra',
  'vermut',
  'vermu',
  'gin',
  'ginebra',
  'gintonic',
  'ron',
  'whisky',
  'vodka',
  'tequila',
  'mezcal',
  'brandy',
  'cognac',
  'licor',
  'orujo',
  'pacharan',
  'chupito',
  'chupitos',
  'mojito',
  'sangria',
  'kalimotxo',
  'calimocho',
  'daiquiri',
  'caipirinha',
  'cubata',
  'carajillo',
  'aperol',
  'spritz',
  'martini',
  'rebujito',
  'jagermeister',
  'baileys',
  'irlandes',
  'mahou',
  'estrella',
  'heineken',
  'alhambra',
  'amstel',
  'coronita',
  'guinness',
  'moscatel',
  'oporto',
  'jerez',
];

/** Refrescos y zumos con azúcar o edulcorante añadido (A30: también los «zero» y la tónica). */
const CON_AZUCAR = [
  'coca cola',
  'cocacola',
  'pepsi',
  'fanta',
  'sprite',
  'seven up',
  '7up',
  'tonica',
  'schweppes',
  'kas',
  'bitter',
  'trina',
  'nestea',
  'aquarius',
  'red bull',
  'redbull',
  'monster',
  'ginger ale',
  'gaseosa',
  'refresco',
  'refrescos',
  'zero',
  'light',
  'cola',
];

/** Sin alcohol y sin azúcar añadido: al 10 % también para llevar (A30, V1511-21). */
const SIN_NADA = [
  'agua',
  'cafe',
  'cafes',
  'cortado',
  'capuchino',
  'cappuccino',
  'expreso',
  'espresso',
  'americano',
  'descafeinado',
  'te',
  'infusion',
  'manzanilla',
  'poleo',
  'tila',
  'rooibos',
  'chocolate',
  'colacao',
  'cola cao',
  'leche',
  'batido',
  'batidos',
  'smoothie',
  'horchata',
  'granizado',
  'zumo natural',
  'zumo de naranja natural',
  'naranja natural',
  'exprimido',
  'kefir',
];

/** Lo que puede llevar alcohol o no: se pregunta. */
const PUEDE_LLEVAR_ALCOHOL = ['kombucha'];
/** Lo que puede llevar azúcar o no: se pregunta. */
const PUEDE_LLEVAR_AZUCAR = ['limonada', 'zumo', 'zumos', 'mosto', 'nectar'];
/**
 * **El té frío**: el de botella lleva azúcar (21 % para llevar); el hecho en casa, puede que no. Se
 * mira antes que «té», que es la infusión caliente, sin nada.
 */
const TE_FRIO = ['te frio', 'te helado', 'ice tea', 'iced tea'];

/** Lo que no se come ni se bebe. */
const OTRO_ARTICULO = [
  'camiseta',
  'sudadera',
  'gorra',
  'taza',
  'delantal',
  'llavero',
  'merchandising',
  'tarjeta regalo',
];

/** El pan, sin nada más (A28): todo el pan del Real Decreto 308/2019. */
const PAN = [
  'pan',
  'barra',
  'barra de pan',
  'media barra',
  'baguette',
  'hogaza',
  'chapata',
  'mollete',
  'panecillo',
  'bollo de pan',
  'pan de molde',
];
/** Con esto ya no es pan: es comida elaborada (un pan con tomate, una tostada). */
const YA_ELABORADO = [
  'con',
  'tostada',
  'tostado',
  'tomate',
  'ajo',
  'bocadillo',
  'relleno',
  'rellena',
  'frito',
  'torrija',
  'mantequilla',
  'aceite',
];
/** Un básico que se puede vender sin más o preparado: se pregunta. */
const BASICO_DUDOSO = ['queso', 'quesos', 'fruta', 'frutas', 'fruta de temporada'];
/** El queso o la fruta ya preparados: comida elaborada, sin duda. */
const BASICO_PREPARADO = [
  'tarta',
  'croqueta',
  'croquetas',
  'frito',
  'fritos',
  'fundido',
  'gratinado',
  'plancha',
  'salsa',
  'macedonia',
  'helado',
  'brocheta',
  'ensalada',
];

const BEBIDAS: readonly CategoriaFiscal[] = [
  'bebida_alcoholica',
  'bebida_refrescante',
  'bebida_refrescante_azucarada',
];

function seguro(categoria: CategoriaFiscal, porque: string): LoQuePropone {
  return { categoria, dudaCon: null, porque };
}

function dudoso(a: CategoriaFiscal, b: CategoriaFiscal, porque: string): LoQuePropone {
  const alta = laMasAlta(a, b);
  return { categoria: alta, dudaCon: alta === a ? b : a, porque };
}

/** Una bebida: con alcohol, con azúcar o sin nada. */
function queBebidaEs(nombre: string, delAlmacen: readonly CategoriaFiscal[]): LoQuePropone {
  if (delAlmacen.includes('bebida_alcoholica') || lleva(nombre, CON_ALCOHOL)) {
    return seguro(
      'bebida_alcoholica',
      delAlmacen.includes('bebida_alcoholica') ? 'Lleva alcohol del almacén' : 'Lleva alcohol',
    );
  }
  if (lleva(nombre, PUEDE_LLEVAR_ALCOHOL)) {
    return dudoso('bebida_refrescante', 'bebida_alcoholica', 'Puede llevar algo de alcohol');
  }
  if (
    delAlmacen.includes('bebida_refrescante_azucarada') ||
    (lleva(nombre, CON_AZUCAR) && !lleva(nombre, SIN_NADA))
  ) {
    return seguro('bebida_refrescante_azucarada', 'Lleva azúcar o edulcorante');
  }
  if (lleva(nombre, TE_FRIO)) {
    return dudoso('bebida_refrescante', 'bebida_refrescante_azucarada', 'Puede llevar azúcar');
  }
  if (
    lleva(nombre, SIN_NADA) ||
    (delAlmacen.length > 0 && delAlmacen.every((c) => c === 'bebida_refrescante'))
  ) {
    return seguro('bebida_refrescante', 'Sin alcohol y sin azúcar añadido');
  }
  if (lleva(nombre, PUEDE_LLEVAR_AZUCAR)) {
    return dudoso('bebida_refrescante', 'bebida_refrescante_azucarada', 'Puede llevar azúcar');
  }
  // Una bebida que no se sabe qué lleva: se pregunta si tiene alcohol, y mientras, con él.
  return dudoso('bebida_refrescante', 'bebida_alcoholica', 'No se sabe si lleva alcohol');
}

/**
 * **Lo que propone Estook** para un plato que nadie ha dicho qué es: por su sección, por lo que
 * lleva del almacén y por su nombre. **Lo que lleva solo cuenta en las bebidas**: un pollo al vino
 * sigue siendo comida, y la comida siempre es restauración en el local.
 */
export function loQueProponeEstook(plato: LoQueSabeEstookDeUnPlato): LoQuePropone {
  const nombre = llano(plato.nombre);
  const seccion = llano(plato.seccion ?? '');

  // **Lo que no se come ni se bebe**, solo si no nombra nada de comer o de beber: «Chocolate a la
  // taza» o «Taza de café» son bebidas, y en la mesa pagarían el 21 % (0185, 1 · 2).
  const nombraAlgoDeBeber = lleva(nombre, [
    ...CON_ALCOHOL,
    ...CON_AZUCAR,
    ...SIN_NADA,
    ...PUEDE_LLEVAR_ALCOHOL,
    ...PUEDE_LLEVAR_AZUCAR,
  ]);
  if (lleva(nombre, OTRO_ARTICULO) && !nombraAlgoDeBeber) {
    return seguro('otros', 'No se come ni se bebe');
  }

  const deBeberPorLaSeccion = seccion !== '' && lleva(seccion, SECCION_DE_BEBER);
  const deBeberPorElAlmacen =
    plato.delAlmacen.length > 0 && plato.delAlmacen.every((c) => BEBIDAS.includes(c));
  // «Caña», «Vino de la casa», «Coca-Cola»: el nombre empieza por lo que es.
  const deBeberPorElNombre = empiezaPor(nombre, [
    ...CON_ALCOHOL,
    ...CON_AZUCAR,
    ...SIN_NADA,
    ...PUEDE_LLEVAR_ALCOHOL,
    ...PUEDE_LLEVAR_AZUCAR,
    'copa de',
    'botella de',
  ]);
  if (deBeberPorLaSeccion || deBeberPorElAlmacen) {
    return queBebidaEs(nombre, plato.delAlmacen);
  }
  if (deBeberPorElNombre) {
    // En una sección de comer, una bebida por su nombre es raro: se pregunta, y mientras, la alta.
    const bebida = queBebidaEs(nombre, plato.delAlmacen);
    if (seccion === '' || bebida.dudaCon !== null) return bebida;
    return bebida.categoria === 'bebida_refrescante'
      ? bebida
      : dudoso('alimento', bebida.categoria, 'Por su nombre parece una bebida');
  }

  // La comida.
  if (empiezaPor(nombre, PAN) && !lleva(nombre, YA_ELABORADO)) {
    return seguro('alimento_basico', 'Es pan, sin nada más');
  }
  if (lleva(nombre, BASICO_DUDOSO) && !lleva(nombre, BASICO_PREPARADO)) {
    return dudoso('alimento', 'alimento_basico', 'Puede venderse sin elaborar');
  }
  return seguro('alimento', 'Es comida elaborada');
}

export interface LaPreguntaDeLaDuda {
  readonly pregunta: string;
  /** Las dos opciones, con su texto corto: la primera, la más baja. */
  readonly opciones: readonly { readonly categoria: CategoriaFiscal; readonly texto: string }[];
}

/** **La pregunta de «Por revisar»**, con sus dos botones (la maqueta, escena «Por revisar»). */
export function laPreguntaDeLaDuda(a: CategoriaFiscal, b: CategoriaFiscal): LaPreguntaDeLaDuda {
  const [baja, alta] = ALTURA[a] <= ALTURA[b] ? [a, b] : [b, a];
  const par = `${baja}|${alta}`;
  if (par === 'alimento_basico|alimento') {
    return {
      pregunta: '¿Se vende sin más, o preparado?',
      opciones: [
        { categoria: 'alimento', texto: 'Comida elaborada' },
        { categoria: 'alimento_basico', texto: 'Sin elaborar' },
      ],
    };
  }
  if (par === 'bebida_refrescante|bebida_refrescante_azucarada') {
    return {
      pregunta: '¿Lleva azúcar o edulcorante añadido?',
      opciones: [
        { categoria: 'bebida_refrescante', texto: 'Sin azúcar' },
        { categoria: 'bebida_refrescante_azucarada', texto: 'Con azúcar' },
      ],
    };
  }
  if (par === 'bebida_refrescante|bebida_alcoholica') {
    return {
      pregunta: '¿Lleva algo de alcohol?',
      opciones: [
        { categoria: 'bebida_refrescante', texto: 'Sin alcohol' },
        { categoria: 'bebida_alcoholica', texto: 'Con alcohol' },
      ],
    };
  }
  return {
    pregunta: '¿Qué es?',
    opciones: [
      { categoria: baja, texto: elTipoParaHacienda(baja).nombre },
      { categoria: alta, texto: elTipoParaHacienda(alta).nombre },
    ],
  };
}
