/**
 * **Si llegamos a Estook** (T5 · 2 · 1), dicho por lo único que no engaña: la última petición.
 * `navigator.onLine` dice si hay wifi, no si hay internet (un router sin línea da wifi); así
 * que manda lo que contestan las peticiones, y el aviso del navegador solo adelanta el corte.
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

function avisar(): void {
  for (const escucha of escuchas) escucha();
}

/** Lo dice cada petición: si llegó a Estook o se quedó sin red. */
export function marcarLaConexion(hay: boolean): void {
  if (sinInternet === !hay) return;
  sinInternet = !hay;
  desde = hay ? null : Date.now();
  avisar();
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
  return { codigo: 'sin_conexion', quePasa, queSePuedeHacer, boton: null };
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
  });
}
