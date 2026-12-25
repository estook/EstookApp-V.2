/**
 * **Si llegamos a Estook** (T5 · 2 · 1), dicho por lo único que no engaña: la última petición.
 * `navigator.onLine` dice si hay wifi, no si hay internet (un router sin línea da wifi); así
 * que manda lo que contestan las peticiones, y el aviso del navegador solo adelanta el corte.
 *
 * Y **qué es lo que falla** (0220): el internet del local, o Estook. Si contesta algo que no es Estook
 * (`Estook no responde`), es Estook. Si no contesta nada, se le pregunta a la web, que está en otra casa que
 * la API: si ella contesta, internet va bien y lo caído es Estook. Sin saberlo, internet, como siempre.
 *
 * Y **el aviso de la vuelta**, una vez: «Conexión recuperada · 12 cosas subidas, ninguna
 * repetida» (Anexo 10.9).
 */

export interface LaVuelta {
  readonly subidas: number;
  readonly fallidas: number;
  /** Los tickets emitidos de lo cobrado sin internet (0157). */
  readonly tickets?: number;
}

type Escucha = () => void;
const escuchas = new Set<Escucha>();
let sinInternet = false;
/** Desde cuándo, para «Sin internet desde las 21:02» (maqueta del 29-nov, pestaña 3). */
let desde: number | null = null;
let vuelta: LaVuelta | null = null;

export type LoQueFalla = 'internet' | 'estook';
let queFalla: LoQueFalla = 'internet';
/** Cuándo se le preguntó a la web por última vez: no más de una pregunta cada diez segundos. */
let preguntadoEn = 0;
const PREGUNTAR_CADA_MS = 10_000;
const LA_WEB_CONTESTA_EN_MS = 4_000;

function avisar(): void {
  for (const escucha of escuchas) escucha();
}

function ponerLoQueFalla(nuevo: LoQueFalla): void {
  if (queFalla === nuevo) return;
  queFalla = nuevo;
  avisar();
}

/**
 * **¿Hay internet?** Se le pregunta a la web del TPV, sin nada guardado de por medio (con `HEAD`, el
 * trabajador de servicio no contesta por ella). Que conteste lo que sea vale: hay internet.
 */
async function contestaLaWeb(): Promise<boolean> {
  if (!navigator.onLine) return false;
  const corte = new AbortController();
  const reloj = setTimeout(() => {
    corte.abort();
  }, LA_WEB_CONTESTA_EN_MS);
  try {
    await fetch(new URL('manifest.webmanifest', document.baseURI), {
      method: 'HEAD',
      cache: 'no-store',
      signal: corte.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(reloj);
  }
}

async function mirarQueFalla(): Promise<void> {
  if (Date.now() - preguntadoEn < PREGUNTAR_CADA_MS) return;
  preguntadoEn = Date.now();
  const hayInternet = await contestaLaWeb();
  if (sinInternet) ponerLoQueFalla(hayInternet ? 'estook' : 'internet');
}

/** Lo dice cada petición: si llegó a Estook o no, y si contestó otro en su lugar. */
export function marcarLaConexion(hay: boolean, contestoOtro = false): void {
  if (sinInternet === hay) {
    sinInternet = !hay;
    desde = hay ? null : Date.now();
    queFalla = !hay && contestoOtro ? 'estook' : 'internet';
    preguntadoEn = 0;
    avisar();
  }
  if (hay || typeof window === 'undefined') return;
  if (contestoOtro) ponerLoQueFalla('estook');
  else void mirarQueFalla();
}

/** Qué es lo que falla ahora: solo cuenta sin conexión. */
export function loQueFalla(): LoQueFalla {
  return queFalla;
}

/**
 * **El mismo texto, sin echarle la culpa a internet si lo caído es Estook** (0220): «Sin internet, la caja
 * la abre quien la lleva» pasa a «Estook no responde: la caja la abre quien la lleva».
 */
export function segunLoQueFalla(texto: string, que: LoQueFalla = queFalla): string {
  if (que === 'internet') return texto;
  return texto
    .replace(/^Sin (?:internet|conexión)(?:[,:] )/, 'Estook no responde: ')
    .replace(/^Sin (?:internet|conexión)\. /, 'Estook no responde. ')
    .replace(/^Sin (?:internet|conexión)$/, 'Estook no responde')
    .replace(/^Sin (?:internet|conexión) no /, 'Estook no responde y no ')
    .replace(/^Sin internet y sin /, 'Estook no responde, y sin ')
    .replace(/\b(vuelva|volver|vuelve) internet\b/g, '$1 Estook');
}

export function estamosSinInternet(): boolean {
  return sinInternet;
}

/** Desde cuándo no hay internet, en el reloj del aparato; nulo si hay. */
export function sinInternetDesde(): number | null {
  return desde;
}

/**
 * **Lo que se dice al no poder hacer algo sin internet** (0157), con la forma de un error de la API:
 * así lo enseña la pantalla de siempre. «Sin internet. Hazlo cuando vuelva», con su porqué.
 */
export function dichoSinInternet(quePasa: string, queSePuedeHacer = 'Hazlo cuando vuelva.') {
  return {
    codigo: 'sin_conexion',
    quePasa: segunLoQueFalla(quePasa),
    queSePuedeHacer: segunLoQueFalla(queSePuedeHacer),
    boton: null,
  };
}

export function laVuelta(): LaVuelta | null {
  return vuelta;
}

export function avisarDeLaVuelta(subido: LaVuelta | null): void {
  vuelta = subido;
  avisar();
}

export function escucharLaConexion(escucha: Escucha): () => void {
  escuchas.add(escucha);
  return () => {
    escuchas.delete(escucha);
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('offline', () => {
    marcarLaConexion(false);
    // Lo dice el propio aparato: se ha ido la red, no Estook.
    ponerLoQueFalla('internet');
  });
}
