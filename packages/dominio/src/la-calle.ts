/**
 * **La calle que se busca sola** (el reparto del local, entrega 4; 0257). El callejero oficial da las calles
 * en mayúsculas y sin coma («CALLE MAYOR 12, Logroño»); en la hoja del cliente se leen como se escriben:
 * «Calle Mayor, 12». Cálculo puro: quién se lo pregunta, en `servidor/infraestructura/cartociudad.ts`.
 */

/** Lo que hace falta escribir para que merezca la pena buscar. */
export const LETRAS_PARA_BUSCAR_LA_CALLE = 4;
/** Cuántas calles se proponen, como mucho: caben debajo del campo sin taparlo todo. */
export const CALLES_QUE_SE_PROPONEN = 3;

const EN_MINUSCULA = new Set([
  'a', 'al', 'd', 'da', 'das', 'de', 'del', 'do', 'dos', 'e', 'el', 'els', 'en', 'i', 'la', 'las', 'les',
  'los', 'o', 'os', 'y',
]); // prettier-ignore

/** «ALFONSO XII» no es «Alfonso Xii». Solo los de dos cifras o más: una «I» o una «C» pueden ser otra cosa. */
const EN_ROMANOS = /^(?=[ivx]{2,}$)x{0,2}(ix|iv|v?i{0,3})$/;

/** «GRAN VIA DON DIEGO LOPEZ DE HARO» → «Gran Via Don Diego Lopez de Haro». Las tildes que no trae, no se ponen. */
export function comoSeEscribeLaCalle(nombre: string): string {
  return nombre
    .trim()
    .toLocaleLowerCase('es')
    .split(/\s+/)
    .map((palabra, i) => {
      if (i > 0 && EN_MINUSCULA.has(palabra)) return palabra;
      if (i > 0 && EN_ROMANOS.test(palabra)) return palabra.toUpperCase();
      return palabra.replace(
        /(^|[-'’(/.])(\p{L})/gu,
        (_, antes: string, letra: string) => `${antes}${letra.toLocaleUpperCase('es')}`,
      );
    })
    .join(' ');
}

/** Para comparar: sin tildes, sin mayúsculas y sin signos. */
function enPalabras(texto: string): string[] {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((p) => p !== '');
}

const ARTICULOS = new Set(['a', 'el', 'els', 'l', 'la', 'las', 'les', 'los', 'o', 'os']);
const sinArticulos = (palabras: readonly string[]) => palabras.filter((p) => !ARTICULOS.has(p));

/**
 * **Cuánto se parece el nombre de un pueblo a otro**, de 0 (nada) a 3 (el mismo). En España muchos se llaman de
 * dos maneras: «San Sebastián» es «Donostia/San Sebastián», «La Coruña» es «A Coruña», «Vitoria» es
 * «Vitoria-Gasteiz» y «Palma de Mallorca», «Palma». Cuál es de verdad lo dice además la provincia.
 */
export function cuantoSeParecenLosPueblos(uno: string, otro: string): 0 | 1 | 2 | 3 {
  const deUno = uno.split('/').map(enPalabras);
  const deOtro = otro.split('/').map(enPalabras);
  let lo: 0 | 1 | 2 | 3 = 0;
  for (const a of deUno) {
    for (const b of deOtro) {
      if (a.length === 0 || b.length === 0) continue;
      if (a.join(' ') === b.join(' ')) return 3;
      const [c, d] = [sinArticulos(a), sinArticulos(b)];
      if (c.length === 0 || d.length === 0) continue;
      if (c.join(' ') === d.join(' ')) lo = 2;
      // Uno empieza por el otro entero: «Vitoria» y «Vitoria-Gasteiz».
      else if (lo < 1 && c.slice(0, d.length).join(' ') === d.join(' ')) lo = 1;
      else if (lo < 1 && d.slice(0, c.length).join(' ') === c.join(' ')) lo = 1;
    }
  }
  return lo;
}

/** Cuántas de las palabras escritas están en la calle, aunque estén a medias. El número no cuenta. */
export function cuantoSeParece(calle: string, escrito: string): number {
  const suyas = enPalabras(calle);
  return enPalabras(escrito).filter(
    (p) => !/^\d+$/.test(p) && !ARTICULOS.has(p) && suyas.some((s) => s.startsWith(p)),
  ).length;
}

export interface CalleDelCallejero {
  /** «CALLE», «AVENIDA», «KALEA». */
  readonly tipo: string | null;
  /** Como lo da el callejero, con el tipo delante y el número y el municipio detrás. */
  readonly direccion: string;
  readonly municipio: string;
  /** Nulo: la calle, sin decir el número. */
  readonly numero: number | null;
  readonly codigoPostal: string | null;
}

export interface CalleQueSePropone {
  /** «Calle Mayor, 12»: lo que se pone en «Calle y número». */
  readonly texto: string;
  readonly codigoPostal: string | null;
}

/**
 * **Una calle del callejero, para leerla y elegirla.** Las de dos idiomas vienen juntas («KALE NAGUSIA/GRAN
 * VIA»): se propone la que se parece a lo escrito, y sin el tipo, que está en el otro.
 */
export function laCalleQueSePropone(
  calle: CalleDelCallejero,
  escrito: string,
): CalleQueSePropone | null {
  let nombre = calle.direccion;
  const detras = `, ${calle.municipio}`;
  if (nombre.endsWith(detras)) nombre = nombre.slice(0, -detras.length);
  if (calle.numero !== null) {
    // El número y lo que lleve detrás: un portal de esquina dice los dos, «112 116».
    const corte = nombre.lastIndexOf(` ${String(calle.numero)}`);
    if (corte > 0) nombre = nombre.slice(0, corte);
  }
  nombre = nombre.trim();
  if (nombre.includes('/')) {
    const sinTipo =
      calle.tipo !== null && nombre.startsWith(`${calle.tipo} `)
        ? nombre.slice(calle.tipo.length + 1)
        : nombre;
    const buscadas = new Set(enPalabras(escrito));
    const [mejor] = sinTipo
      .split('/')
      .map((parte) => ({
        parte: parte.trim(),
        iguales: enPalabras(parte).filter((p) => buscadas.has(p)).length,
      }))
      .filter((p) => p.parte !== '')
      .sort((a, b) => b.iguales - a.iguales);
    nombre = mejor?.parte ?? nombre;
  }
  // El callejero pone el artículo al final: «AVENIDA HABANA LA».
  nombre = nombre.replace(
    /^((?:\S+\s+)?)(.+?)\s+(LA|EL|LOS|LAS)$/u,
    (todo, tipo: string, resto: string, articulo: string) =>
      calle.tipo !== null && tipo.trim() === calle.tipo ? `${tipo}${articulo} ${resto}` : todo,
  );
  if (nombre === '') return null;
  // En vasco, la palabra «calle» va detrás: «Eduardo Dato Kalea».
  if (calle.tipo === 'KALEA') nombre = nombre.replace(/^(KALEA)\s+(.+)$/u, '$2 $1');
  const comoSeLee = comoSeEscribeLaCalle(nombre);
  return {
    texto: calle.numero === null ? comoSeLee : `${comoSeLee}, ${String(calle.numero)}`,
    codigoPostal: calle.codigoPostal,
  };
}

/** El número escrito al final de «Calle Mayor, 12», o nulo. */
export function elNumeroEscrito(texto: string): number | null {
  const [, numero] = /\s(\d{1,4})\s*[a-z]?\s*$/i.exec(texto) ?? [];
  return numero === undefined ? null : Number(numero);
}
