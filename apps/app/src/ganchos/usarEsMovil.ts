import { useSyncExternalStore } from 'react';

/** El ancho del móvil de las pantallas de lo vendido (0193; la maqueta, escena 4). */
const MOVIL = '(max-width: 640px)';
function escucharElAncho(avisar: () => void): () => void {
  const consulta = window.matchMedia(MOVIL);
  consulta.addEventListener('change', avisar);
  return () => {
    consulta.removeEventListener('change', avisar);
  };
}

/** **En el móvil, su versión** (la maqueta, escena 4): lo largo, plegado. */
export function usarEsMovil(): boolean {
  return useSyncExternalStore(
    escucharElAncho,
    () => window.matchMedia(MOVIL).matches,
    () => false,
  );
}
