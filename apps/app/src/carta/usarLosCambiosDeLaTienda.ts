import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';

/** Mandar un cambio de la tienda online (0265). Dice si ha ido bien. */
export type Hacer = (nombre: string, entrada: Record<string, unknown>) => Promise<boolean>;

/** Manda un cambio de la tienda, vuelve a leerla y dice lo que falla. */
export function usarLosCambiosDeLaTienda() {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const hacer: Hacer = async (nombre, entrada) => {
    setError(null);
    const respuesta = await cliente.ejecutar(nombre, entrada);
    if (!respuesta.ok) setError(respuesta.error);
    await Promise.all([
      cache.invalidateQueries({ queryKey: ['mi_tienda_online'] }),
      // El envío, el mínimo y el botón «Para llevar» son los mismos en la carta del QR.
      cache.invalidateQueries({ queryKey: ['la_carta_online'] }),
    ]);
    return respuesta.ok;
  };
  return { hacer, error };
}
