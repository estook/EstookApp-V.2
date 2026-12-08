import type { APIRequestContext } from '@playwright/test';
import { ejecutarEnLaApi } from './en-la-app.ts';

/**
 * **La mesa ha comido** (0170): sus pases, marchados, y la cocina lo ha sacado todo. Desde la 0170 una
 * mesa con algo por servir no se libera al cobrarla (pagan y siguen comiendo), así que las pruebas que
 * cobran una mesa que ya ha comido la sirven antes, como haría la sala. La misma idea que
 * `servirLaMesa` en las pruebas de la API (`base-de-datos/pruebas/la-mesa-servida.ts`), pero con los
 * comandos de la sala y de la cocina.
 */
export async function laMesaHaComido(
  peticion: APIRequestContext,
  enLaCaja: string,
  cuentaId: string,
  pasesPorMarchar: readonly number[] = [],
): Promise<void> {
  for (const pase of pasesPorMarchar) {
    await ejecutarEnLaApi(peticion, enLaCaja, 'marchar', { cuenta_id: cuentaId, pase });
  }
  await ejecutarEnLaApi(peticion, enLaCaja, 'todo_fuera', { cuenta_id: cuentaId });
}

/**
 * **«Liberar mesa después del cobro», marcado en el local** (0170: desmarcado de fábrica). Las pruebas
 * que cuentan con que la mesa se libere al cobrarla lo marcan, como haría el local en Ajustes del TPV ›
 * La caja. Lo demás, como viene de fábrica.
 */
export async function liberarAlCobrar(
  peticion: APIRequestContext,
  enLaCaja: string,
): Promise<void> {
  await ejecutarEnLaApi(peticion, enLaCaja, 'guardar_ajustes_de_la_caja', {
    caja_la_abren: 'encargados',
    recuento_al_abrir: false,
    contar_a_ciegas: true,
    fondo_de_siempre: null,
    con_bizum: false,
    con_cheque: false,
    liberar_al_cobrar: true,
  });
}
