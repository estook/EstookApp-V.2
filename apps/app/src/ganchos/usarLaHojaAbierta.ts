import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Ajuste, IdDeSeccion } from '../pantallas/lasSeccionesDeAjustes.ts';
import { CLAVE_DE_COMO_VAN } from './usarLosAjustes.ts';

/**
 * **La hoja que está abierta es la del ancla** (`/ajustes/local#tu-marca`): el buscador, los avisos y los
 * correos llevan justo a ese ajuste, y el botón de atrás del móvil la cierra.
 */
export function usarLaHojaAbierta(
  seccion: IdDeSeccion,
  ajustes: readonly Ajuste[],
): { readonly abierto: Ajuste | null; readonly cerrar: () => void } {
  const donde = useLocation();
  const navegar = useNavigate();
  const cache = useQueryClient();
  // Desde la Puesta en marcha se vuelve a ella, que ya dice el paso siguiente.
  const volverA = (donde.state as { readonly volverA?: string } | null)?.volverA;
  const cerrar = useCallback(() => {
    void navegar(volverA ?? `/ajustes/${seccion}`, { replace: true });
    // Lo que se acaba de poner ya no falta: la fila, la sección y el número se releen.
    void cache.invalidateQueries({ queryKey: [CLAVE_DE_COMO_VAN] });
  }, [navegar, seccion, volverA, cache]);
  return { abierto: ajustes.find((a) => a.id === donde.hash.slice(1)) ?? null, cerrar };
}
