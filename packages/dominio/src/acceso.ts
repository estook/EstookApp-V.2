/**
 * Las reglas de acceso que la pantalla también necesita saber (M4, movidas en M5).
 *
 * ── Por qué esto vive aquí y no en el servidor ───────────────────────────────
 *
 * `LARGO_MINIMO_DE_CLAVE` nació en `servidor/dominio/secretos.ts`, que es donde
 * se comprueba, y ahí está bien: **quien decide si una contraseña vale es el
 * servidor**, porque esconder algo en la pantalla no es protegerlo (regla 4).
 *
 * El problema es que la pantalla también tiene que decirlo, y las aplicaciones no
 * pueden importar de `servidor/` —lo impide la regla de dependencias, y con
 * razón—. Así que el número acababa escrito **dos veces**: una en la regla y otra
 * en el texto de ayuda, sin nada que las obligue a coincidir.
 *
 * Eso es exactamente lo que la regla 6 prohíbe: un cálculo, un dueño. El día que
 * el mínimo suba a doce, la ayuda seguiría diciendo diez y la pantalla rechazaría
 * lo que ella misma acaba de pedir. Desde la 0227 vive aquí la regla entera.
 *
 * Aquí lo ven los dos. El servidor lo importa para comprobar; la pantalla, para
 * contarlo y para no hacer un viaje que ya sabe que va a fallar.
 */

/** Lo mínimo que se le pide a una contraseña: más de diez caracteres (Richi, 26-dic; 0227). */
export const LARGO_MINIMO_DE_CLAVE = 11;

export interface RequisitoDeLaClave {
  readonly codigo: 'largo' | 'mayuscula' | 'numero' | 'simbolo';
  /** Como sale en la lista de la pantalla, que se marca al cumplirlo. */
  readonly texto: string;
  /** Como se dice en una frase: «Le falta un número y un símbolo». */
  readonly enUnaFrase: string;
  readonly cumple: (clave: string) => boolean;
}

/** Lo que cuenta quien la escribe: «ñ» es una letra, venga como venga del teclado. */
const susCaracteres = (clave: string) => Array.from(clave.normalize('NFC'));

/**
 * Lo que se le pide a una contraseña **nueva** (0227). La comprueba el servidor y la enseña la
 * pantalla: es la misma lista. Las letras con tilde y la Ñ son letras; un espacio vale, pero no
 * es un símbolo.
 */
export const REQUISITOS_DE_LA_CLAVE: readonly RequisitoDeLaClave[] = [
  {
    codigo: 'largo',
    texto: `Más de ${String(LARGO_MINIMO_DE_CLAVE - 1)} caracteres`,
    enUnaFrase: `tener más de ${String(LARGO_MINIMO_DE_CLAVE - 1)} caracteres`,
    cumple: (clave) => susCaracteres(clave).length >= LARGO_MINIMO_DE_CLAVE,
  },
  {
    codigo: 'mayuscula',
    texto: 'Una mayúscula',
    enUnaFrase: 'una mayúscula',
    cumple: (clave) => /\p{Lu}/u.test(clave.normalize('NFC')),
  },
  {
    codigo: 'numero',
    texto: 'Un número',
    enUnaFrase: 'un número',
    cumple: (clave) => /\p{Nd}/u.test(clave),
  },
  {
    codigo: 'simbolo',
    texto: 'Un símbolo (! ? -)',
    enUnaFrase: 'un símbolo',
    // Ni letras (con sus tildes sueltas), ni números, ni espacios, ni caracteres que no se ven.
    cumple: (clave) => /[^\p{L}\p{M}\p{N}\p{Z}\p{C}]/u.test(clave.normalize('NFC')),
  },
];

/** Las que se prueban primero, sin mirar los números y los símbolos que se les añaden. */
const LAS_DE_SIEMPRE: ReadonlySet<string> = new Set([
  'contrasena',
  'contraseña',
  'password',
  'qwertyuiop',
  'administrador',
  'estook',
  'restaurante',
]);
const LOS_NUMEROS_DE_SIEMPRE: ReadonlySet<string> = new Set(['1234567890', '0123456789']);

function esDeLasDeSiempre(clave: string): boolean {
  const enMinusculas = clave.normalize('NFC').toLowerCase();
  return (
    LAS_DE_SIEMPRE.has(enMinusculas.replace(/[^\p{L}]/gu, '')) ||
    LOS_NUMEROS_DE_SIEMPRE.has(enMinusculas.replace(/\D/g, ''))
  );
}

const DE_LAS_PRIMERAS = 'Esa es de las primeras que se prueban. Pon otra.';

/**
 * Por qué no vale una contraseña nueva, para leerlo. Nulo si vale. **Quien decide es el
 * servidor**; la pantalla la usa para no mandar un viaje que ya sabe fallido.
 */
export function porQueNoValeLaClave(clave: string): string | null {
  const faltan = REQUISITOS_DE_LA_CLAVE.filter((r) => !r.cumple(clave)).map((r) => r.enUnaFrase);
  if (faltan.length > 0) {
    const ultima = faltan.at(-1) ?? '';
    const todas = faltan.length === 1 ? ultima : `${faltan.slice(0, -1).join(', ')} y ${ultima}`;
    return `A tu contraseña le falta ${todas}.`;
  }
  if (esDeLasDeSiempre(clave)) return DE_LAS_PRIMERAS;
  if (new Set(susCaracteres(clave.toLowerCase())).size < 5) {
    return 'Repite casi siempre el mismo carácter. Pon otra.';
  }
  return null;
}

/**
 * La **temporal** que da un encargado: cinco palabras que se dictan. No se le pide lo de arriba
 * (0227): solo sirve para entrar una vez y poner la propia.
 */
export function porQueNoValeLaTemporal(clave: string): string | null {
  if (susCaracteres(clave).length < 10) return 'Necesita al menos 10 caracteres.';
  if (esDeLasDeSiempre(clave)) return DE_LAS_PRIMERAS;
  if (/^(.)\1+$/.test(clave)) return 'Es el mismo carácter repetido. Pon otra.';
  return null;
}

/**
 * Las palabras con las que se arma una contraseña de un solo uso.
 *
 * Vivían dentro de `bd:cuenta-de-verdad`, y ahí se quedaban: cuando la pantalla
 * de «Quién tiene acceso» tuvo que dar una contraseña nueva a alguien, la lista
 * habría acabado copiada. Una lista copiada es una lista que se desincroniza.
 *
 * Son de cocina a propósito. Quien lleva un bar tiene que poder **dictarla por
 * teléfono** a alguien que está en la barra con las manos mojadas, y «harina
 * caldo brasa queso sal» se dicta; «Xk9$mQ2!» no.
 */
const PALABRAS = [
  'aceite',
  'brasa',
  'caldo',
  'cuchara',
  'fogon',
  'harina',
  'hielo',
  'lomo',
  'nata',
  'olla',
  'pan',
  'queso',
  'sal',
  'tomillo',
  'vinagre',
];

/**
 * Cuántas palabras.
 *
 * Cinco de quince son 759.375 combinaciones: unos **20 bits**. Para una
 * contraseña normal sería poco y habría que decirlo; para esta no, y conviene
 * dejar escrito por qué en vez de repetir un número tranquilizador:
 *
 *   · Nace con «hay que cambiarla», así que **muere en el primer login**.
 *   · Entrar está limitado: a los cinco fallos la cuenta se bloquea un rato
 *     (`intentos_fallidos` y `bloqueada_hasta`, migración 0018), así que no se
 *     pueden probar 759.375 combinaciones ni de lejos.
 *   · Y se dicta en mano o por teléfono, no viaja por ningún sitio.
 *
 * Donde esto **no** valdría es como contraseña permanente. Por eso no lo es.
 */
const CUANTAS_PALABRAS = 5;

/**
 * Una contraseña que se puede leer en voz alta y no se puede adivinar.
 *
 * Nace con «hay que cambiarla», así que dura lo que tarda quien la recibe en
 * entrar y ponerse la suya. Para eso, cinco palabras sobran.
 *
 * `crypto.getRandomValues` existe igual en Node, en Deno y en el navegador, que
 * es la misma razón por la que las contraseñas se derivan con `crypto.subtle`
 * (decisión 0010). `Math.random` no vale para esto y no vale nunca.
 */
export function claveDeUnSoloUso(): string {
  const elegidas: string[] = [];
  const azar = new Uint32Array(CUANTAS_PALABRAS);
  crypto.getRandomValues(azar);
  for (const numero of azar) elegidas.push(PALABRAS[numero % PALABRAS.length] ?? 'sal');
  return elegidas.join(' ');
}
