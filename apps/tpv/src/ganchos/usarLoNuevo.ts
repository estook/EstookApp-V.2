import { useEffect, useSyncExternalStore } from 'react';
import { usarSesion } from '../sesion/Sesion.tsx';
import { escucharLoNuevo, leerLoNuevo, loNuevo, type LoNuevo } from '../llevar/loNuevo.ts';
import { usarLoDeLlevar } from './usarLoDeLlevar.ts';

/** Lo que ha entrado en Para llevar y no se ha visto en este aparato (0253). */
export function usarLoNuevo(): LoNuevo | null {
  return useSyncExternalStore(escucharLoNuevo, loNuevo);
}

/**
 * **Mira lo que entra, esté donde esté la sala** (0253): con cada lectura y cada vez que pasa el reloj, que
 * es cuando lo programado pasa a la cocina. Lo pone la aplicación, una vez.
 */
export function MiraLoQueEntra(): null {
  const { aparato } = usarSesion();
  const lo = usarLoDeLlevar();
  const datos = lo.data;
  const { ahora } = lo;
  useEffect(() => {
    if (datos !== undefined) leerLoNuevo(aparato.local.id, datos, ahora);
  }, [datos, ahora, aparato.local.id]);
  return null;
}
