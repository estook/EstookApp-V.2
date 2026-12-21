import { comoEsElNif, normalizarNif } from './facturacion.ts';
import { parecido, sinAcentos } from './parecido.ts';

/**
 * De quién es el papel (0199, apartado 21): **sin elegir antes el proveedor**, Estook lo busca
 * con lo que la IA ha copiado del papel. La IA solo copia; quién es lo decide esta cuenta, y lo
 * dudoso se pregunta: casar con el proveedor equivocado metería sus precios en la ficha de otro.
 *
 * Cuentas puras: se prueban sin IA y sin base.
 */

export interface ProveedorConocido {
  readonly id: string;
  readonly nombre: string;
  /** El NIF de su ficha, si se puso. */
  readonly nif: string | null;
}

/** Lo que dice el papel de quien lo emite, ya limpio. Nulo lo que no viene o no vale. */
export interface ProveedorDelPapel {
  readonly nombre: string | null;
  readonly nif: string | null;
  readonly telefono: string | null;
  readonly correo: string | null;
}

export type QuienEsElProveedor =
  /** Seguro: el mismo NIF, o el mismo nombre sin que el NIF lo contradiga. */
  | { readonly como: 'seguro'; readonly id: string }
  /** Se parece, pero hay que preguntarlo: «¿Es Pescados Norte?». */
  | {
      readonly como: 'quiza';
      readonly id: string;
      readonly porque: 'parecido' | 'nif_distinto';
    }
  /** No es ninguno de los tuyos: se propone crearlo, ya relleno. */
  | { readonly como: 'nuevo' }
  /** El papel no dice quién es: se elige de la lista. */
  | { readonly como: 'no_se_lee' };

/** Cuánto se tiene que parecer un nombre para preguntar si es ese. Por debajo, es nuevo. */
export const PARECIDO_DEL_PROVEEDOR = 0.5;

/** Las formas de sociedad, que no distinguen a nadie: «Pescados Norte, S.L.» es Pescados Norte. */
const FORMAS = new Set([
  'sl',
  'sa',
  'slu',
  'sll',
  'slp',
  'sau',
  'slne',
  'scoop',
  'sc',
  'cb',
  'scl',
  'sat',
]);

/** «PESCADOS NORTE, S.L.» → «pescados norte». */
export function nombreComparable(nombre: string): string {
  return sinAcentos(nombre)
    .replace(/\b([a-z])\.\s?(?=[a-z]\.?\b)/g, '$1') // «s. l.» y «s.l.» → «sl»
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter((p) => p !== '' && !FORMAS.has(p))
    .join(' ');
}

/**
 * «es b-00.000.001» → «B00000001». Nulo si no es un NIF **con su control bien**: una cifra mal
 * leída en una foto movida casi nunca lo cumple, y un NIF mal no se rellena ni se usa para
 * reconocer al proveedor (0199, apartado 21). Lo mismo que se mira al facturar (`comoEsElNif`).
 */
export function nifDelPapel(texto: string): string | null {
  let nif = normalizarNif(texto).replace(/^(NIF|CIF|NIE)[:.]?/, '');
  if (/^ES[A-Z0-9]{9}$/.test(nif)) nif = nif.slice(2);
  return comoEsElNif(nif).valido ? nif : null;
}

/** El teléfono tal cual se marca: cifras y un + delante. Nulo si no tiene forma de teléfono. */
export function telefonoDelPapel(texto: string): string | null {
  const limpio = texto.replace(/[\s.\-()/]/g, '');
  return /^\+?\d{9,15}$/.test(limpio) ? limpio : null;
}

export function correoDelPapel(texto: string): string | null {
  const limpio = texto.trim().toLowerCase();
  return /^[^\s@]{1,64}@[^\s@]+\.[a-z]{2,}$/.test(limpio) && limpio.length <= 120 ? limpio : null;
}

/**
 * El nombre para la ficha de un proveedor nuevo: como lo pone el papel, pero si viene todo en
 * mayúsculas, con mayúscula solo al principio de cada palabra. La forma de sociedad, en
 * mayúsculas: «PESCADOS NORTE, S.L.» → «Pescados Norte, S.L.».
 */
export function nombreParaLaFicha(nombre: string): string {
  const limpio = nombre.replace(/\s+/g, ' ').trim().slice(0, 120);
  if (limpio !== limpio.toUpperCase()) return limpio;
  const MENORES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e']);
  return limpio
    .toLowerCase()
    .split(' ')
    .map((p, i) => {
      if (FORMAS.has(p.replace(/[^\p{L}]/gu, ''))) return p.toUpperCase();
      if (i > 0 && MENORES.has(p)) return p;
      return p.charAt(0).toUpperCase() + p.slice(1);
    })
    .join(' ');
}

/** Lo copiado del papel, limpio: lo que no tiene forma de NIF, de teléfono o de correo, fuera. */
export function proveedorDelPapel(copiado: {
  readonly nombre: string;
  readonly nif: string;
  readonly telefono: string;
  readonly correo: string;
}): ProveedorDelPapel {
  const nombre = copiado.nombre.replace(/\s+/g, ' ').trim();
  return {
    nombre: nombreComparable(nombre) === '' ? null : nombre.slice(0, 120),
    nif: nifDelPapel(copiado.nif),
    telefono: telefonoDelPapel(copiado.telefono),
    correo: correoDelPapel(copiado.correo),
  };
}

/** De quién es el papel, entre tus proveedores. */
export function queProveedorEs(
  papel: ProveedorDelPapel,
  conocidos: readonly ProveedorConocido[],
): QuienEsElProveedor {
  if (papel.nif !== null) {
    const mismoNif = conocidos.filter((p) => p.nif !== null && nifDelPapel(p.nif) === papel.nif);
    // Dos fichas con el mismo NIF: no se elige por la persona, se pregunta.
    if (mismoNif.length === 1 && mismoNif[0] !== undefined) {
      return { como: 'seguro', id: mismoNif[0].id };
    }
    if (mismoNif[0] !== undefined) return { como: 'quiza', id: mismoNif[0].id, porque: 'parecido' };
  }
  if (papel.nombre === null) return papel.nif === null ? { como: 'no_se_lee' } : { como: 'nuevo' };

  const delPapel = nombreComparable(papel.nombre);
  const nifDistinto = (p: ProveedorConocido) =>
    papel.nif !== null && p.nif !== null && nifDelPapel(p.nif) !== papel.nif;

  const iguales = conocidos.filter((p) => nombreComparable(p.nombre) === delPapel);
  if (iguales.length === 1 && iguales[0] !== undefined) {
    const p = iguales[0];
    return nifDistinto(p)
      ? { como: 'quiza', id: p.id, porque: 'nif_distinto' }
      : { como: 'seguro', id: p.id };
  }
  if (iguales[0] !== undefined) return { como: 'quiza', id: iguales[0].id, porque: 'parecido' };

  // Uno dentro del otro («Mercacentro» en «MERCACENTRO DISTRIBUCION»), o muy parecido.
  const palabras = new Set(delPapel.split(' '));
  let mejor: ProveedorConocido | null = null;
  let cuanto = PARECIDO_DEL_PROVEEDOR;
  for (const p of conocidos) {
    const suyo = nombreComparable(p.nombre);
    if (suyo === '') continue;
    const dentro =
      suyo.split(' ').every((x) => palabras.has(x)) ||
      delPapel.split(' ').every((x) => suyo.split(' ').includes(x));
    const este = dentro ? Math.max(parecido(suyo, delPapel), 0.99) : parecido(suyo, delPapel);
    if (este >= cuanto) {
      mejor = p;
      cuanto = este;
    }
  }
  return mejor === null ? { como: 'nuevo' } : { como: 'quiza', id: mejor.id, porque: 'parecido' };
}
