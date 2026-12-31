import type { Contexto } from './contrato.ts';
import { loDevueltoEnLaWeb } from './hay-pago-online.ts';
import { loDevueltoPorForma } from './lo-devuelto-por-forma.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **Lo devuelto con tarjeta en una caja abierta** (0226; Richi, 25-dic): lo que su datáfono ha restado
 * mientras ha estado abierta, sea de un ticket de hoy o de la semana pasada.
 *
 * Con varias cajas, cada devolución cuenta en una sola: **la del cajón donde se hizo**; si se hizo en un
 * comandero o en Estook, la que cobró ese ticket; y si esa ya no está abierta, la primera que se abrió.
 * Solo entre las que estaban abiertas en ese momento.
 *
 * De una caja cerrada no se calcula nada: es lo que quedó apuntado en su Z.
 */
export async function loDevueltoConTarjetaEnLaCaja(
  contexto: Contexto,
  turnoId: string,
  /** Hasta cuándo se cuenta: al cerrarla sin internet, la hora en que se cerró. */
  hasta: Date = contexto.ahora,
): Promise<{
  readonly tarjeta: number;
  /** De eso, lo que fue a la tarjeta por la web y no por el datáfono (0267). */
  readonly enLaWeb: number;
}> {
  const suyas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string; local_id: string }[]>`
      select dr.id::text as id, e.local_id::text as local_id
        from estook.turno_de_caja e
        join facturacion.documento dr
          on dr.local_id = e.local_id and dr.preparado_en >= e.abierta_en
         and dr.preparado_en <= ${hasta.toISOString()}::timestamptz
        join facturacion.rectificacion r on r.rectificativa_id = dr.id and r.clase = 'devolucion'
        left join estook.terminal a on a.id = dr.desde_terminal
       cross join lateral (
         -- El ticket que se cobró, aunque lo devuelto sea su factura o el que lo corrigió.
         with recursive venta (id) as (
           select r.documento_id
           union
           select x.id
             from venta v
            cross join lateral (
              select k.ticket_id as id from facturacion.canje k where k.factura_id = v.id
              union all
              select h.original_id from facturacion.rehecho h where h.nuevo_id = v.id
              union all
              select c.documento_id from facturacion.rectificacion c
               where c.rectificativa_id = v.id and c.clase = 'datos'
            ) x
         )
         select t.id
           from estook.turno_de_caja t
          where t.local_id = e.local_id and t.abierta_en <= dr.preparado_en
            and (t.cerrada_en is null or t.cerrada_en > dr.preparado_en)
          order by (t.cajon_id = a.cajon_id) desc nulls last,
                   exists (select 1 from estook.cobro c join venta v on v.id = c.documento_id
                            where c.turno_id = t.id) desc,
                   t.abierta_en, t.id
          limit 1
       ) la_suya
       where e.id = ${turnoId}::uuid and e.cerrada_en is null
         and la_suya.id = e.id and facturacion.sigue_en_pie(dr.id)
    `,
  );
  const localId = suyas[0]?.local_id;
  if (localId === undefined) return { tarjeta: 0, enLaWeb: 0 };
  const porForma = await loDevueltoPorForma(
    contexto,
    localId,
    suyas.map((d) => d.id),
  );
  return {
    tarjeta: porForma.reduce((suma, d) => suma + d.tarjeta, 0),
    enLaWeb: await loDevueltoEnLaWeb(
      contexto,
      suyas.map((d) => d.id),
    ),
  };
}

/**
 * Lo deja apuntado en la caja, **justo antes de cerrarla**: cerrada ya no se toca. Sin la 0194 puesta no
 * apunta nada, y la caja se cierra igual (lección 225).
 */
export async function apuntarLoDevueltoConTarjeta(
  contexto: Contexto,
  turnoId: string,
  importe: number,
): Promise<void> {
  await enNombreDelSistema(contexto, async () => {
    const [hay] = await contexto.sql<{ si: boolean }[]>`
      select exists (
        select 1 from pg_catalog.pg_attribute
         where attrelid = 'estook.turno_de_caja'::regclass and attname = 'tarjeta_devuelta'
           and not attisdropped
      ) as si
    `;
    if (hay?.si !== true) return;
    await contexto.sql`
      update estook.turno_de_caja set tarjeta_devuelta = ${importe}
       where id = ${turnoId}::uuid and cerrada_en is null
    `;
  });
}
