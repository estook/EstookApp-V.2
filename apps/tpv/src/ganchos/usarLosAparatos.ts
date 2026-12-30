import { useQuery } from '@tanstack/react-query';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { LosAparatos } from '../datos/tipos.ts';
import { FalloDeLaSala } from './usarLaSala.ts';

/** Los aparatos vinculados del local, para verlos y añadir otro. Solo en la caja, y para quien los vincula. */
export function usarLosAparatos(encendido = true) {
  const { cliente } = usarSesion();
  return useQuery({
    queryKey: ['los_aparatos'],
    enabled: encendido,
    queryFn: async () => {
      const respuesta = await cliente.consultar<LosAparatos>('los_aparatos');
      if (!respuesta.ok) throw new FalloDeLaSala(respuesta.error);
      return respuesta.datos;
    },
    refetchInterval: 30_000,
  });
}
