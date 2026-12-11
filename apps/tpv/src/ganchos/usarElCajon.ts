import { useEffect, useSyncExternalStore } from 'react';
import { laCajaParaWindows } from '../datos/laCajaParaWindows.ts';

/**
 * **Si el cajón está abierto** (la caja 1.10.0, decisión 0179; Richi, 10-dic: «si es posible que
 * sepamos cuándo está abierta y cerrada»). Lo dice el sensor del cajón, por la caja para Windows; se
 * pregunta cada 3 segundos mientras haya alguien mirando la pantalla. Un cajón sin sensor, o una caja
 * de antes de la 1.10.0, no dice nada: el botón se queda como siempre.
 *
 * Lo comparten el botón del cajón de arriba, su aviso al minuto y la fila del cajón en Ajustes.
 */

export interface ComoEstaElCajon {
  readonly estado: 'abierto' | 'cerrado' | null;
  /** Desde cuándo está abierto (la hora de este aparato). */
  readonly desde: number | null;
  /** Quién lo abrió desde este aparato, si se sabe: quien tecleó su PIN o cobró. */
  readonly loAbrio: string | null;
}

const CADA_MS = 3_000;
/** Sin sensor no hay prisa: se vuelve a mirar de vez en cuando, por si lo enchufan. */
const SIN_SENSOR_CADA_MS = 60_000;

let ahora: ComoEstaElCajon = { estado: null, desde: null, loAbrio: null };
let quienAbrioUltimo: string | null = null;
const quienEscucha = new Set<() => void>();
let mirando = 0;
let reloj: ReturnType<typeof setTimeout> | null = null;

function cambiar(nuevo: ComoEstaElCajon) {
  if (
    nuevo.estado === ahora.estado &&
    nuevo.desde === ahora.desde &&
    nuevo.loAbrio === ahora.loAbrio
  ) {
    return;
  }
  ahora = nuevo;
  for (const f of quienEscucha) f();
}

/** **Quién lo abrió**: se dice al abrirlo desde aquí, para el aviso «lo abrió Lucía». */
export function apuntarQuienAbrioElCajon(nombre: string): void {
  quienAbrioUltimo = nombre;
}

async function mirar(): Promise<void> {
  const caja = laCajaParaWindows();
  if (caja?.comoEstaElCajon === undefined) return;
  const { estado } = await caja.comoEstaElCajon().catch(() => ({ estado: null }));
  if (estado === 'abierto') {
    cambiar({
      estado,
      desde: ahora.estado === 'abierto' ? ahora.desde : Date.now(),
      loAbrio: ahora.estado === 'abierto' ? ahora.loAbrio : quienAbrioUltimo,
    });
  } else {
    if (estado === 'cerrado') quienAbrioUltimo = null;
    cambiar({ estado, desde: null, loAbrio: null });
  }
}

function seguirMirando(): void {
  reloj = setTimeout(
    () => {
      void (document.visibilityState === 'visible' ? mirar() : Promise.resolve()).finally(() => {
        if (mirando > 0) seguirMirando();
      });
    },
    ahora.estado === null ? SIN_SENSOR_CADA_MS : CADA_MS,
  );
}

function escuchar(f: () => void): () => void {
  quienEscucha.add(f);
  return () => {
    quienEscucha.delete(f);
  };
}

/** **Cómo está el cajón**, al momento. Solo en la caja para Windows; fuera, siempre «no se sabe». */
export function usarElCajon(): ComoEstaElCajon {
  useEffect(() => {
    if (laCajaParaWindows()?.comoEstaElCajon === undefined) return undefined;
    mirando += 1;
    if (mirando === 1) {
      void mirar().finally(() => {
        if (mirando > 0 && reloj === null) seguirMirando();
      });
    }
    return () => {
      mirando -= 1;
      if (mirando === 0 && reloj !== null) {
        clearTimeout(reloj);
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

/** Que mire ya (al abrirlo desde aquí): el botón se pone ámbar sin esperar. */
export function mirarElCajonYa(): void {
  if (mirando > 0) void mirar();
}
