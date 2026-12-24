/**
 * **Lo que falta por subir** (T5 · 2 · 1; Arquitectura, capítulo 7): lo que se hizo sin
 * internet, en el orden en que se hizo, guardado en el aparato hasta que llega a Estook.
 *
 * Cada cosa es **un comando con su clave**, nacida aquí: subirla dos veces no la hace dos
 * veces (la idempotencia de la API). Lleva **quién la hizo** y **con qué se sube**: el turno de
 * quien estaba dentro, o la entrada sin internet de quien volvió a entrar con su PIN (que sube
 * delante, cifrada). La pantalla dice cuántas faltan: guardar sin decir que no se ha mandado
 * es peor que no guardar.
 *
 * Sobrevive a recargar el aparato, y se borra al desvincularlo. **En la caja para Windows va a su
 * disco** (M20C · 2, 0157): lo cobrado sin internet no puede depender del almacén del navegador.
 */

import { laCajaParaWindows } from '../datos/laCajaParaWindows.ts';
import type { CosaPorSubir } from './cosaPorSubir.ts';
import { enLaMesaDeOtro } from './enLaMesaDeOtro.ts';

export type {
  ConQueSeSube,
  LineaGuardada,
  PlatoGuardado,
  CobroGuardado,
  CosaPorSubir,
} from './cosaPorSubir.ts';

const DONDE = 'estook.tpv.por-subir';

/**
 * **Lo de la caja que sube con el turno de quien esté** si el de quien lo hizo ya no vale (0157): lo
 * cobrado y el dinero de la caja nunca se quedan sin subir porque internet volviera al día siguiente.
 */
export const LO_DE_LA_CAJA: ReadonlySet<string> = new Set([
  'cobrar',
  'dejar_el_cobro_en_la_caja',
  'abrir_caja',
  'cerrar_caja',
  'mover_dinero',
]);

/**
 * Dónde se guarda: el disco de la caja si el programa lo sabe (1.4.0), y si no el del navegador. Al
 * pasar a una caja que ya lo sabe, lo que hubiera en el navegador se lleva al disco una vez.
 */
function elAlmacen(): { leer(): string | null; escribir(texto: string | null): void } {
  const caja = laCajaParaWindows();
  const leerDelDisco = caja?.leerLoPorSubir;
  const guardarEnElDisco = caja?.guardarLoPorSubir;
  if (leerDelDisco !== undefined && guardarEnElDisco !== undefined) {
    return {
      leer: () => {
        const enElDisco = leerDelDisco();
        if (enElDisco !== null) return enElDisco;
        const deAntes = window.localStorage.getItem(DONDE);
        if (deAntes !== null && guardarEnElDisco(deAntes)) {
          window.localStorage.removeItem(DONDE);
        }
        return deAntes;
      },
      escribir: (texto) => {
        // Si el disco no lo coge, que al menos quede en el navegador.
        if (!guardarEnElDisco(texto)) {
          if (texto === null) window.localStorage.removeItem(DONDE);
          else window.localStorage.setItem(DONDE, texto);
        }
      },
    };
  }
  return {
    leer: () => window.localStorage.getItem(DONDE),
    escribir: (texto) => {
      if (texto === null) window.localStorage.removeItem(DONDE);
      else window.localStorage.setItem(DONDE, texto);
    },
  };
}

type Escucha = () => void;
const escuchas = new Set<Escucha>();
let enMemoria: readonly CosaPorSubir[] | null = null;

function leer(): readonly CosaPorSubir[] {
  if (enMemoria !== null) return enMemoria;
  try {
    const guardada = elAlmacen().leer();
    enMemoria = guardada === null ? [] : (JSON.parse(guardada) as CosaPorSubir[]);
  } catch {
    enMemoria = [];
  }
  return enMemoria;
}

function escribir(cola: readonly CosaPorSubir[]): void {
  enMemoria = cola;
  try {
    elAlmacen().escribir(cola.length === 0 ? null : JSON.stringify(cola));
  } catch {
    // Sin sitio, se queda en la memoria hasta subir o recargar.
  }
  for (const escucha of escuchas) escucha();
}

/** Toda la cola, la que espera y la que falló, en orden. Siempre la misma lista si no cambia. */
export function laCola(): readonly CosaPorSubir[] {
  return leer();
}

export function escucharLaCola(escucha: Escucha): () => void {
  escuchas.add(escucha);
  return () => {
    escuchas.delete(escucha);
  };
}

export function anadirALaCola(cosa: CosaPorSubir): void {
  if (leer().some((c) => c.id === cosa.id)) return;
  escribir([...leer(), cosa]);
}

export function quitarDeLaCola(id: string): void {
  escribir(leer().filter((c) => c.id !== id));
}

/**
 * La entrada sin internet ya subió: lo que queda de esa persona pasa a su turno de verdad,
 * para que, si se corta otra vez a medias, lo suyo siga sabiendo con qué subir.
 */
export function pasarAlTurno(entradaId: string, turno: string): void {
  escribir(
    leer().map((c) =>
      'entrada' in c.con && c.con.entrada === entradaId ? { ...c, con: { turno } } : c,
    ),
  );
}

/** La mesa ya estaba abierta en otro aparato (0216): lo que queda de esta cuenta, a la otra. */
export function pasarALaMesaDeOtro(de: string, a: string): void {
  escribir(enLaMesaDeOtro(leer(), de, a));
}

/** La caja de centro lo recibió: ya está en cocina, aunque Estook aún no lo sepa. */
export function marcarEnLaCaja(id: string): void {
  if (!leer().some((c) => c.id === id && c.enLaCaja !== true)) return;
  escribir(leer().map((c) => (c.id === id ? { ...c, enLaCaja: true as const } : c)));
}

/** Lo que aún no ha llegado a la caja, en su orden. */
export function loQueFaltaPasar(cola: readonly CosaPorSubir[]): readonly CosaPorSubir[] {
  return loQueEspera(cola).filter((c) => c.paraLaCaja !== undefined && c.enLaCaja !== true);
}

/**
 * Si la cocina ya tiene lo de esta mesa: todo lo mandado o marchado sin internet pasó por la caja.
 * Falso si no se ha mandado nada.
 */
export function laCocinaLoTiene(cuentaId: string, cola: readonly CosaPorSubir[]): boolean {
  const deLaMesa = loQueEspera(cola).filter(
    (c) => c.cuentaId === cuentaId && c.paraLaCaja !== undefined,
  );
  return deLaMesa.length > 0 && deLaMesa.every((c) => c.enLaCaja === true);
}

export function apuntarElFallo(id: string, fallo: string): void {
  escribir(leer().map((c) => (c.id === id ? { ...c, fallo } : c)));
}

/** Espera a otro aparato (0157): sigue en la cola, en su sitio, con el porqué. */
export function apuntarQueEspera(id: string, porque: string): void {
  if (!leer().some((c) => c.id === id && c.espera !== porque)) return;
  escribir(leer().map((c) => (c.id === id ? { ...c, espera: porque } : c)));
}

/** La caja en la que va un cobro sin internet, dicha por la caja de centro al apuntarlo (0157). */
export function ponerElTurno(id: string, turnoId: string): void {
  escribir(
    leer().map((c) => {
      if (c.id !== id || c.cobro === undefined) return c;
      const entrada = { ...(c.entrada as Record<string, unknown>), turno_id: turnoId };
      return { ...c, entrada, cobro: { ...c.cobro, turnoId } };
    }),
  );
}

/**
 * **El ticket que firmó la caja para un cobro sin internet** (T6 · 3, 0159): sube con él, y Estook
 * une el cobro a ese ticket en vez de hacer otro.
 */
export function ponerElTicket(id: string, ticket: string): void {
  escribir(
    leer().map((c) =>
      c.id !== id
        ? c
        : {
            ...c,
            entrada: { ...(c.entrada as Record<string, unknown>), ticket_sin_internet: ticket },
          },
    ),
  );
}

/** El ticket que firmó la caja para este cobro sin internet (0159), o nulo si se dio un justificante. */
export function elTicketFirmadoDe(cosa: CosaPorSubir): string | null {
  const ticket = (cosa.entrada as Record<string, unknown> | null)?.['ticket_sin_internet'];
  return typeof ticket === 'string' ? ticket : null;
}

/** **Si queda algo cobrado sin internet** (0157): con ello, desvincular se lo llevaría por delante. */
export function quedaLoCobrado(cola: readonly CosaPorSubir[]): boolean {
  return loQueEspera(cola).some((c) => LO_DE_LA_CAJA.has(c.nombre));
}

/**
 * Lo que se enseña y se cuenta: entrar y bloquear también suben, pero son de la puerta, no
 * del servicio; solo se enseñan si fallan.
 */
export function seEnsena(cosa: CosaPorSubir): boolean {
  return (
    cosa.fallo !== undefined || (cosa.nombre !== 'bloquear' && cosa.nombre !== 'entrar_con_pin')
  );
}

/** Lo que de verdad espera: lo que falló ya no se vuelve a intentar. */
export function loQueEspera(cola: readonly CosaPorSubir[]): readonly CosaPorSubir[] {
  return cola.filter((c) => c.fallo === undefined);
}

/** De qué mesa es algo de la cola, si es de alguna. */
export function laCuentaDe(cosa: Pick<CosaPorSubir, 'cuentaId' | 'entrada'>): string | null {
  if (cosa.cuentaId !== undefined) return cosa.cuentaId;
  const { entrada } = cosa;
  if (entrada === null || typeof entrada !== 'object') return null;
  const cuentaId = (entrada as Record<string, unknown>)['cuenta_id'];
  return typeof cuentaId === 'string' ? cuentaId : null;
}

/**
 * **Lo que tiene que ir detrás de lo que espera a otro aparato** (0157, 0216): el dinero de la caja y lo de
 * esa misma mesa. Lo demás no: si un comandero se quedó sin batería con un cobro dentro, la cocina no puede
 * dejar de recibir lo que se pide en la caja hasta que alguien lo cargue.
 */
export function vaDetrasDeLoQueEspera(
  cosa: Pick<CosaPorSubir, 'nombre' | 'cuentaId' | 'entrada'>,
  mesasQueEsperan: ReadonlySet<string>,
): boolean {
  const cuenta = laCuentaDe(cosa);
  return LO_DE_LA_CAJA.has(cosa.nombre) || (cuenta !== null && mesasQueEsperan.has(cuenta));
}

/** Si algo que se hace ahora tiene que ir a la cola, detrás de lo que ya hay en ella. */
export function tieneQueIrDetras(
  cola: readonly CosaPorSubir[],
  cosa: Pick<CosaPorSubir, 'nombre' | 'cuentaId' | 'entrada'>,
): boolean {
  const mesas = new Set<string>();
  let algoEspera = false;
  for (const c of loQueEspera(cola)) {
    if (c.espera === undefined && !(algoEspera && vaDetrasDeLoQueEspera(c, mesas))) return true;
    algoEspera = true;
    const cuenta = laCuentaDe(c);
    if (cuenta !== null) mesas.add(cuenta);
  }
  return algoEspera && vaDetrasDeLoQueEspera(cosa, mesas);
}

/** Al desvincular: nada del local se queda en un aparato que ya no es suyo. */
export function vaciarLaCola(): void {
  escribir([]);
}
