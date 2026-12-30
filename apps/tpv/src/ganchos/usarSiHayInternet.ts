import { useSyncExternalStore } from 'react';
import { escucharLaConexion, estamosSinInternet } from '../sinInternet/laConexion.ts';

/** Si llegamos a Estook ahora mismo, por lo que contestó la última petición. */
export function usarSiHayInternet(): boolean {
  return !useSyncExternalStore(escucharLaConexion, estamosSinInternet);
}
