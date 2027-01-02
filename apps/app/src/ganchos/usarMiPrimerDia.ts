import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usarSesion } from '../sesion/Sesion.tsx';

export type PasoDelPrimerDia = 'pin' | 'horario' | 'fichas' | 'fichar';

interface MiPrimerDia {
  readonly pasos: readonly { readonly paso: PasoDelPrimerDia; readonly hecho: boolean }[];
}

const CLAVE = 'mi_primer_dia';

/**
 * «Tu primer día» (0285): los tres pasos de quien entra a trabajar. Se vuelve a preguntar cada vez que se vuelve al
 * Panel, que es de donde se sale a dar cada paso. Con todo hecho, no se pregunta más en este rato.
 */
export function usarMiPrimerDia() {
  const { cliente, yo } = usarSesion();
  const cache = useQueryClient();
  const localId = yo?.local?.id ?? '';
  const rol = yo?.local?.puesto?.rol ?? '';
  const leToca = ['camarero', 'cocinero', 'jefe_de_sala', 'jefe_de_cocina'].includes(rol);
  const { data } = useQuery({
    queryKey: [CLAVE, { localId }],
    enabled: leToca && localId !== '',
    refetchOnMount: 'always',
    // Una API de antes no lo conoce: no sale, y no se insiste.
    retry: false,
    queryFn: async (): Promise<MiPrimerDia> => {
      const respuesta = await cliente.consultar<MiPrimerDia>(CLAVE, {});
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
  });

  /** Lo que solo se mira, apuntado al abrirlo: se ve hecho al momento, sin esperar a la API. */
  const mirado = useCallback(
    (que: 'horario' | 'fichas' | 'quitado') => {
      cache.setQueryData<MiPrimerDia>([CLAVE, { localId }], (antes) =>
        antes === undefined
          ? antes
          : {
              pasos:
                que === 'quitado'
                  ? []
                  : antes.pasos.map((p) => (p.paso === que ? { ...p, hecho: true } : p)),
            },
      );
      void cliente.ejecutar('ya_lo_he_mirado', { que });
    },
    [cache, cliente, localId],
  );

  return { pasos: data?.pasos ?? [], mirado };
}
