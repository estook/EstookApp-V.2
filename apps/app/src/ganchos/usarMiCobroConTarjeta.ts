import { useEffect } from 'react';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { FalloDeLaApi } from '../datos/FalloDeLaApi.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { seVeElCobroConTarjeta, type MiCobroConTarjeta } from '../tarjeta/contrato.ts';
import { recordarSiSeVe, seVeEnAjustes } from '../tarjeta/seVeEnAjustes.ts';

/** Lo que no va a cambiar por volver a preguntar: no le toca, o no existe en esa API. */
const NO_SE_REPITE: readonly string[] = ['sin_sesion', 'sin_permiso', 'no_existe', 'faltan_datos'];

/**
 * Cómo va el cobro con tarjeta del local (`mi_cobro_con_tarjeta`, Estook Pay · 2 · 1, 0161).
 * Lo lee Ajustes para saber si enseña la sección, y la sección para pintarla: la misma clave de
 * caché, una sola petición. Quieto si no toca (`activa`): solo quien lleva la suscripción en un
 * local lo pregunta.
 *
 * **Si falla, se repite** (0199, punto 7): antes no, y la sección no salía hasta volver a la app.
 */
export function usarMiCobroConTarjeta(
  activa: boolean,
): UseQueryResult<MiCobroConTarjeta, FalloDeLaApi> {
  const { cliente, yo } = usarSesion();
  const localId = yo?.local?.id ?? null;
  const consulta = useQuery<MiCobroConTarjeta, FalloDeLaApi>({
    queryKey: ['mi_cobro_con_tarjeta', localId],
    enabled: activa,
    retry: (veces, fallo) => veces < 2 && !NO_SE_REPITE.includes(fallo.error.codigo),
    queryFn: async () => {
      const respuesta = await cliente.consultar<MiCobroConTarjeta>('mi_cobro_con_tarjeta');
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
      return respuesta.datos;
    },
  });
  const contestado = consulta.data;
  useEffect(() => {
    if (localId !== null && contestado !== undefined) {
      recordarSiSeVe(localId, seVeElCobroConTarjeta(contestado));
    }
  }, [localId, contestado]);
  return consulta;
}

/**
 * Si la sección sale, para la lista de Ajustes y para el buscador: lo que dice la API o, mientras
 * contesta, lo último que dijo en este local. `preguntando`, si todavía no se sabe de ninguna manera.
 */
export function usarSiSeVeElCobroConTarjeta(activa: boolean): {
  readonly seVe: boolean;
  readonly preguntando: boolean;
} {
  const { yo } = usarSesion();
  const consulta = usarMiCobroConTarjeta(activa);
  const seVe = activa && seVeEnAjustes(yo?.local?.id ?? null, consulta.data);
  return { seVe, preguntando: !seVe && consulta.isLoading };
}
