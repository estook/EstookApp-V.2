import { z } from 'zod';
import { consulta } from '../contrato.ts';
import { elLocalDeLaSesion } from '../alta.ts';
import { enNombreDelSistema } from '../pago.ts';
import { hayLoDeLasPlataformas, type Plataforma } from '../lo-de-las-plataformas.ts';

/**
 * **Los pedidos de las plataformas de un día, uno a uno** (0193, la maqueta aprobada el 18-dic):
 * Servicio › Jornada › Cierres de caja › un día. Hora, plataforma, su número, lo vendido, lo que se
 * lleva la plataforma y cómo acabó; el cancelado, con lo que costó lo que se llegó a hacer.
 *
 * **Por partes, de 25 en 25** («Ver X pedidos más»): un local con 200 pedidos al día no se baja la
 * lista entera al abrir el día. Se sigue por la hora de llegada y el número del pedido (`despues`), no
 * por páginas: un pedido que llega mientras se mira no descoloca la lista. Los totales del día son de
 * `un_dia_de_caja` (los cuenta la base, del día entero), no la suma de lo que se ve.
 *
 * El día es el de la Jornada, el mismo que cuentan los totales: el de su entrega, o el de su
 * cancelación (como la cocina, 0161). Los aceptados nada más: lo rechazado no fue un pedido.
 */

export const PEDIDOS_POR_VEZ = 25;

export type ComoAcabo = 'entregado' | 'en_curso' | 'cancelado';

export interface UnPedidoDeLaPlataforma {
  readonly id: string;
  readonly plataforma: Plataforma;
  /** El número que ve el cliente en su app: «#4F2A1». */
  readonly codigo: string;
  /** Cuando llegó a Estook. */
  readonly hora: string;
  /** Con IVA, lo que pagó el cliente por lo del local. */
  readonly vendido: number;
  /** La comisión y el envase de su día (0193). Nulo si se canceló: ya no es una venta. */
  readonly seLleva: number | null;
  readonly como: ComoAcabo;
  /** Del cancelado: lo que costó lo que se llegó a hacer. Nulo hasta que se cierra la caja. */
  readonly mermaCentimos: number | null;
}

export interface LosPedidosDeLasPlataformas {
  readonly pedidos: readonly UnPedidoDeLaPlataforma[];
  /** Si hay más después del último: «Ver X pedidos más». */
  readonly hayMas: boolean;
  /** Cuántos quedan por ver, para el botón. */
  readonly quedan: number;
}

interface Fila {
  readonly id: string;
  readonly plataforma: Plataforma;
  readonly codigo: string;
  readonly hora: string;
  readonly vendido: number;
  readonly se_lleva: number;
  readonly cancelado: boolean;
  readonly entregado: boolean;
  readonly merma_centimos: number | null;
  readonly del_dia: number;
}

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const pedidosDeLasPlataformas = consulta<
  { fecha: string; despues_hora?: string | undefined; despues_id?: string | undefined },
  LosPedidosDeLasPlataformas
>({
  nombre: 'pedidos_de_las_plataformas',
  noEnGestion: true,
  entrada: z
    .object({
      fecha,
      // El último que ya se tiene: se pide por la dirección, así que va en dos campos, los dos o ninguno.
      despues_hora: z.string().datetime({ offset: true }).optional(),
      despues_id: z.string().min(1).max(200).optional(),
    })
    .strict()
    .refine((e) => (e.despues_hora === undefined) === (e.despues_id === undefined), {
      message: 'El último pedido va con su hora y su número.',
    }),
  exige: 'dato.ventas',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    // Sin la 0169 no se sabe lo que se lleva cada pedido: la lista, vacía, como lo de las plataformas.
    if (!(await hayLoDeLasPlataformas(contexto))) return { pedidos: [], hayMas: false, quedan: 0 };
    const desdeHora = entrada.despues_hora ?? null;
    const desdeId = entrada.despues_id ?? '';
    // Ya mirado que ve las ventas (exige): como el sistema, solo lo de este local. Por la hora de
    // llegada, con su índice y el margen de `lo_de_las_plataformas` (un programado llega antes).
    const filas = await enNombreDelSistema(
      contexto,
      () => contexto.sql<Fila[]>`
        with el_local as (
          select l.zona_horaria, l.hora_de_corte,
                 (${entrada.fecha}::date::timestamp at time zone l.zona_horaria) - interval '31 days'
                   as desde,
                 (${entrada.fecha}::date::timestamp at time zone l.zona_horaria) + interval '3 days'
                   as hasta
            from estook.local l where l.id = ${localId}::uuid
        ), pedidos as (
          select u.id, 'uber_eats'::text as plataforma, u.codigo, u.llego_en,
                 coalesce(u.total_centimos, 0) as vendido,
                 coalesce(u.comision_centimos, 0) + coalesce(u.envase_centimos, 0) as se_lleva,
                 c.liberada_en, c.anulada_en, c.abierta_en, c.id as cuenta_id
            from estook.pedido_de_uber u
            join estook.cuenta c on c.id = u.cuenta_id and c.unida_a is null
            join el_local el on u.llego_en >= el.desde and u.llego_en < el.hasta
           where u.local_id = ${localId}::uuid
          union all
          select g.id, 'glovo', g.codigo, g.llego_en,
                 g.total_centimos,
                 coalesce(g.comision_centimos, 0) + coalesce(g.envase_centimos, 0),
                 c.liberada_en, c.anulada_en, c.abierta_en, c.id
            from estook.pedido_de_glovo g
            join estook.cuenta c on c.id = g.cuenta_id and c.unida_a is null
            join el_local el on g.llego_en >= el.desde and g.llego_en < el.hasta
           where g.local_id = ${localId}::uuid
        ), del_dia as (
          select p.*
            from pedidos p, el_local el
           where ((coalesce(p.liberada_en, p.anulada_en, p.abierta_en) at time zone el.zona_horaria)
                   - el.hora_de_corte::interval)::date = ${entrada.fecha}::date
        )
        select d.id, d.plataforma, d.codigo,
               to_char(d.llego_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as hora,
               d.vendido, d.se_lleva,
               d.anulada_en is not null as cancelado,
               d.liberada_en is not null as entregado,
               -- Si no bajó nada del almacén no hubo nada que tirar: 0, sin esperar al cierre.
               case when cr.pregunta is false then 0 else cr.merma_centimos end as merma_centimos,
               (count(*) over ())::integer as del_dia
          from del_dia d
          left join estook.cancelacion_de_reparto cr on cr.cuenta_id = d.cuenta_id
         where ${desdeHora}::timestamptz is null
            or (d.llego_en, d.id) > (${desdeHora}::timestamptz, ${desdeId}::text)
         order by d.llego_en, d.id
         limit ${PEDIDOS_POR_VEZ + 1}
      `,
    );
    const vistos = filas.slice(0, PEDIDOS_POR_VEZ);
    const pedidos = vistos.map((f): UnPedidoDeLaPlataforma => ({
      id: f.id,
      plataforma: f.plataforma,
      codigo: f.codigo,
      hora: f.hora,
      vendido: f.vendido,
      seLleva: f.cancelado ? null : f.se_lleva,
      como: f.cancelado ? 'cancelado' : f.entregado ? 'entregado' : 'en_curso',
      mermaCentimos: f.cancelado ? f.merma_centimos : null,
    }));
    // `del_dia` cuenta los que quedan desde el cursor: los de esta vez y los que siguen.
    const quedan = Math.max(0, (filas[0]?.del_dia ?? 0) - vistos.length);
    return { pedidos, hayMas: filas.length > PEDIDOS_POR_VEZ, quedan };
  },
});
