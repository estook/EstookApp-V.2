import { useEffect, useSyncExternalStore } from 'react';
import { laCajaParaWindows } from '../datos/laCajaParaWindows.ts';

/**
 * **El aviso de versión nueva** (decisión 0172 §4; la caja 1.10.0, 0179). Dos, y van a la campana:
 *
 *   · **la caja para Windows**: el programa nuevo ya está descargado. «Actualizar ahora» lo cierra y lo
 *     vuelve a abrir en unos segundos, **solo si no queda nada por imprimir ni por subir**; si queda, se
 *     dice y se pone al cerrar, como siempre. Nunca solo en mitad del servicio.
 *   · **las pantallas** (los comanderos, la cocina y el navegador): la web nueva ya está guardada en el
 *     aparato; «Actualizar» la pone al momento en vez de esperar a la próxima vez que se abra.
 */

export interface LaVersionNueva {
  /** La de la caja para Windows, ya descargada («1.10.0»), o nula. */
  readonly caja: string | null;
  /** Si la web nueva ya está en el aparato. */
  readonly web: boolean;
  /** Por qué no se ha podido poner la de la caja ahora («Queda algo por imprimir»). */
  readonly porqueNo: string | null;
}

/** Lo que trae cada versión de la caja, para la campana. */
const LO_QUE_TRAE: Readonly<Record<string, string>> = {
  '1.10.0': 'Impresoras de todas las marcas, y el cajón con su botón y su PIN.',
  '1.11.0': 'Sin internet, el ticket lleva el IVA de cada plato, también lo de llevar.',
  '1.12.0': 'Solo la caja de centro guarda los PIN del equipo.',
  '1.13.0': 'Una comanda no sale dos veces si se corta internet justo al imprimirla.',
  '1.14.0': 'Lo que cambia después de mandar sale en papel con lo de antes tachado.',
  '1.15.0': 'Sin internet, el ticket a partes iguales lleva debajo lo consumido en la mesa.',
  '1.16.0': 'Quien falla muchos PIN en un día tiene que esperar un poco entre uno y otro.',
  '1.17.0':
    'La caja avisa al momento a los demás aparatos, y al cerrar resta lo devuelto con tarjeta.',
  '1.18.0': 'Imprime las etiquetas de cocina en una impresora de pegatinas.',
  '1.19.0': 'Más segura por dentro. Todo sigue igual.',
  '1.20.0': 'El logo de tu local sale en el ticket y en la factura.',
};

export function loQueTrae(version: string): string {
  return LO_QUE_TRAE[version] ?? 'Se cierra y se vuelve a abrir en unos segundos.';
}

const MIRAR_CADA_MS = 5 * 60_000;

let ahora: LaVersionNueva = { caja: null, web: false, porqueNo: null };
const quienEscucha = new Set<() => void>();
let reloj: ReturnType<typeof setInterval> | null = null;
let mirando = 0;

function cambiar(cambios: Partial<LaVersionNueva>) {
  ahora = { ...ahora, ...cambios };
  for (const f of quienEscucha) f();
}

/** La web nueva ya manda en el aparato (lo dice el trabajador de servicio). */
export function hayWebNueva(): void {
  if (!ahora.web) cambiar({ web: true });
}

async function mirarLaCaja(): Promise<void> {
  const caja = laCajaParaWindows();
  if (caja?.laVersionNueva === undefined) return;
  const version = await caja.laVersionNueva().catch(() => null);
  if (version !== ahora.caja) cambiar({ caja: version });
}

/** **Actualizar la caja ahora**: si queda algo, se dice por qué y se pone al cerrar. */
export async function actualizarLaCaja(): Promise<void> {
  const caja = laCajaParaWindows();
  if (caja?.actualizarAhora === undefined) return;
  const r = await caja.actualizarAhora().catch(() => ({ ok: false, porque: 'No se ha podido' }));
  cambiar({ porqueNo: r.ok ? null : (r.porque ?? 'No se ha podido') });
}

/** **Poner la web nueva**: recargar, ya con la nueva. */
export function actualizarLaWeb(): void {
  window.location.reload();
}

function escuchar(f: () => void): () => void {
  quienEscucha.add(f);
  return () => {
    quienEscucha.delete(f);
  };
}

export function usarLaVersionNueva(): LaVersionNueva {
  useEffect(() => {
    mirando += 1;
    if (mirando === 1 && laCajaParaWindows()?.laVersionNueva !== undefined) {
      void mirarLaCaja();
      reloj = setInterval(() => void mirarLaCaja(), MIRAR_CADA_MS);
    }
    return () => {
      mirando -= 1;
      if (mirando === 0 && reloj !== null) {
        clearInterval(reloj);
        reloj = null;
      }
    };
  }, []);
  return useSyncExternalStore(
    escuchar,
    () => ahora,
    () => ahora,
  );
}
