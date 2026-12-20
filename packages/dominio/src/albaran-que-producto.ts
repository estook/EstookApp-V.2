import { parecido, sinAcentos } from './parecido.ts';

/**
 * De lo que escribe el proveedor («TOM. PERA 6KG») a uno de tus productos, y **si es seguro**
 * (0199, apartado 18). Casar mal es peor que preguntar: un tomate frito que entra como
 * tomate no lo ve nadie hasta que falta.
 */

/** Lo que no dice qué es: cómo viene, de dónde o de qué categoría. */
const NO_DICE_QUE_ES = new Set(
  (
    'de del la el los las con sin para por en al caja cajas cj ud uds und unid unidad unidades ' +
    'kg kgs kilo kilos gr grs gramos lt lts litro litros ml cl bot botella botellas lata latas ' +
    'saco sacos bolsa bolsas bandeja bandejas band malla mallas manojo manojos pack packs paq paquete ' +
    'garrafa garrafas barril barriles brik briks tarrina cubo cubos estuche bote botes aprox ' +
    'cat categoría primera extra nacional origen espana ref art formato granel retornable ret nr'
  )
    .split(' ')
    .map(sinAcentos),
);

function lasPalabras(texto: string): string[] {
  return sinAcentos(texto)
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .split(' ')
    .filter((p) => p.length >= 2 && !NO_DICE_QUE_ES.has(p) && !/^\d/.test(p));
}

/** «TTO» es «tinto» y «BCO», «blanco»: cortas, con sus letras en orden y la misma al acabar. */
function esAbreviatura(corta: string, entera: string): boolean {
  if (corta.length !== 3 || corta[0] !== entera[0] || corta.at(-1) !== entera.at(-1)) return false;
  return entera.length > 4 && new RegExp(corta.split('').join('.*')).test(entera);
}

const enSingular = (palabra: string) => palabra.replace(/^([a-zñ]{3,}?)(es|s)$/, '$1');

interface Encaje {
  /** Todas las palabras de tu producto están en el papel. */
  readonly todas: boolean;
  /** Y ninguna va abreviada. */
  readonly enteras: boolean;
  readonly cuantas: number;
  /** Las del papel que tu producto no dice: «frito», o una marca. */
  readonly sobran: number;
}

/** Cuánto del nombre de tu producto está en lo que pone el papel. */
export function comoEncaja(texto: string, nombre: string): Encaje {
  const papel = lasPalabras(texto);
  const mias = lasPalabras(nombre);
  const usadas = new Set<number>();
  let enteras = true;
  for (const mia of mias) {
    const igual = papel.findIndex((p, i) => !usadas.has(i) && enSingular(p) === enSingular(mia));
    // «TOM» vale por «tomate», pero no es lo mismo que ponerlo entero: «SAL» no es «salmón».
    const corta =
      igual >= 0
        ? -1
        : papel.findIndex(
            (p, i) =>
              !usadas.has(i) && ((p.length >= 3 && mia.startsWith(p)) || esAbreviatura(p, mia)),
          );
    const donde = igual >= 0 ? igual : corta;
    if (donde < 0) continue;
    if (igual < 0) enteras = false;
    usadas.add(donde);
  }
  return {
    todas: mias.length > 0 && usadas.size === mias.length,
    enteras,
    cuantas: usadas.size,
    sobran: papel.length - usadas.size,
  };
}

/** Lo escrito por el proveedor, para reconocerlo la próxima vez. */
export function comoLoEscribe(texto: string): string {
  return sinAcentos(texto)
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim()
    .slice(0, 160);
}

/** A partir de cuánto se propone un producto que la IA no ha sabido nombrar. */
const PARA_PROPONERLO = 0.4;

export interface Candidato<P> {
  readonly producto: P;
  /** El papel dice ese nombre y nada más. */
  readonly igual: boolean;
  /** Ningún otro producto tuyo encaja igual de bien. */
  readonly unico: boolean;
}

/** El producto que parece, o nulo. Que sea seguro lo dicen `igual` y `unico`. */
export function elCandidato<P extends { readonly id: string; readonly nombre: string }>(
  linea: { readonly texto: string; readonly producto: string },
  productos: readonly P[],
): Candidato<P> | null {
  const dicho = sinAcentos(linea.producto).trim();
  const elegido =
    dicho === '' ? undefined : productos.find((p) => sinAcentos(p.nombre).trim() === dicho);
  const encajan = productos
    .map((p) => ({ p, e: comoEncaja(linea.texto, p.nombre) }))
    .filter((x) => x.e.cuantas > 0)
    .sort((a, b) => Number(b.e.todas) - Number(a.e.todas) || b.e.cuantas - a.e.cuantas);
  const mejor = encajan[0];
  const propuesto =
    mejor !== undefined &&
    ((mejor.e.todas && mejor.e.enteras) || parecido(linea.texto, mejor.p.nombre) >= PARA_PROPONERLO)
      ? mejor.p
      : undefined;
  const producto = elegido ?? propuesto;
  if (producto === undefined) return null;
  const suyo = comoEncaja(linea.texto, producto.nombre);
  return {
    producto,
    igual: suyo.todas && suyo.sobran === 0 && (suyo.enteras || elegido !== undefined),
    unico: !encajan.some(
      (x) => x.p.id !== producto.id && x.e.cuantas >= suyo.cuantas && (x.e.todas || !suyo.todas),
    ),
  };
}
