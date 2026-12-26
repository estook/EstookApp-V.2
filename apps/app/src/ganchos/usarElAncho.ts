import { useSyncExternalStore } from 'react';

/** Los tres tamaños del Centro de control (0230), los de la maqueta. El menú de la izquierda, desde 1.024. */
export type Ancho = 'movil' | 'tablet' | 'ordenador';

const TABLET = '(min-width: 768px)';
const ORDENADOR = '(min-width: 1024px)';

function escuchar(avisar: () => void): () => void {
  const todas = [window.matchMedia(TABLET), window.matchMedia(ORDENADOR)];
  for (const m of todas) m.addEventListener('change', avisar);
  return () => {
    for (const m of todas) m.removeEventListener('change', avisar);
  };
}

export function usarElAncho(): Ancho {
  return useSyncExternalStore(
    escuchar,
    () =>
      window.matchMedia(ORDENADOR).matches
        ? 'ordenador'
        : window.matchMedia(TABLET).matches
          ? 'tablet'
          : 'movil',
    () => 'ordenador',
  );
}
