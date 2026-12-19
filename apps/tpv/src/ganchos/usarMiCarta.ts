import { useQuery } from '@tanstack/react-query';
import type { CartaDeBebidas } from '@estook/ui';
import { FalloDeLaSala } from './usarLaSala.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/** `mi_carta`, la misma lectura en «Secciones» y en «Bebidas»: una sola en la memoria. */
export function usarMiCarta() {
  const { cliente } = usarSesion();
  return useQuery({
    queryKey: ['mi_carta'],
    queryFn: async () => {
      const respuesta = await cliente.consultar<CartaDeBebidas>('mi_carta');
      if (!respuesta.ok) throw new FalloDeLaSala(respuesta.error);
      return respuesta.datos;
    },
  });
}
