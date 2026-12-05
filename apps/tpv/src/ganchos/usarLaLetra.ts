import { useEffect, useSyncExternalStore } from 'react';

/**
 * **El tamaño de letra de Estook TPV** (0162, entrega 4): pequeña, normal o grande, **de cada
 * aparato**, como el tema. Son los tres de Estook (B2: 0,9 · 1 · 1,15, y en el teléfono la pequeña
 * un escalón más, `base.css`), y **la pequeña es la de fábrica**: Richi, «la pequeña es la
 * predeterminada». Antes el TPV seguía la «Automática» de Estook y no se podía elegir en él.
 *
 * Se guarda con su propia clave y no con la de Estook (`estook.tamano-de-letra`): el TPV y Estook
 * viven en el mismo dominio, y elegir la letra grande en la caja no tiene que agrandar Estook en
 * ese ordenador, ni al revés.
 */
export type LetraDelTpv = 'pequena' | 'normal' | 'grande';

export const LAS_LETRAS: readonly { readonly valor: LetraDelTpv; readonly texto: string }[] = [
  { valor: 'pequena', texto: 'Pequeña' },
  { valor: 'normal', texto: 'Normal' },
  { valor: 'grande', texto: 'Grande' },
];

const CLAVE = 'estook.tpv.letra';
const CAMBIO = 'estook:letra-del-tpv';

function leer(): LetraDelTpv {
  try {
    const guardada = localStorage.getItem(CLAVE);
    return guardada === 'normal' || guardada === 'grande' ? guardada : 'pequena';
  } catch {
    return 'pequena';
  }
}

export function ponerLaLetra(letra: LetraDelTpv): void {
  try {
    localStorage.setItem(CLAVE, letra);
  } catch {
    // Sin almacenamiento (ventana privada): vale para esta vez.
  }
  window.dispatchEvent(new Event(CAMBIO));
}

function suscribir(aviso: () => void): () => void {
  window.addEventListener(CAMBIO, aviso);
  window.addEventListener('storage', aviso);
  return () => {
    window.removeEventListener(CAMBIO, aviso);
    window.removeEventListener('storage', aviso);
  };
}

export function usarLaLetraElegida(): LetraDelTpv {
  return useSyncExternalStore(suscribir, leer, () => 'pequena');
}

/** Pone la letra en el `<html>` (`data-letra`, la de `base.css`) y la cambia al elegir otra. */
export function usarLaLetraDelTpv(): void {
  const elegida = usarLaLetraElegida();
  useEffect(() => {
    document.documentElement.dataset['letra'] = elegida;
  }, [elegida]);
}
