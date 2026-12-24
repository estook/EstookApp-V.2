import {
  MOTIVO_DE_DEVOLUCION,
  VUELVE_AL_ALMACEN_CON,
  type LoCorregidoDeUnaLinea,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { loDevueltoDeLoSustituido } from './de-que-ticket-es.ts';
import { enNombreDelSistema } from './pago.ts';

/** Lo de un plato en uno de sus cobros. */
interface EnUnCobro {
  readonly linea_id: string;
  readonly documento_id: string;
  readonly con_su_sitio: boolean;
  readonly anulada: boolean;
  readonly devueltas: number;
  readonly al_almacen: number;
  readonly devuelto: number;
  readonly descuento: number;
  readonly unidades: number;
  readonly pedidas: number;
  readonly precio: number;
}

/**
 * **Lo anulado, lo devuelto y lo descontado de cada plato cobrado** (la Auditoría 3, 16.1; 0212). Las
 * devoluciones apuntan la posición de la línea en el ticket (`facturacion.rectificacion`), y cada plato
 * cobrado sabe cuál es la suya (`cobro_de_linea`). Lo usan «Por producto» y el food cost de los
 * escandallos, que miran lo que bajó del almacén a su precio de carta: así dicen **lo que se cobró**, como
 * la caja. Se lee como el sistema, como Cobros: quien pregunta ya ve las ventas, y solo se leen los platos
 * de su local que ya ha leído.
 *
 * **Un plato pagado en varios cobros** (la mesa que paga y se queda, 0167): de «4 Cañas», 1 en un
 * ticket y 3 en otro. Se suma lo de todos sus tickets; si se anula uno solo, sus unidades cuentan como
 * devueltas (y vuelven al almacén), y el plato solo sale entero si se anulan todos. **Lo que aún no se ha
 * pagado** no es venta todavía: de 4 cañas con una pagada, una.
 */
export async function loCorregido(
  contexto: Contexto,
  localId: string,
  lineas: readonly string[],
): Promise<Map<string, LoCorregidoDeUnaLinea>> {
  if (lineas.length === 0) return new Map();
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<EnUnCobro[]>`
      with suyas as materialized (
        select cl.linea_id, cl.cobro_id, cl.posicion, cl.al_saldar,
               coalesce(cl.cantidad, x.cantidad) as unidades, x.cantidad as pedidas,
               x.precio_centimos as precio, c.documento_id, c.descuento,
               exists (select 1 from facturacion.anulacion a where a.documento_id = c.documento_id)
                 as anulada
          from estook.cobro_de_linea cl
          join estook.linea_de_cuenta x on x.id = cl.linea_id
          join estook.cobro c on c.id = cl.cobro_id and c.local_id = ${localId}::uuid
         where cl.linea_id = any (${lineas as string[]}::uuid[])
      ),
      -- El descuento del cobro, entre todos sus platos, como en las_lineas_vendidas (0184).
      rebajas as (
        select r.linea_id, r.cobro_id,
               round(r.descuento * r.hasta_aqui / r.todo)
                 - round(r.descuento * (r.hasta_aqui - r.vale) / r.todo) as cuanto
          from (
            select v.*, sum(v.vale) over (partition by v.cobro_id order by v.linea_id) as hasta_aqui,
                   sum(v.vale) over (partition by v.cobro_id) as todo
              from (
                select cl.linea_id, cl.cobro_id, d.descuento,
                       (x.precio_centimos * coalesce(cl.cantidad, x.cantidad))::numeric as vale
                  from (select distinct cobro_id, descuento from suyas where descuento > 0) d
                  join estook.cobro_de_linea cl on cl.cobro_id = d.cobro_id
                  join estook.linea_de_cuenta x on x.id = cl.linea_id
              ) v
          ) r
         where r.todo > 0
      )
      select s.linea_id::text as linea_id, s.documento_id::text as documento_id,
             not s.al_saldar as con_su_sitio, s.anulada,
             coalesce(d.devueltas, 0)::int as devueltas, coalesce(d.al_almacen, 0)::int as al_almacen,
             coalesce(d.devuelto, 0)::int as devuelto, coalesce(b.cuanto, 0)::int as descuento,
             s.unidades, s.pedidas, s.precio
        from suyas s
        left join rebajas b on b.linea_id = s.linea_id and b.cobro_id = s.cobro_id
        left join lateral (
          select sum((e ->> 'cantidad')::int) as devueltas,
                 sum((e ->> 'cantidad')::int)
                   filter (where r.motivo = ${MOTIVO_DE_DEVOLUCION[VUELVE_AL_ALMACEN_CON]}) as al_almacen,
                 sum((e ->> 'importe')::int) as devuelto
            from facturacion.rectificacion r
           cross join lateral jsonb_array_elements(coalesce(r.lineas, '[]'::jsonb)) e
           where r.documento_id = s.documento_id and r.clase = 'devolucion'
             -- Una devolución que se anuló, o que Hacienda rechazó, no resta (0170), como en la caja.
             and facturacion.sigue_en_pie(r.rectificativa_id)
             and (e ->> 'linea')::int = s.posicion
        ) d on true
    `,
  );
  // Lo devuelto sobre la factura que sustituye al ticket (0212), a su plato.
  const enFacturas = new Map<string, { devueltas: number; alAlmacen: number; devuelto: number }>();
  const tickets = [...new Set(filas.map((f) => f.documento_id))];
  for (const d of await loDevueltoDeLoSustituido(contexto, localId, tickets)) {
    const antes = enFacturas.get(d.lineaId) ?? { devueltas: 0, alAlmacen: 0, devuelto: 0 };
    const vuelve = d.motivo === MOTIVO_DE_DEVOLUCION[VUELVE_AL_ALMACEN_CON];
    enFacturas.set(d.lineaId, {
      devueltas: antes.devueltas + d.cantidad,
      alAlmacen: antes.alAlmacen + (vuelve ? d.cantidad : 0),
      devuelto: antes.devuelto + d.importe,
    });
  }

  const porLinea = new Map<string, EnUnCobro[]>();
  for (const f of filas) porLinea.set(f.linea_id, [...(porLinea.get(f.linea_id) ?? []), f]);
  return new Map(
    [...porLinea].map(([lineaId, suyas]) => {
      // Lo pagado sin decir plato (partes, importes) no se anula con un solo ticket.
      const anuladas = suyas.filter((f) => f.anulada && f.con_su_sitio);
      const vivas = suyas.filter((f) => !(f.anulada && f.con_su_sitio));
      const suma = (de: readonly EnUnCobro[], que: (f: EnUnCobro) => number) =>
        de.reduce((s, f) => s + que(f), 0);
      const factura = enFacturas.get(lineaId) ?? { devueltas: 0, alAlmacen: 0, devuelto: 0 };
      const precio = suyas[0]?.precio ?? 0;
      // Lo pedido que nadie ha pagado todavía, y lo de los tickets anulados: ni venta ni gasto.
      const sinPagar = Math.max(0, (suyas[0]?.pedidas ?? 0) - suma(suyas, (f) => f.unidades));
      const fuera = suma(anuladas, (f) => f.unidades) + sinPagar;
      return [
        lineaId,
        {
          anulada: vivas.length === 0 && sinPagar === 0,
          devueltas: suma(vivas, (f) => f.devueltas) + factura.devueltas + fuera,
          alAlmacen: suma(vivas, (f) => f.al_almacen) + factura.alAlmacen + fuera,
          devuelto:
            suma(vivas, (f) => f.devuelto + f.descuento) + factura.devuelto + fuera * precio,
        },
      ];
    }),
  );
}
