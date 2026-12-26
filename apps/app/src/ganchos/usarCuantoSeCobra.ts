import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import type { CodigoDePlan, Intervalo } from '@estook/dominio';
import { FalloDeLaApi } from '../datos/FalloDeLaApi.ts';
import type { CuantoSeCobra } from '../pago/contrato.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/** De qué cambio se pregunta: otro plan, un local más o quedarse con los que hay. */
export type ElCambio =
  | { readonly que: 'plan'; readonly plan: CodigoDePlan; readonly intervalo: Intervalo }
  | { readonly que: 'un_local_mas' }
  | { readonly que: 'solo_estos' };

/** Lo que se cobra hoy por un cambio, con la cifra de Stripe y sin hacerlo (0223). */
export function usarCuantoSeCobra(
  cambio: ElCambio,
  enabled = true,
): UseQueryResult<CuantoSeCobra | null, FalloDeLaApi> {
  const { cliente, yo } = usarSesion();
  return useQuery<CuantoSeCobra | null, FalloDeLaApi>({
    queryKey: ['mi_suscripcion', yo?.organizacion?.id ?? null, 'cuanto_se_cobra', cambio],
    enabled,
    retry: false,
    // Es dinero de ahora mismo: no se enseña uno de hace un rato.
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const respuesta = await cliente.consultar<CuantoSeCobra | null>('cuanto_se_cobra', cambio);
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
      return respuesta.datos;
    },
  });
}
