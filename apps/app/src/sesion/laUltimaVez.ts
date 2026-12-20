/**
 * Cómo entró la última vez alguien en este aparato (0200), para ponérselo delante la
 * siguiente: «Hola, Sara» y su teclado, sin volver a escribir el correo.
 *
 * Se guarda **en el navegador**, como el tamaño de letra: con qué entró, su correo y su
 * nombre de pila. Y las llaves de quien entra aquí con su PIN, una por persona: en el
 * ordenador del local entran varios, y a ninguno se le pide el código del correo dos veces.
 * Una llave sola no abre nada: hace falta además el PIN.
 *
 * «No soy Sara» no borra nada: quien entre después será el que se recuerde.
 */
export type ComoEntro = 'pin' | 'contrasena' | 'google';

export interface LaUltimaVez {
  readonly como: ComoEntro;
  readonly correo: string;
  readonly nombre: string;
}

interface LoGuardado {
  readonly ultima: {
    readonly como: ComoEntro;
    readonly correo: string | null;
    readonly nombre: string | null;
  } | null;
  readonly llaves: Readonly<Record<string, string>>;
}

const DONDE = 'estook.entrada';

/** Más personas que estas en un mismo aparato no se recuerdan: la más antigua se olvida. */
const CUANTAS_LLAVES = 12;

const NADA: LoGuardado = { ultima: null, llaves: {} };

function leer(): LoGuardado {
  try {
    const guardado = JSON.parse(
      window.localStorage.getItem(DONDE) ?? 'null',
    ) as Partial<LoGuardado> | null;
    if (guardado === null || typeof guardado !== 'object') return NADA;
    return { ultima: guardado.ultima ?? null, llaves: guardado.llaves ?? {} };
  } catch {
    return NADA;
  }
}

function guardar(lo: LoGuardado): void {
  try {
    window.localStorage.setItem(DONDE, JSON.stringify(lo));
  } catch {
    // En navegación privada no se puede: se pregunta otra vez, y ya está.
  }
}

const igual = (correo: string) => correo.trim().toLowerCase();

/** La de la última vez, entera. Nula si nadie ha entrado aquí, o no se llegó a saber quién. */
export function laUltimaVez(): LaUltimaVez | null {
  const { ultima } = leer();
  if (ultima === null || ultima.correo === null || ultima.nombre === null) return null;
  return { como: ultima.como, correo: ultima.correo, nombre: ultima.nombre };
}

/**
 * Se acaba de entrar así. Con contraseña o con Google todavía no se sabe el nombre: lo pone
 * `yaSeSabeQuien` cuando la app pregunta quién es.
 */
export function recordarComoEntro(
  como: ComoEntro,
  quien?: { readonly correo: string; readonly nombre: string },
): void {
  guardar({
    ...leer(),
    ultima: { como, correo: quien?.correo ?? null, nombre: quien?.nombre ?? null },
  });
}

/** Lo llama la sesión al saber quién ha entrado. Solo completa: no cambia cómo entró. */
export function yaSeSabeQuien(correo: string, nombre: string): void {
  const lo = leer();
  if (lo.ultima === null || lo.ultima.correo !== null) return;
  guardar({ ...lo, ultima: { como: lo.ultima.como, correo: igual(correo), nombre } });
}

/** La llave de esta persona en este aparato, si ya escribió aquí el código de su correo. */
export function laLlaveDe(correo: string): string | null {
  return leer().llaves[igual(correo)] ?? null;
}

export function guardarLaLlave(correo: string, llave: string): void {
  const lo = leer();
  const otras = Object.entries(lo.llaves).filter(([de]) => de !== igual(correo));
  guardar({
    ...lo,
    llaves: Object.fromEntries([...otras.slice(1 - CUANTAS_LLAVES), [igual(correo), llave]]),
  });
}

/** El servidor dice que esa llave ya no vale: se vuelve a pedir el código. */
export function olvidarLaLlave(correo: string): void {
  const lo = leer();
  guardar({
    ...lo,
    llaves: Object.fromEntries(Object.entries(lo.llaves).filter(([de]) => de !== igual(correo))),
  });
}
