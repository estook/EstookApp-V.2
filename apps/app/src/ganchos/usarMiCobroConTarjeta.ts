import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { FalloDeLaApi } from '../datos/FalloDeLaApi.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { MiCobroConTarjeta } from '../tarjeta/contrato.ts';

/**
 * Cómo va el cobro con tarjeta del local (`mi_cobro_con_tarjeta`, Estook Pay · 2 · 1, 0161).
 * Lo lee Ajustes para saber si enseña la sección, y la sección para pintarla: la misma clave de
 * caché, una sola petición. Quieto si no toca (`activa`): solo quien lleva la suscripción en un
 * local lo pregunta.
 */
export function usarMiCobroConTarjeta(
  activa: boolean,
): UseQueryResult<MiCobroConTarjeta, FalloDeLaApi> {
  const { cliente, yo } = usarSesion();
  return useQuery({
    queryKey: ['mi_cobro_con_tarjeta', yo?.local?.id ?? null],
    enabled: activa,
    retry: false,
    queryFn: async () => {
      const respuesta = await cliente.consultar<MiCobroConTarjeta>('mi_cobro_con_tarjeta');
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
      return respuesta.datos;
    },
  });
}
