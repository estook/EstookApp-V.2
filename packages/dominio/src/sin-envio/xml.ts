/**
 * **El XML de «sin envío», escrito ya canónico** (T6 · 3).
 *
 * La firma XAdES de la AEAT usa la canonicalización C14N 1.0 inclusiva (especificación de firma
 * v0.1.5 y su ejemplo firmado). En vez de llevar un canonicalizador entero a la caja y a Android,
 * Estook **escribe sus registros directamente en forma canónica**: sin declaración XML, sin
 * espacios entre etiquetas, cada elemento con su etiqueta de cierre, los atributos ordenados y los
 * caracteres escapados como manda la C14N (W3C, «Canonical XML 1.0», apartado 2.3). Así, lo que se
 * guarda es exactamente lo que se firma, byte a byte, y la prueba lo comprueba contra una
 * biblioteca de firma independiente.
 */

/** Un nodo: un elemento con su texto o con sus hijos. */
export interface Nodo {
  /** Con su prefijo: `sum1:RegistroAlta`, `ds:Signature`. */
  readonly nombre: string;
  readonly atributos?: readonly (readonly [nombre: string, valor: string])[];
  readonly hijos: string | readonly (Nodo | null)[];
}

/** Lo que el XML 1.0 no admite (controles, sustitutos sueltos): fuera, para que nunca se rompa. */
function soloLoQueAdmiteXml(texto: string): string {
  // eslint-disable-next-line no-control-regex
  return texto.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '');
}

/** El texto de un elemento, como lo deja la C14N: `&`, `<`, `>` y el retorno de carro. */
export function escaparTexto(texto: string): string {
  return soloLoQueAdmiteXml(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r/g, '&#xD;');
}

/** El valor de un atributo, entre comillas dobles, como lo deja la C14N. */
export function escaparAtributo(valor: string): string {
  return soloLoQueAdmiteXml(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;')
    .replace(/\t/g, '&#x9;')
    .replace(/\n/g, '&#xA;')
    .replace(/\r/g, '&#xD;');
}

/**
 * El orden de la C14N: primero las declaraciones de espacio de nombres (la del prefijo vacío y
 * luego por prefijo), después el resto por nombre. Estook no usa atributos con prefijo.
 */
function ordenar(atributos: readonly (readonly [string, string])[]): (readonly [string, string])[] {
  const espacios = atributos.filter(([n]) => n === 'xmlns' || n.startsWith('xmlns:'));
  const resto = atributos.filter(([n]) => !(n === 'xmlns' || n.startsWith('xmlns:')));
  const porNombre = (a: readonly [string, string], b: readonly [string, string]): number =>
    a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
  return [...espacios.sort(porNombre), ...resto.sort(porNombre)];
}

/** El nodo en texto, ya canónico. Los hijos nulos no se escriben (lo opcional que no va). */
export function escribir(nodo: Nodo): string {
  const atributos = ordenar(nodo.atributos ?? [])
    .map(([n, v]) => ` ${n}="${escaparAtributo(v)}"`)
    .join('');
  const dentro =
    typeof nodo.hijos === 'string'
      ? escaparTexto(nodo.hijos)
      : nodo.hijos
          .filter((h): h is Nodo => h !== null)
          .map(escribir)
          .join('');
  return `<${nodo.nombre}${atributos}>${dentro}</${nodo.nombre}>`;
}

/** Atajo: un elemento con texto. */
export const texto = (nombre: string, valor: string): Nodo => ({ nombre, hijos: valor });

/** Atajo: un elemento con hijos. */
export const grupo = (
  nombre: string,
  hijos: readonly (Nodo | null)[],
  atributos?: readonly (readonly [string, string])[],
): Nodo => (atributos === undefined ? { nombre, hijos } : { nombre, hijos, atributos });
