import type { Contexto } from './contrato.ts';
import { FalloDeAplicacion } from './contrato.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * Lo del pago online (0267) que miran la caja y la sala, sin traerse lo de Tapaya.
 */

const deCadaPeticion = new WeakMap<object, Promise<boolean>>();

/** Si la base tiene ya la 0216: la API puede desplegarse antes que la migración (lección 225). */
export function hayPagoOnlineEnLaBase(contexto: Contexto): Promise<boolean> {
  const ya = deCadaPeticion.get(contexto.sql);
  if (ya !== undefined) return ya;
  const mira = contexto.sql<{ hay: boolean }[]>`
    select to_regclass('estook.pago_online') is not null as hay
  `.then((filas) => filas[0]?.hay === true);
  deCadaPeticion.set(contexto.sql, mira);
  return mira;
}

/** Cómo va el dinero de un pedido pagado online, para quien atiende. */
export type ElPagoEnLaCaja = 'cobrando' | 'cobrado' | 'no_ha_salido';

/** El de cada cuenta que se pagó online; las demás no salen. */
export async function losPagosDeLasCuentas(
  contexto: Contexto,
  cuentas: readonly string[],
): Promise<ReadonlyMap<string, ElPagoEnLaCaja>> {
  if (cuentas.length === 0 || !(await hayPagoOnlineEnLaBase(contexto))) return new Map();
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ cuenta_id: string; estado: string; en_la_caja: boolean }[]>`
      select p.cuenta_id::text as cuenta_id, g.estado, g.cobro_id is not null as en_la_caja
        from estook.pago_online g join estook.pedido_online p on p.id = g.pedido_id
       where p.cuenta_id = any (${`{${cuentas.join(',')}}`}::uuid[])
    `,
  );
  return new Map(
    filas.map((f) => [
      f.cuenta_id,
      f.estado === 'soltado' ? 'no_ha_salido' : f.en_la_caja ? 'cobrado' : 'cobrando',
    ]),
  );
}

/**
 * **Mientras se está cobrando lo que pagó en la web, esa cuenta no se cobra otra vez ni se cambia**: son unos
 * segundos desde que se acepta. Si su banco no lo da, queda como una cuenta normal, por cobrar.
 */
export async function siSeEstaCobrandoEnLaWeb(contexto: Contexto, cuentaId: string): Promise<void> {
  if ((await losPagosDeLasCuentas(contexto, [cuentaId])).get(cuentaId) !== 'cobrando') return;
  throw new FalloDeAplicacion('faltan_datos', {
    porque: 'El cliente ya lo ha pagado en la web y se está cobrando. Espera un momento.',
  });
}

/** Si ese cobro se pagó en la web. */
export async function esDeLaWeb(contexto: Contexto, cobroId: string): Promise<boolean> {
  if (!(await hayPagoOnlineEnLaBase(contexto))) return false;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql`select 1 from estook.pago_online where cobro_id = ${cobroId}::uuid`,
  );
  return filas.length > 0;
}

/** Si lo que devuelve ese documento ya ha ido a la tarjeta del cliente, o va de camino. */
export async function yaFueASuTarjeta(contexto: Contexto, documentoId: string): Promise<boolean> {
  if (!(await hayPagoOnlineEnLaBase(contexto))) return false;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      select 1 from estook.devolucion_online
       where documento_id = ${documentoId}::uuid and estado <> 'fallida'
    `,
  );
  return filas.length > 0;
}

/** Lo que cobró una caja por la web, sin los cobros que no cuentan (0214). */
export async function loCobradoEnLaWeb(
  contexto: Contexto,
  turnoId: string,
  fuera: readonly string[],
): Promise<number> {
  if (!(await hayPagoOnlineEnLaBase(contexto))) return 0;
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ importe: number }[]>`
      select coalesce(sum(g.importe), 0)::integer as importe
        from estook.pago_online g join estook.cobro c on c.id = g.cobro_id
       where c.turno_id = ${turnoId}::uuid and c.id <> all(${fuera as string[]}::uuid[])
    `,
  );
  return fila?.importe ?? 0;
}

/** Lo que esas devoluciones mandaron a la tarjeta del cliente por la web, y no por el datáfono. */
export async function loDevueltoEnLaWeb(
  contexto: Contexto,
  documentos: readonly string[],
): Promise<number> {
  if (documentos.length === 0 || !(await hayPagoOnlineEnLaBase(contexto))) return 0;
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ importe: number }[]>`
      select coalesce(sum(importe), 0)::integer as importe from estook.devolucion_online
       where documento_id = any (${documentos as string[]}::uuid[]) and estado <> 'fallida'
    `,
  );
  return fila?.importe ?? 0;
}

/** Lo deja apuntado en la caja, justo antes de cerrarla: cerrada ya no se toca. */
export async function apuntarLoDeLaWeb(
  contexto: Contexto,
  turnoId: string,
  importe: number,
): Promise<void> {
  if (!(await hayPagoOnlineEnLaBase(contexto))) return;
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update estook.turno_de_caja set tarjeta_en_la_web = ${importe}
       where id = ${turnoId}::uuid and cerrada_en is null
    `,
  );
}

/** De esos pedidos, los que se pagan con tarjeta al pedir. */
export async function losQuePaganAlPedir(
  contexto: Contexto,
  pedidos: readonly string[],
): Promise<ReadonlySet<string>> {
  if (pedidos.length === 0 || !(await hayPagoOnlineEnLaBase(contexto))) return new Set();
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      select pedido_id::text as id from estook.pago_online
       where pedido_id = any (${`{${pedidos.join(',')}}`}::uuid[])
    `,
  );
  return new Set(filas.map((f) => f.id));
}
