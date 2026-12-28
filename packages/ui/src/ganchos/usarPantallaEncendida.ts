import { useEffect } from 'react';

/**
 * Que la pantalla no se apague sola mientras está abierta (y volver a pedirlo al volver): la de cocina de
 * Estook TPV (T4 · 1, 0116) y la tablet del APPCC (0238).
 */
export function usarPantallaEncendida(): void {
  useEffect(() => {
    let cerrojo: WakeLockSentinel | null = null;
    const pedir = () => {
      if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
      void navigator.wakeLock
        .request('screen')
        .then((c) => {
          cerrojo = c;
        })
        .catch(() => {
          // Sin permiso (o sin pantalla), la tablet se apaga como siempre: nada más.
        });
    };
    pedir();
    document.addEventListener('visibilitychange', pedir);
    return () => {
      document.removeEventListener('visibilitychange', pedir);
      void cerrojo?.release();
    };
  }, []);
}
