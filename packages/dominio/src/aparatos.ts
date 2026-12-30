/**
 * Los aparatos de Estook TPV y quién los usa (T1 · La puerta, decisión 0107; Anexo
 * 11.3 y 11.4).
 *
 * Lo que tienen que decir igual la API y la pantalla: las funciones, cómo se
 * escribe el token de un aparato con su operador, qué PIN es demasiado fácil, cuándo se
 * bloquea cada aparato y dónde cae quien entra. Cálculo puro: se prueba sin levantar
 * nada.
 */

// ── Las funciones ────────────────────────────────────────────────────────────

/**
 * Lo que es cada aparato, elegido al vincularlo: **nunca se adivina** (Anexo 11.3). Lo
 * que separa la caja del comandero es el cajón: una caja siempre tiene el suyo.
 */
export const FUNCIONES_DEL_APARATO = [
  'caja',
  'comandero',
  'cocina',
  'barra',
  // El móvil de quien solo reparte (0256): siempre de alguien, y no enseña nada más.
  'reparto',
  'fichar',
  // La tablet de cocina con el APPCC (0238). Se pone desde Estook, y va en todos los planes.
  'appcc',
] as const;
export type FuncionDelAparato = (typeof FUNCIONES_DEL_APARATO)[number];

/**
 * Lo que es de Estook TPV, y se vuelve a vincular con un código. El de fichar y la tablet del APPCC van a lo
 * suyo.
 */
export function esDeEstookTpv(funcion: FuncionDelAparato): boolean {
  return funcion !== 'fichar' && funcion !== 'appcc';
}

/**
 * Lo que habla con la caja por el wifi del local, y cuenta para seguir sin internet. **El móvil de reparto
 * no** (0256): está en la calle, y guarda él solo lo que hace hasta que vuelve la cobertura.
 */
export function hablaConLaCaja(funcion: FuncionDelAparato): boolean {
  return esDeEstookTpv(funcion) && funcion !== 'reparto';
}

/** Los que pueden ser el móvil de alguien: solo entra su PIN. El de reparto lo es siempre. */
export function puedeSerDeAlguien(funcion: FuncionDelAparato): boolean {
  return funcion === 'comandero' || funcion === 'reparto';
}

export const NOMBRE_DE_LA_FUNCION: Readonly<Record<FuncionDelAparato, string>> = {
  caja: 'Caja',
  comandero: 'Comandero',
  cocina: 'Pantalla de cocina',
  barra: 'Pantalla de barra',
  reparto: 'Reparto',
  fichar: 'Fichar',
  appcc: 'Tablet de cocina',
};

/**
 * **Las que se eligen hoy.** La pantalla de cocina, desde T4 · 1 (0116), y la de barra, desde
 * T4 · 2 (0117): la misma pantalla, con lo que prepara la barra.
 *
 * **El aparato para fichar ya no se elige** (0115; Richi, 25-oct): se ficha en la caja,
 * que la abre el gerente al llegar, o en Estook con la ubicación. Los que ya estaban
 * vinculados así lo dicen, y se vinculan otra vez como otra cosa.
 *
 * **El móvil que solo reparte**, desde la entrega 3 del reparto (0256).
 */
export const FUNCIONES_QUE_SE_ELIGEN = [
  'caja',
  'comandero',
  'cocina',
  'barra',
  'reparto',
] as const satisfies readonly FuncionDelAparato[];

/**
 * **Dónde se descarga la caja para Windows** (0119): las publicaciones del repositorio mientras
 * sea público; con la mudanza, del alojamiento nuevo. El nombre del instalador no cambia de una
 * versión a otra. Lo ofrecen Estook TPV y el botón de Ajustes de Estook (0120).
 */
export const DONDE_SE_DESCARGA_LA_CAJA =
  'https://github.com/estook/EstookApp-V.2/releases/latest/download/Estook-TPV-caja-para-Windows.exe';

export function esFuncionDelAparato(valor: unknown): valor is FuncionDelAparato {
  return typeof valor === 'string' && (FUNCIONES_DEL_APARATO as readonly string[]).includes(valor);
}

/**
 * El nombre que se propone, para no tener que escribir nada: «Caja 1», «Comandero 2»,
 * «Móvil de Sara», «Fichar». Si ya existe, el número siguiente.
 */
export function nombrePropuesto(
  funcion: FuncionDelAparato,
  losQueHay: readonly string[],
  dueno?: string,
): string {
  const ocupados = new Set(losQueHay.map((n) => n.trim().toLowerCase()));
  const libre = (nombre: string) => !ocupados.has(nombre.toLowerCase());
  const conNumero = (base: string, desde: number) => {
    for (let n = desde; n < 100; n++) {
      const nombre = `${base} ${String(n)}`;
      if (libre(nombre)) return nombre;
    }
    return base;
  };

  // La caja y la tablet de la sala van numeradas desde el principio: «Caja 1».
  const delDueno = dueno?.trim() ?? '';
  if (funcion === 'caja') return conNumero('Caja', 1);
  if (funcion === 'comandero' && delDueno === '') return conNumero('Comandero', 1);

  // El móvil de alguien, Fichar y las pantallas: su nombre, y un número si se repite.
  const base =
    puedeSerDeAlguien(funcion) && delDueno !== ''
      ? `Móvil de ${delDueno}`
      : NOMBRE_DE_LA_FUNCION[funcion];
  return libre(base) ? base : conNumero(base, 2);
}

// ── El token de un aparato con su operador ───────────────────────────────────

/**
 * Lo que manda Estook TPV en cada petición (Anexo 11.14, punto 4): **el turno del
 * operador y la llave del aparato**, los dos, en la cabecera de siempre
 * (`Authorization: Bearer tpv.<turno>.<llave>`). La API mira los dos.
 */
export function tokenDelAparato(turno: string, llave: string): string {
  return `tpv.${turno}.${llave}`;
}

const TOKEN_DEL_APARATO = /^tpv\.([A-Za-z0-9_-]{20,200})\.([A-Za-z0-9_-]{20,200})$/;

export function leerElTokenDelAparato(
  token: string,
): { readonly turno: string; readonly llave: string } | null {
  const partes = TOKEN_DEL_APARATO.exec(token);
  if (partes?.[1] === undefined || partes[2] === undefined) return null;
  return { turno: partes[1], llave: partes[2] };
}

// ── El código para vincular ──────────────────────────────────────────────────

/** Seis cifras, de un solo uso, diez minutos; y una dirección no prueba más de veinte por hora. */
export const CODIGO_PARA_VINCULAR = {
  cifras: 6,
  minutos: 10,
  porHora: 20,
  /**
   * **Y un tope de toda Estook** (la Auditoría 3, M1): la dirección de quien llama se puede
   * inventar, y cambiándola en cada intento el tope de veinte por hora no frenaba nada. Con
   * trescientos fallos en diez minutos, en todo Estook, se para diez minutos. Un local de verdad
   * vincula sus aparatos con uno o dos intentos.
   */
  fallosDeTodos: 300,
  minutosDeTodos: 10,
} as const;

export function esCodigoConForma(valor: string): boolean {
  return /^[0-9]{6}$/.test(valor);
}

/**
 * El código que trae el QR: `https://estook.com/tpv/vincular#482913`. Va detrás del `#`,
 * que el navegador no manda en ninguna petición ni queda en ningún registro (Anexo
 * 11.3, punto 3). Nulo si la dirección no es esa.
 */
export function elCodigoDeLaDireccion(rutaYAncla: {
  pathname: string;
  hash: string;
}): string | null {
  if (!/\/vincular\/?$/.test(rutaYAncla.pathname)) return null;
  const codigo = rutaYAncla.hash.replace(/^#/, '').trim();
  return esCodigoConForma(codigo) ? codigo : null;
}

// ── El PIN ───────────────────────────────────────────────────────────────────

/**
 * Las cifras del PIN, para las pantallas que lo teclean. El servidor tiene la suya
 * (`DIGITOS_DEL_PIN`, en `servidor/dominio/secretos.ts`), y una prueba vigila que sean la
 * misma: una pantalla que esperara cuatro no dejaría entrar a nadie.
 */
export const CIFRAS_DEL_PIN = 6;

/**
 * **Un PIN que se adivina** no se da (Anexo 11.4): todas las cifras iguales (111111) y
 * las escaleras, hacia arriba o hacia abajo (123456, 654321, 890123). El PIN lo da
 * Estook al azar, así que nadie lo elige; esto solo descarta los pocos que cualquiera
 * probaría primero.
 */
export function esPinFacil(pin: string): boolean {
  if (!/^[0-9]{2,}$/.test(pin)) return false;
  const cifras = Array.from({ length: pin.length }, (_, i) => Number(pin.charAt(i)));
  const pasos = cifras.slice(1).map((c, i) => (c - (cifras[i] ?? 0) + 10) % 10);
  const primero = pasos[0];
  if (primero === undefined) return false;
  const todosIgual = pasos.every((p) => p === primero);
  return todosIgual && (primero === 0 || primero === 1 || primero === 9);
}

// ── El bloqueo ───────────────────────────────────────────────────────────────

export interface AjustesDelBloqueo {
  /** La caja y el comandero para todos, sin tocar. De 1 a 10. */
  readonly minutos: number;
  /** Bloquear también al acabar cada cobro. Apagado de fábrica: el PIN, al entrar (0121). */
  readonly alCobrar: boolean;
  /** El móvil de cada camarero. De 5 a 30. */
  readonly personalMinutos: number;
  /**
   * **En la caja**, si solo entra quien ha fichado. **En un comandero no se entra nunca sin
   * fichar** (0115): se ficha antes, en la caja o en Estook.
   */
  readonly soloEntraQuienFicha: boolean;
}

/** Los de fábrica (respuesta 4 de la 0107; sin bloquear al cobrar desde la 0121). */
export const BLOQUEO_DE_FABRICA: AjustesDelBloqueo = {
  minutos: 2,
  alCobrar: false,
  personalMinutos: 10,
  soloEntraQuienFicha: false,
};

export const LIMITES_DEL_BLOQUEO = {
  minutos: { desde: 1, hasta: 10 },
  personalMinutos: { desde: 5, hasta: 30 },
} as const;

/**
 * A los cuántos minutos sin tocar se bloquea un aparato, o nulo si no se bloquea nunca:
 * las pantallas de cocina y de barra y la tablet del APPCC no tienen operador. El aparato para fichar vuelve
 * al teclado después de cada fichaje, que es otra cosa. Y **el móvil de reparto no pide el PIN en la calle**
 * (0255): lo suyo es una llave que solo abre sus entregas.
 */
export function minutosDelBloqueo(
  funcion: FuncionDelAparato,
  esPersonal: boolean,
  ajustes: AjustesDelBloqueo,
): number | null {
  if (funcion !== 'caja' && funcion !== 'comandero') return null;
  if (funcion === 'comandero' && esPersonal) return ajustes.personalMinutos;
  return ajustes.minutos;
}

/**
 * Dónde cae quien teclea su PIN: **en la sala, siempre** (la entrada nueva; Richi, 26-oct: «entrar
 * a la sala, no al inicio de baldosas»). Ya no hay inicio: lo que tenía (los agotados, los
 * ajustes) está detrás del engranaje, y fichar, arriba. Sin mesas dibujadas, la sala dice cómo
 * dibujarlas y deja pedir en «Barra y llevar». Se queda la forma de antes para que una pantalla
 * vieja, con la API nueva, también vaya a la sala.
 */
export function dondeCae(
  _funcion: FuncionDelAparato,
  _primeroDelDia: boolean,
  _hayMesas: boolean,
): 'inicio' | 'mesas' {
  return 'mesas';
}

/** Las iniciales que lleva cada mesa y cada persona: «Sara» → SA, «Jon Mikel» → JM. */
export function inicialesDe(nombre: string): string {
  const palabras = nombre
    .trim()
    .split(/\s+/)
    .filter((p) => p !== '');
  if (palabras.length === 0) return '?';
  if (palabras.length === 1) return (palabras[0] ?? '').slice(0, 2).toUpperCase();
  return `${(palabras[0] ?? '').charAt(0)}${(palabras[1] ?? '').charAt(0)}`.toUpperCase();
}
