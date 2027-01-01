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

export const PAGOS_SIN_TICKET =
  'Hay un pedido online pagado que todavía no tiene su ticket. Espera a que salga, o recházalo en la caja, y vuelve a probar.';

/** Si el local tiene dinero de un pedido online retenido, o cobrado y sin su ticket (0275). */
export async function hayPagosSinTicket(contexto: Contexto, localId: string): Promise<boolean> {
  if (!(await hayPagoOnlineEnLaBase(contexto))) return false;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      select 1 from estook.pago_online g
       where g.local_id = ${localId}::uuid
         and (g.estado = 'retenido'
              or (g.estado = 'cobrado' and g.cobro_id is null
                  and not exists (select 1 from estook.devolucion_online d where d.pedido_id = g.pedido_id)))
       limit 1
    `,
  );
  return filas.length > 0;
}

/** Lo que tarda como mucho en salir el ticket de lo que se acaba de aceptar. Pasado, algo ha fallado. */
const MINUTOS_PARA_SU_TICKET = 5;

/**
 * **Antes de cerrar la última caja: que ningún pedido pagado en la web se quede sin su ticket** (0275; RD
 * 1619/2012, art. 11.1). Si alguno espera, se acepta o se rechaza; si se acaba de aceptar, su ticket sale en
 * unos segundos. Lo que lleve más de cinco minutos no retiene a nadie: el ticket sale al abrir otra vez (0269).
 */
export async function siQuedaAlgoPagadoEnLaWeb(
  contexto: Contexto,
  localId: string,
  turnoId: string,
): Promise<void> {
  if (!(await hayPagoOnlineEnLaBase(contexto))) return;
  const ahora = contexto.ahora.toISOString();
  const [hay] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ espera: boolean; saliendo: boolean }[]>`
      select coalesce(bool_or(p.estado = 'nuevo' and g.estado = 'retenido'
                              and p.caduca_en > ${ahora}::timestamptz), false) as espera,
             coalesce(bool_or(p.estado = 'aceptado' and g.estado in ('retenido', 'cobrado')
                              and g.cobro_id is null
                              and p.aceptado_en > ${ahora}::timestamptz
                                                  - make_interval(mins => ${MINUTOS_PARA_SU_TICKET}::int)
                              and not exists (select 1 from estook.devolucion_online d
                                               where d.pedido_id = g.pedido_id)), false) as saliendo
        from estook.pago_online g join estook.pedido_online p on p.id = g.pedido_id
       where g.local_id = ${localId}::uuid
         and not exists (select 1 from estook.turno_de_caja t
                          where t.local_id = g.local_id and t.cerrada_en is null
                            and t.id <> ${turnoId}::uuid)
    `,
  );
  if (hay?.espera === true) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Hay un pedido online ya pagado esperando. Acéptalo o recházalo, y cierra la caja.',
    });
  }
  if (hay?.saliendo === true) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Está saliendo el ticket de un pedido online. Espera un momento y vuelve a cerrarla.',
    });
  }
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
