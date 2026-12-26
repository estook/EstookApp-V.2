import { useCallback } from 'react';
import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import type { LasCuentas, PeriodoDeLasCuentas } from '../cuentas/contrato.ts';
import { usarLoDelPanel } from './usarLoDelPanel.ts';

/** Las cuentas del plan de gestión (0232): la misma lectura para el Panel, la hoja del total y Cuentas. */
export function usarLasCuentas(
  periodo: PeriodoDeLasCuentas,
  activa = true,
): UseQueryResult<LasCuentas> {
  return usarLoDelPanel<LasCuentas>('las_cuentas', { periodo }, activa);
}

/** Lo que cambia al poner un total: las cuentas y lo que mira qué falta por hacer. */
export function usarRefrescarLasCuentas(): () => Promise<void> {
  const cache = useQueryClient();
  return useCallback(async () => {
    await Promise.all(
      ['las_cuentas', 'la_puesta_en_marcha', 'lo_de_hoy', 'mis_restaurantes', 'fogon_y_yo'].map(
        (queryKey) => cache.invalidateQueries({ queryKey: [queryKey] }),
      ),
    );
  }, [cache]);
}
