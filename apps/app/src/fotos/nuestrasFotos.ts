import { sinAcentos } from '@estook/dominio';
import { MARCAS } from './lasMarcas.ts';

/**
 * **Nuestras fotos** (0199, punto 24): las de comida típica y las bebidas que pone Estook para quien no
 * quiere ponerse a hacerlas. Son fotos de verdad, libres de derechos, con su origen en
 * `public/nuestras-fotos/LEEME.md`; las de marca son los logos que dio Richi.
 *
 * **Nunca se ponen solas en un plato**: se sugieren por el nombre y se eligen. Una pizza margarita se
 * parece a otra; lo que se sirve de verdad lo sabe el local.
 *
 * Añadir una foto: su línea aquí y sus dos ficheros (`<id>.webp` y `<id>-mini.webp`). Lo vigila una prueba.
 */

export const LAS_SECCIONES_DE_FOTOS = [
  'Entrantes',
  'Ensaladas y sopas',
  'Arroces y pasta',
  'Pizzas',
  'Hamburguesas y bocadillos',
  'Carnes',
  'Pescados',
  'Desayunos',
  'Postres',
  'Bebidas',
  'Marcas',
] as const;

export type SeccionDeFotos = (typeof LAS_SECCIONES_DE_FOTOS)[number];

export interface FotoNuestra {
  readonly id: string;
  readonly nombre: string;
  readonly seccion: SeccionDeFotos;
  /** Con qué otras palabras se busca, además de su nombre. */
  readonly palabras: string;
}

/** Con qué otras palabras se busca una marca: quien escribe «limón» o «caña» también la encuentra. */
const OTROS_NOMBRES: Readonly<Record<string, string>> = {
  'Coca-Cola': 'cola coke cocacola',
  Pepsi: 'cola',
  '7Up': 'seven up limon lima',
  Sprite: 'limon lima',
  Schweppes: 'tonica limon naranja',
  'Red Bull': 'energetica redbull',
  Nestea: 'te limon',
  Lipton: 'te limon',
  'Estrella Galicia': 'cana tercio cerveza',
  '1906': 'estrella galicia tercio cerveza',
  Mahou: 'cana tercio cerveza',
  Heineken: 'cana tercio cerveza',
};

const de =
  (seccion: SeccionDeFotos) =>
  (id: string, nombre: string, palabras = ''): FotoNuestra => ({ id, nombre, seccion, palabras });

const entrante = de('Entrantes');
const ensaladaOSopa = de('Ensaladas y sopas');
const arrozOPasta = de('Arroces y pasta');
const pizza = de('Pizzas');
const bocadillo = de('Hamburguesas y bocadillos');
const carne = de('Carnes');
const pescado = de('Pescados');
const desayuno = de('Desayunos');
const postre = de('Postres');
const bebida = de('Bebidas');

/** El fichero de un logo lleva delante «marca-», para no confundirse con una foto. */
export const laFotoDeLaMarca = (id: string) => `marca-${id}`;

export const LAS_FOTOS: readonly FotoNuestra[] = [
  entrante('jamon', 'Jamón', 'iberico serrano bellota cecina embutido'),
  entrante('tabla-de-quesos', 'Tabla de quesos', 'queso manchego curado'),
  entrante('patatas-fritas', 'Patatas fritas', 'bravas alioli patata racion'),
  entrante('boniato-frito', 'Boniato frito', 'batata patata'),
  entrante('nachos', 'Nachos con guacamole', 'totopos queso mexicano'),
  entrante('aceitunas', 'Aceitunas', 'olivas encurtidos'),
  entrante('hummus', 'Hummus', 'garbanzos'),
  entrante(
    'langostinos-rebozados',
    'Langostinos rebozados',
    'gambas rebozadas fritura tempura gabardina',
  ),
  entrante('empanadillas', 'Empanadillas', 'empanada empanadilla atun'),
  entrante('tosta-de-salmon', 'Tosta de salmón', 'tostada ahumado pincho montadito'),
  entrante('carpaccio', 'Carpaccio', 'ternera buey cecina'),
  entrante('verduras-a-la-brasa', 'Verduras a la brasa', 'parrillada plancha brocheta vegetal'),
  ensaladaOSopa('ensalada-mixta', 'Ensalada mixta', 'verde lechuga'),
  ensaladaOSopa('ensalada-de-tomate', 'Ensalada de tomate y pepino', 'picadillo pipirrana'),
  ensaladaOSopa('ensalada-de-naranja', 'Ensalada de naranja', 'fruta aceitunas'),
  ensaladaOSopa('ensalada-cesar', 'Ensalada César', 'pollo'),
  ensaladaOSopa('ensalada-de-salmon', 'Ensalada de salmón', 'templada'),
  ensaladaOSopa('poke', 'Poke', 'bowl hawaiano atun salmon'),
  ensaladaOSopa('crema-de-calabaza', 'Crema de calabaza', 'pure zanahoria'),
  ensaladaOSopa('crema-de-verduras', 'Crema de verduras', 'pure calabacin guisantes puerro'),
  ensaladaOSopa('crema-de-tomate', 'Crema de tomate', 'sopa'),
  ensaladaOSopa('sopa-de-fideos', 'Sopa de fideos', 'ramen asiatica noodles'),
  arrozOPasta('paella', 'Paella de marisco', 'arroz fideua'),
  arrozOPasta('arroz', 'Risotto con gambas', 'arroz meloso caldoso langostinos'),
  arrozOPasta('espaguetis-con-tomate', 'Espaguetis con tomate', 'spaghetti pasta napolitana'),
  arrozOPasta('espaguetis-con-marisco', 'Espaguetis con marisco', 'spaghetti pasta gambas almejas'),
  arrozOPasta(
    'espaguetis-con-albondigas',
    'Espaguetis con albóndigas',
    'bolonesa carne pasta spaghetti queso',
  ),
  arrozOPasta('tallarines', 'Tallarines con verduras', 'wok pasta noodles'),
  pizza('pizza-margarita', 'Pizza margarita', 'margherita tomate albahaca'),
  pizza('pizza-de-salami', 'Pizza de salami', 'pepperoni diavola chorizo picante'),
  pizza('pizza-de-quesos', 'Pizza de quesos', 'cuatro 4'),
  pizza('pizza-hawaiana', 'Pizza hawaiana', 'pina jamon york prosciutto'),
  pizza('pizza-napolitana', 'Pizza napolitana', 'mozzarella burrata bufala'),
  pizza('pizza-de-jamon', 'Pizza de jamón y verduras', 'champinones vegetal prosciutto'),
  bocadillo('hamburguesa', 'Hamburguesa clásica', 'burger smash'),
  bocadillo('hamburguesa-doble', 'Hamburguesa doble', 'burger beicon'),
  bocadillo('hamburguesa-con-queso', 'Hamburguesa con queso', 'cheeseburger burger'),
  bocadillo('hamburguesa-con-patatas', 'Hamburguesa con patatas', 'burger menu'),
  bocadillo('hamburguesa-completa', 'Hamburguesa completa', 'pollo burger beicon cebolla casa'),
  bocadillo('hamburguesa-vegetariana', 'Hamburguesa vegetariana', 'vegetal vegana burger queso'),
  bocadillo(
    'hamburguesa-de-carne-mechada',
    'Hamburguesa de carne mechada',
    'pulled pork costilla desmenuzada',
  ),
  bocadillo('bocadillo', 'Bocadillo de carne y verduras', 'lomo ternera pepito pollo baguette'),
  bocadillo('bocadillo-vegetal', 'Bocadillo vegetal con huevo'),
  bocadillo('sandwich', 'Sándwich a la plancha', 'mixto club bikini'),
  bocadillo('perrito', 'Perrito caliente', 'hot dog frankfurt salchicha'),
  bocadillo('tacos', 'Tacos', 'mexicano'),
  bocadillo(
    'tacos-de-carne-mechada',
    'Tacos de carne mechada',
    'fajitas mexicano cochinita tortitas',
  ),
  bocadillo('burrito', 'Burrito', 'mexicano quesadilla'),
  bocadillo('wraps', 'Wraps', 'enrollado durum kebab rollito vegetal'),
  carne('chuleton', 'Chuletón', 'chuleta ternera vaca buey entrecot lomo'),
  carne('filete-con-verduras', 'Filete con verduras', 'entrecot bistec ternera'),
  carne('carne-a-la-piedra', 'Carne a la piedra', 'entrecot chuleton solomillo ternera patatas'),
  carne('solomillo', 'Solomillo', 'ternera filete'),
  carne('costillas', 'Costillas', 'costillar cerdo barbacoa churrasco'),
  carne('chuletillas', 'Chuletillas de cordero', 'palo costillas'),
  carne('carne-en-salsa', 'Carne en salsa', 'carrilleras estofado guiso ragut rabo toro'),
  carne('pollo-asado', 'Pollo asado', 'horno rustido'),
  carne('pechuga-de-pollo', 'Pechuga de pollo', 'plancha'),
  carne('pollo-a-la-plancha', 'Pollo a la plancha', 'contramuslo'),
  carne('pollo-empanado', 'Pollo empanado', 'escalope milanesa cachopo san jacobo'),
  carne('brochetas', 'Brochetas de pollo', 'pincho moruno'),
  carne('parrillada', 'Parrillada', 'barbacoa salchichas chorizo carne'),
  carne('pollo-con-esparragos', 'Pollo con espárragos', 'trigueros beicon verduras'),
  pescado('salmon', 'Salmón', 'plancha horno'),
  pescado('salmon-glaseado', 'Salmón glaseado', 'teriyaki soja'),
  pescado('pescado-con-verduras', 'Pescado con verduras', 'dorada lubina plancha merluza'),
  pescado('dorada', 'Dorada con limón', 'lubina pescado horno'),
  pescado('sardinas', 'Sardinas', 'boquerones anchoas espeto'),
  pescado('sushi', 'Sushi variado', 'japones nigiri maki sashimi'),
  pescado('california-roll', 'California roll', 'sushi maki uramaki japones'),
  desayuno('desayuno', 'Desayuno completo', 'huevos beicon ingles brunch'),
  desayuno('tostada-con-huevo', 'Tostada con huevos', 'fritos codorniz'),
  desayuno('tortitas', 'Tortitas', 'pancakes'),
  desayuno('cruasan', 'Cruasán relleno', 'croissant bolleria pistacho'),
  desayuno('gofres', 'Gofres con fruta', 'waffle arandanos platano'),
  postre('tarta-de-queso', 'Tarta de queso', 'cheesecake arandanos'),
  postre('tarta-de-chocolate', 'Tarta de chocolate', 'coulant'),
  postre('tarta-de-chocolate-y-frambuesa', 'Tarta de chocolate y frambuesa', 'brownie'),
  postre('bizcocho', 'Bizcocho de chocolate', 'tarta'),
  postre('flan', 'Flan', 'huevo'),
  postre('tiramisu', 'Tiramisú', 'cafe'),
  postre('helado', 'Copa de helado', 'sundae bolas'),
  postre('helado-en-tarrina', 'Helado', 'bola pistacho menta'),
  postre('crep', 'Crep con helado', 'crepe'),
  postre('fruta', 'Fruta', 'frutos rojos macedonia'),
  bebida('cerveza', 'Cerveza', 'jarra cana tercio doble barril clara'),
  bebida('cerveza-negra', 'Cerveza negra', 'tostada jarra stout'),
  bebida('vino-tinto', 'Vino tinto', 'copa rioja ribera crianza tempranillo'),
  bebida('cafe-solo', 'Café solo', 'espresso expreso cortado'),
  bebida('cafe-con-leche', 'Café con leche', 'capuchino cappuccino'),
  bebida('cortado', 'Cortado', 'cafe bombon'),
  bebida('cafe-con-hielo', 'Café con hielo', 'iced frio'),
  bebida('cafe-frio', 'Café con leche y hielo', 'iced latte frappe frio'),
  bebida('chocolate', 'Chocolate a la taza', 'caliente cacao'),
  bebida('te', 'Té', 'infusion manzanilla poleo menta verde'),
  bebida('zumo-de-limon', 'Zumo de limón', 'limonada natural exprimido granizado'),
  bebida('agua', 'Agua', 'mineral vaso gas'),
  bebida('gin-tonic', 'Gin-tonic', 'ginebra tonica combinado copa limon'),
  bebida('margarita', 'Margarita', 'coctel daiquiri tequila'),
  bebida('granizado-de-mango', 'Granizado de mango', 'pina colada coctel tropical smoothie'),
  bebida('zumo-de-naranja', 'Zumo de naranja', 'natural coctel sin alcohol'),
  bebida('batido', 'Batido', 'chocolate fresa smoothie'),
  ...MARCAS.map((m): FotoNuestra => ({
    id: laFotoDeLaMarca(m.id),
    nombre: m.nombre,
    seccion: 'Marcas',
    palabras: `${m.familia} ${m.grupo} ${OTROS_NOMBRES[m.familia] ?? ''}`,
  })),
];

export function elNombreDeLaFoto(id: string): string {
  return LAS_FOTOS.find((f) => f.id === id)?.nombre ?? '';
}

export function esDeMarca(id: string): boolean {
  return LAS_FOTOS.find((f) => f.id === id)?.seccion === 'Marcas';
}

const SIN_CHICHA = new Set(
  'de del la las el los al a con y e o en su sus un una para por'.split(' '),
);

/** Las palabras que dicen algo, sin tildes y sin el plural: «Pizzas» y «pizza» son lo mismo. */
function lasPalabras(texto: string): readonly string[] {
  return sinAcentos(texto)
    .split(/[^a-z0-9]+/)
    .filter((p) => p !== '' && !SIN_CHICHA.has(p))
    .map((p) => (p.length > 3 ? p.replace(/s$/, '') : p));
}

const CON_SUS_PALABRAS = LAS_FOTOS.map((foto) => ({
  foto,
  nombre: lasPalabras(foto.nombre),
  otras: lasPalabras(foto.palabras),
}));

/**
 * **Las que se parecen a un plato, por su nombre**: cuenta más la palabra con la que empieza («Pizza
 * de jamón» es una pizza) y la que está en el nombre de la foto. Nunca una marca: esas las encuentra
 * `laMarcaDeLaBebida`, que no se equivoca de logo.
 */
export function lasQueSeParecen(plato: {
  readonly nombre: string;
  readonly esBebida: boolean;
}): readonly FotoNuestra[] {
  const palabras = lasPalabras(plato.nombre);
  return CON_SUS_PALABRAS.filter(
    ({ foto }) => foto.seccion !== 'Marcas' && (foto.seccion === 'Bebidas') === plato.esBebida,
  )
    .map(({ foto, nombre, otras }) => ({
      foto,
      puntos: palabras.reduce(
        (suma, p, i) =>
          suma + (nombre.includes(p) ? 3 : otras.includes(p) ? 1 : 0) * (i === 0 ? 2 : 1),
        0,
      ),
    }))
    .filter((c) => c.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, 6)
    .map((c) => c.foto);
}

/** Las que se ven en la galería: las de su sección, o las que dice el buscador, en todas. */
export function lasFotosQueSalen({
  seccion,
  busca,
  familia,
}: {
  readonly seccion: SeccionDeFotos;
  readonly busca: string;
  /** Las de esta marca, primero: «Fanta» a secas enseña las dos Fantas. */
  readonly familia: string | null;
}): readonly FotoNuestra[] {
  const palabras = lasPalabras(busca);
  if (palabras.length > 0) {
    return CON_SUS_PALABRAS.filter(({ nombre, otras }) =>
      palabras.every((p) => [...nombre, ...otras].some((suya) => suya.startsWith(p))),
    ).map((c) => c.foto);
  }
  const suyas = LAS_FOTOS.filter((f) => f.seccion === seccion);
  if (seccion !== 'Marcas' || familia === null) return suyas;
  const deLaFamilia = new Set(
    MARCAS.filter((m) => m.familia === familia).map((m) => laFotoDeLaMarca(m.id)),
  );
  return [
    ...suyas.filter((f) => deLaFamilia.has(f.id)),
    ...suyas.filter((f) => !deLaFamilia.has(f.id)),
  ];
}

/** A quien pone una bebida, las suyas delante: no tiene que buscarlas detrás de los postres. */
export function lasSeccionesEnOrden(esBebida: boolean): readonly SeccionDeFotos[] {
  if (!esBebida) return LAS_SECCIONES_DE_FOTOS;
  const deBeber: readonly SeccionDeFotos[] = ['Marcas', 'Bebidas'];
  return [...deBeber, ...LAS_SECCIONES_DE_FOTOS.filter((s) => !deBeber.includes(s))];
}
