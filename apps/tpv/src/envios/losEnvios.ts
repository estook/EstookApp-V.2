import type { LaMesa } from '../datos/tipos.ts';
import { leerBorrador, guardarBorrador, type Borrador } from '../logica/comanda.ts';

/**
 * **Lo que va de camino a la cocina** (0215): «Mandar a cocina» y «Marchar» no hacen esperar a quien los
 * toca. El envío se apunta aquí, en el aparato, y sale por detrás (`elMensajero.ts`). Se guarda antes de
 * salir: si la app se cierra o se recarga a medias, al volver sigue con la misma clave, y Estook no lo
 * hace dos veces.
 *
 * **Aparte de la cola de sin internet** (`sinInternet/laCola.ts`) a propósito: con algo en esa cola, todo
 * lo demás que se hace en el aparato se guarda detrás. Aquí un envío lento es solo de su mesa.
 *
 * Lo que Estook no acepta no se pierde: sus platos vuelven a la mesa, sin mandar, y queda apuntado aquí
 * hasta que alguien lo ve (`LaFranjaDeLosEnvios`).
 */

export interface Envio {
  /** También su clave: la misma en cada intento. */
  readonly id: string;
  readonly que: 'mandar' | 'marchar';
  readonly cuentaId: string;
  readonly titulo: string;
  readonly entrada: Record<string, unknown>;
  /** Lo apuntado en este aparato que va en él. */
  readonly lineas: Borrador;
  /** Todos los platos que salen: los de aquí y los que otro dejó sin mandar en la mesa. */
  readonly platos: readonly string[];
  readonly pase: number | null;
  readonly quien: { readonly id: string; readonly nombre: string };
  /** El turno de quien lo mandó: sale siempre a su nombre, aunque ya esté otro. */
  readonly turno: string;
  readonly hechoEn: number;
  /**
   * La mesa como la ve quien la acaba de abrir, si el aparato aún no la ha leído: para el papel de la caja
   * si se va internet.
   */
  readonly deMomento?: LaMesa;
  /** Lleva un rato sin llegar: se dice, y se sigue intentando. */
  readonly tarda?: true;
}

export interface EnvioFallido {
  readonly id: string;
  readonly que: 'mandar' | 'marchar';
  readonly cuentaId: string;
  readonly titulo: string;
  readonly pase: number | null;
  /** «2 Croquetas, 1 Ensalada». */
  readonly platos: string;
  readonly porque: string;
}

export interface LosEnvios {
  readonly pendientes: readonly Envio[];
  readonly fallidos: readonly EnvioFallido[];
}

const DONDE = 'estook.tpv.envios';
const NINGUNO: LosEnvios = { pendientes: [], fallidos: [] };

type Escucha = () => void;
const escuchas = new Set<Escucha>();
let enMemoria: LosEnvios | null = null;

function leer(): LosEnvios {
  if (enMemoria !== null) return enMemoria;
  try {
    const guardado = window.localStorage.getItem(DONDE);
    enMemoria = guardado === null ? NINGUNO : (JSON.parse(guardado) as LosEnvios);
  } catch {
    enMemoria = NINGUNO;
  }
  return enMemoria;
}

function escribir(lo: LosEnvios): void {
  enMemoria = lo;
  try {
    if (lo.pendientes.length === 0 && lo.fallidos.length === 0) {
      window.localStorage.removeItem(DONDE);
    } else window.localStorage.setItem(DONDE, JSON.stringify(lo));
  } catch {
    // Sin sitio, sigue en la memoria: solo se perdería al recargar.
  }
  for (const escucha of [...escuchas]) escucha();
}

export function losEnvios(): LosEnvios {
  return leer();
}

export function escucharLosEnvios(escucha: Escucha): () => void {
  escuchas.add(escucha);
  return () => {
    escuchas.delete(escucha);
  };
}

/** Lo que va de camino de una mesa, en su orden. */
export function losDeLaMesa(cuentaId: string, lo: LosEnvios = leer()): readonly Envio[] {
  return lo.pendientes.filter((e) => e.cuentaId === cuentaId);
}

/** Si ese pase ya va de camino: no se ofrece marcharlo otra vez. */
export function seEstaMarchando(cuentaId: string, pase: number, lo: LosEnvios = leer()): boolean {
  return losDeLaMesa(cuentaId, lo).some((e) => e.que === 'marchar' && e.pase === pase);
}

/**
 * Apunta un envío. **Tocar dos veces es una**: si alguno de esos platos ya va de camino, o ese pase ya se
 * está marchando, no se apunta. Mandar otra vez en una mesa quita el aviso de lo que no llegó en ella.
 */
export function apuntarEnvio(envio: Envio): boolean {
  const lo = leer();
  const repetido = losDeLaMesa(envio.cuentaId, lo).some((e) =>
    envio.que === 'marchar'
      ? e.que === 'marchar' && e.pase === envio.pase
      : e.platos.some((id) => envio.platos.includes(id)),
  );
  if (repetido) return false;
  escribir({
    pendientes: [...lo.pendientes, envio],
    fallidos: lo.fallidos.filter((f) => f.cuentaId !== envio.cuentaId),
  });
  return true;
}

export function quitarEnvio(id: string): void {
  const lo = leer();
  if (!lo.pendientes.some((e) => e.id === id)) return;
  escribir({ ...lo, pendientes: lo.pendientes.filter((e) => e.id !== id) });
}

export function marcarQueTarda(id: string): void {
  const lo = leer();
  if (!lo.pendientes.some((e) => e.id === id && e.tarda !== true)) return;
  escribir({
    ...lo,
    pendientes: lo.pendientes.map((e) => (e.id === id ? { ...e, tarda: true as const } : e)),
  });
}

/** «2 Croquetas, 1 Ensalada», sin repetir los platos de dentro de un menú. */
export function losPlatosEnPalabras(lineas: Borrador): string {
  return lineas
    .filter((l) => l.parteDe === null)
    .map((l) => `${String(l.cantidad)} ${l.nombre}`)
    .join(', ');
}

/**
 * **No ha llegado**: sus platos vuelven a lo apuntado de esa mesa, delante de lo nuevo, y queda el aviso.
 * Todo antes de quitarlo de los pendientes, para que un corte a medias no se lleve nada.
 */
export function apuntarQueNoLlego(envio: Envio, porque: string): void {
  const ahora = leerBorrador(envio.cuentaId);
  const ya = new Set(ahora.map((l) => l.id));
  if (envio.lineas.length > 0) {
    guardarBorrador(envio.cuentaId, [...envio.lineas.filter((l) => !ya.has(l.id)), ...ahora]);
  }
  const lo = leer();
  escribir({
    pendientes: lo.pendientes.filter((e) => e.id !== envio.id),
    fallidos: [
      ...lo.fallidos.filter((f) => f.id !== envio.id),
      {
        id: envio.id,
        que: envio.que,
        cuentaId: envio.cuentaId,
        titulo: envio.titulo,
        pase: envio.pase,
        platos: losPlatosEnPalabras(envio.lineas),
        porque,
      },
    ],
  });
}

/** «Entendido»: ya lo ha visto. */
export function olvidarElFallo(id: string): void {
  const lo = leer();
  escribir({ ...lo, fallidos: lo.fallidos.filter((f) => f.id !== id) });
}

/** Al desvincular: nada del local se queda en un aparato que ya no es suyo. */
export function vaciarLosEnvios(): void {
  escribir(NINGUNO);
}

/** Lo de otra prueba, fuera: se vuelve a leer del aparato, como al recargar. */
export function volverALeerLosEnvios(): void {
  enMemoria = null;
}

// ═══ El turno de cada mesa ════════════════════════════════════════════════════

/** Lo que no toca nada de la mesa: contestar a la cocina no espera a nadie. */
const NO_ESPERA: ReadonlySet<string> = new Set(['ya_voy']);

/** Las mesas con algo de camino que nombra esta orden: la suya, la otra al juntar, varias al pasar. */
export function lasMesasQueEsperan(
  nombre: string,
  entrada: unknown,
  lo: LosEnvios = leer(),
): readonly string[] {
  if (NO_ESPERA.has(nombre) || lo.pendientes.length === 0) return [];
  const texto = JSON.stringify(entrada ?? null);
  return [...new Set(lo.pendientes.map((e) => e.cuentaId))].filter((id) => texto.includes(id));
}

export type ComoAcabaron = 'nada' | 'llego' | 'no_llego' | 'tarda';

/**
 * **Lo de una mesa, en su orden** (0215): cobrar, liberar, mover o juntar esperan a lo que esa mesa tenga
 * de camino. Las demás mesas no esperan. Con un tope: pasado, se dice, y nadie se queda pillado.
 */
export function esperarALosEnvios(
  cumple: (e: Envio) => boolean,
  topeMs: number,
): Promise<ComoAcabaron> {
  const suyos = new Set(
    leer()
      .pendientes.filter(cumple)
      .map((e) => e.id),
  );
  if (suyos.size === 0) return Promise.resolve('nada');
  return new Promise((listo) => {
    let reloj: ReturnType<typeof setTimeout> | null = null;
    const acabar = (como: ComoAcabaron) => {
      if (reloj !== null) clearTimeout(reloj);
      dejar();
      listo(como);
    };
    const mirar = () => {
      const lo = leer();
      if (lo.pendientes.some((e) => suyos.has(e.id))) return;
      acabar(lo.fallidos.some((f) => suyos.has(f.id)) ? 'no_llego' : 'llego');
    };
    const dejar = escucharLosEnvios(mirar);
    reloj = setTimeout(() => {
      acabar('tarda');
    }, topeMs);
  });
}
