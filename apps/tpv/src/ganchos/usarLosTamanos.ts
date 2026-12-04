import { useSyncExternalStore } from 'react';
import { CLAVE_DE_LOS_TAMANOS, leerLosTamanos, type ElTamano } from '../logica/elCatalogo.ts';

/**
 * **El tamaño de los platos de cada sección, en este aparato** (0162, entrega 2 · 2). Lo cambian
 * los tres botones de arriba de los platos y se queda guardado en el navegador del aparato: la
 * caja puede tener los vinos en Lista y el móvil del camarero, en Grande.
 */
let tamanos: Readonly<Record<string, ElTamano>> | null = null;
const quienEscucha = new Set<() => void>();

function leer(): Readonly<Record<string, ElTamano>> {
  try {
    return leerLosTamanos(window.localStorage.getItem(CLAVE_DE_LOS_TAMANOS));
  } catch {
    return {};
  }
}

export function ponerElTamano(seccion: string, tamano: ElTamano): void {
  tamanos = { ...(tamanos ?? leer()), [seccion]: tamano };
  try {
    window.localStorage.setItem(CLAVE_DE_LOS_TAMANOS, JSON.stringify(tamanos));
  } catch {
    // En una ventana privada no se guarda: el tamaño dura lo que la pantalla.
  }
  for (const f of quienEscucha) f();
}

function escuchar(f: () => void) {
  quienEscucha.add(f);
  return () => {
    quienEscucha.delete(f);
  };
}

export function usarLosTamanos(): Readonly<Record<string, ElTamano>> {
  return useSyncExternalStore(escuchar, () => {
    tamanos ??= leer();
    return tamanos;
  });
}
