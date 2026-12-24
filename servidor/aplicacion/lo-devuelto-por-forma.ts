import { FORMAS_DE_PAGO, repartirLoDevuelto, type FormaDePago } from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { enNombreDelSistema } from './pago.ts';

export type PorFormaDePago = Readonly<Record<FormaDePago, number>>;

/** Una devolución de algo que se cobró en la caja, con lo que resta de cada forma de pago. */
export interface DevolucionPorForma extends PorFormaDePago {
  readonly id: string;
}

/**
 * **Lo devuelto, en la forma con que se pagó** (0213). Antes el total restaba lo devuelto y «Tarjeta» no:
 * 33,00 € de tarjeta con 16,50 € ya devueltos. De cada devolución se busca su venta (el ticket, o la
 * factura o la corrección que lo sustituyen), lo que se pagó y sus devoluciones en pie de antes, y la regla
 * la pone `repartirLoDevuelto`. Las de algo que no pasó por la caja no salen: ahí no hay forma de pago.
 *
 * Lo lee el sistema, acotado al local: quien pregunta ya ha pasado por el permiso de lo que lee.
 */
export async function loDevueltoPorForma(
  contexto: Contexto,
  localId: string,
  devoluciones: readonly string[],
): Promise<readonly DevolucionPorForma[]> {
  if (devoluciones.length === 0) return [];
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        id: string;
        pagado: Partial<Record<FormaDePago, number>>;
        todas: { id: string; importe: number; delCajon: number }[];
      }[]
    >`
      with recursive arriba (raiz, id) as (
        select r.rectificativa_id, r.documento_id
          from facturacion.rectificacion r
          join facturacion.documento d on d.id = r.rectificativa_id
         where r.rectificativa_id = any (${devoluciones as string[]}::uuid[])
           and d.local_id = ${localId}::uuid and r.clase = 'devolucion'
        union
        select a.raiz, x.id
          from arriba a
         cross join lateral (
           select k.ticket_id as id from facturacion.canje k where k.factura_id = a.id
           union all
           select h.original_id from facturacion.rehecho h where h.nuevo_id = a.id
           union all
           select c.documento_id from facturacion.rectificacion c
            where c.rectificativa_id = a.id and c.clase = 'datos'
         ) x
      ),
      cobros as materialized (
        select a.raiz, co.id, co.documento_id
          from arriba a
          join estook.cobro co on co.documento_id = a.id and co.local_id = ${localId}::uuid
      ),
      -- Y desde los tickets, todo lo que los sustituye: ahí se apuntaron sus otras devoluciones.
      abajo (raiz, id) as (
        select c.raiz, c.documento_id from cobros c
        union
        select b.raiz, x.id
          from abajo b
         cross join lateral (
           select k.factura_id as id from facturacion.canje k where k.ticket_id = b.id
           union all
           select h.nuevo_id from facturacion.rehecho h where h.original_id = b.id
           union all
           select c.rectificativa_id from facturacion.rectificacion c
            where c.documento_id = b.id and c.clase = 'datos'
         ) x
      )
      select z.raiz::text as id,
             (select jsonb_object_agg(p.forma, p.importe)
                from (select pv.forma, sum(pv.importe)::integer as importe
                        from cobros c join estook.pago_vigente pv on pv.cobro_id = c.id
                       where c.raiz = z.raiz
                       group by pv.forma) p) as pagado,
             (select jsonb_agg(jsonb_build_object(
                       'id', dr.id, 'importe', -dr.total,
                       'delCajon', coalesce((
                          select sum(m.importe) from estook.movimiento_de_caja m
                           where m.local_id = ${localId}::uuid and m.tipo = 'devolucion'
                             and m.documento_id = dr.id
                             -- Se apunta al devolver: por su día, que tiene índice.
                             and m.en between dr.preparado_en - interval '1 day'
                                          and dr.preparado_en + interval '1 day'), 0))
                       order by dr.preparado_en, dr.numero)
                from abajo b
                join facturacion.rectificacion r on r.documento_id = b.id and r.clase = 'devolucion'
                join facturacion.documento dr on dr.id = r.rectificativa_id
               where b.raiz = z.raiz and facturacion.sigue_en_pie(dr.id)) as todas
        from (select distinct raiz from cobros) z
    `,
  );
  return filas.flatMap((f) => {
    const suya = repartirLoDevuelto(f.pagado, f.todas).get(f.id);
    return suya === undefined ? [] : [{ id: f.id, ...suya }];
  });
}

/** La suma de varias, por forma. */
export function sumarPorForma(devoluciones: readonly PorFormaDePago[]): PorFormaDePago {
  return Object.fromEntries(
    FORMAS_DE_PAGO.map((f) => [f, devoluciones.reduce((s, d) => s + d[f], 0)]),
  ) as unknown as PorFormaDePago;
}

/** Las devoluciones en pie de unas jornadas, con su día. */
async function lasDevolucionesEntre(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
): Promise<readonly { readonly id: string; readonly fecha: string }[]> {
  return enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string; fecha: string }[]>`
      select dr.id::text as id,
             to_char((dr.preparado_en at time zone l.zona_horaria) - l.hora_de_corte::interval,
                     'YYYY-MM-DD') as fecha
        from facturacion.rectificacion r
        join facturacion.documento dr on dr.id = r.rectificativa_id
        join estook.local l on l.id = dr.local_id
       where dr.local_id = ${localId}::uuid and r.clase = 'devolucion'
         -- Antes de la jornada exacta, los de esos días con holgura, por su índice (0205).
         and dr.preparado_en >= (${desde}::date::timestamp at time zone 'UTC') - interval '2 days'
         and dr.preparado_en < (${hasta}::date::timestamp at time zone 'UTC') + interval '3 days'
         -- Una devolución anulada ya no resta (0170), como en el cierre que escribe la caja.
         and facturacion.sigue_en_pie(dr.id)
         and ((dr.preparado_en at time zone l.zona_horaria) - l.hora_de_corte::interval)::date
               between ${desde}::date and ${hasta}::date
    `,
  );
}

/**
 * **Lo devuelto cada día, por forma de pago**, solo de lo que pasó por la caja: devolver una factura hecha a
 * mano (un catering) no quita nada de lo que vendieron las mesas, porque nunca estuvo ahí (0213).
 */
export async function loDevueltoDeCadaDia(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
): Promise<ReadonlyMap<string, PorFormaDePago>> {
  const todas = await lasDevolucionesEntre(contexto, localId, desde, hasta);
  const porForma = new Map(
    (
      await loDevueltoPorForma(
        contexto,
        localId,
        todas.map((d) => d.id),
      )
    ).map((d) => [d.id, d]),
  );
  const dias = new Map<string, PorFormaDePago>();
  for (const { id, fecha } of todas) {
    const suya = porForma.get(id);
    if (suya === undefined) continue;
    const habia = dias.get(fecha);
    dias.set(fecha, sumarPorForma(habia === undefined ? [suya] : [habia, suya]));
  }
  return dias;
}

export const NADA_DEVUELTO: PorFormaDePago = { efectivo: 0, tarjeta: 0, bizum: 0, cheque: 0 };

/** Todo lo devuelto, sea de la forma que sea. */
export const totalDe = (f: PorFormaDePago): number =>
  FORMAS_DE_PAGO.reduce((s, forma) => s + f[forma], 0);

/** Lo devuelto de lo que cobró una caja, sea el día que sea. */
export async function loDevueltoDeUnaCaja(
  contexto: Contexto,
  localId: string,
  turnoId: string,
): Promise<PorFormaDePago> {
  const suyas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      with recursive de (id) as (
        select c.documento_id from estook.cobro c
         where c.turno_id = ${turnoId}::uuid and c.local_id = ${localId}::uuid
        union
        select x.id
          from de
         cross join lateral (
           select k.factura_id as id from facturacion.canje k where k.ticket_id = de.id
           union all
           select h.nuevo_id from facturacion.rehecho h where h.original_id = de.id
           union all
           select c.rectificativa_id from facturacion.rectificacion c
            where c.documento_id = de.id and c.clase = 'datos'
         ) x
      )
      select r.rectificativa_id::text as id
        from de
        join facturacion.rectificacion r on r.documento_id = de.id and r.clase = 'devolucion'
       where facturacion.sigue_en_pie(r.rectificativa_id)
    `,
  );
  return sumarPorForma(
    await loDevueltoPorForma(
      contexto,
      localId,
      suyas.map((d) => d.id),
    ),
  );
}
