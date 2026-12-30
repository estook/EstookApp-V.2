import type { Contexto } from './contrato.ts';
import { laJornadaDeHoy } from './sala.ts';

/**
 * **El número del día de cada pedido sin mesa** (0253, y la venta rápida desde la 0260): 1, 2, 3… en cada
 * local, desde su hora de corte. Es el que se canta, el que sale en la comanda y el que distingue un pedido
 * de otro. **Un solo contador para la rápida y para llevar**: en un día no hay dos iguales. Lo pone el
 * servidor al abrir el pedido; lo apuntado sin internet lo recibe al subir.
 */

/** Si la 0211 ya está puesta: la API puede desplegarse antes que la migración (lección 225). */
export async function hayNumeroDeLlevar(contexto: Contexto): Promise<boolean> {
  const filas = await contexto.sql<{ si: boolean }[]>`
    select exists (
      select 1 from pg_catalog.pg_attribute
       where attrelid = 'estook.cuenta'::regclass and attname = 'numero_de_llevar'
         and not attisdropped
    ) as si
  `;
  return filas[0]?.si === true;
}

/** Le da su número a un pedido recién abierto, y apunta si viene de la venta rápida. */
export async function ponerElNumeroDeLlevar(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
  deLaRapida: boolean,
): Promise<void> {
  if (!(await hayNumeroDeLlevar(contexto))) return;
  const jornada = await laJornadaDeHoy(contexto, localId);
  // Dos que abren un pedido a la vez, de uno en uno: el segundo cuenta ya con el del primero.
  await contexto.sql`
    select pg_advisory_xact_lock(hashtextextended(${`numero-de-llevar:${localId}`}, 0))
  `;
  await contexto.sql`
    update estook.cuenta c
       set de_la_rapida = ${deLaRapida}::boolean,
           dia_de_llevar = ${jornada}::date,
           numero_de_llevar = 1 + coalesce(
             (select max(o.numero_de_llevar) from estook.cuenta o
               where o.local_id = ${localId}::uuid and o.dia_de_llevar = ${jornada}::date
                 and o.numero_de_llevar is not null), 0)
     where c.id = ${cuentaId}::uuid and c.local_id = ${localId}::uuid
  `;
}
