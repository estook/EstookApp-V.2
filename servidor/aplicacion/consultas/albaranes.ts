import { z } from 'zod';
import type { Incidencia } from '@estook/dominio';
import { elRelojDelLocal, loQuePuedeConLosPrecios } from '../compras.ts';
import { consulta, FalloDeAplicacion } from '../contrato.ts';
import { comoLista } from '../listas.ts';
import type { PapelDeCompra } from '../comandos/recibir.ts';
import { elLocal } from './pedidos.ts';
import { lasHojasDeLaCompra, type HojaDeLaCompra } from '../hojas-de-compra.ts';

/**
 * Lo que ha llegado (M7): las compras, con su papel. A quien no ve precios de compra no le llega
 * **ni un importe**. Lo que se ha cobrado, en `facturas-de-compra.ts`.
 */

// ── Los albaranes ────────────────────────────────────────────────────────────

export interface AlbaranEnLista {
  readonly id: string;
  readonly tipo: 'entrega' | 'devolucion';
  /** Con qué papel vino. Un tique no espera factura (0175). */
  readonly papel: PapelDeCompra;
  readonly numero: string | null;
  readonly fecha: string;
  readonly proveedorId: string;
  readonly proveedor: string;
  readonly pedidoId: string | null;
  readonly numeroDePedido: number | null;
  readonly conIncidencias: boolean;
  /** Vino menos de algo, o no se aceptó. Solo lo dice la lista. */
  readonly falto?: boolean;
  readonly lineas: number;
  readonly quienLoRecibio: string | null;
  readonly facturaId: string | null;
  readonly totalCentimos?: number;
  /** Líneas que entraron sin precio y esperan a la factura. */
  readonly sinValorar?: number;
  readonly facturaNumero?: string | null;
  /** Los dos productos que más pesan en la compra, para distinguirla de otra. Solo en la lista. */
  readonly trae?: readonly string[];
  /** A qué hora se registró, si fue ese mismo día: distingue dos del mismo proveedor. */
  readonly hora?: string | null;
}

export const entradaMisAlbaranes = z
  .object({
    vista: z.enum(['todos', 'sin_factura', 'con_incidencias', 'devoluciones']).optional(),
    proveedor_id: z.string().uuid().optional(),
    limite: z.coerce.number().int().min(1).max(200).optional(),
    salto: z.coerce.number().int().min(0).max(100_000).optional(),
    /** «2026-12»: solo lo de ese mes, entero, para la lista por días (0199, 22). */
    mes: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .optional(),
  })
  .strict();

export type EntradaMisAlbaranes = z.infer<typeof entradaMisAlbaranes>;

export interface SalidaMisAlbaranes {
  readonly albaranes: readonly AlbaranEnLista[];
  readonly hayMas: boolean;
  readonly cuantos: Readonly<Record<'sinFactura' | 'conIncidencias' | 'devoluciones', number>>;
  readonly puedeVerPrecios: boolean;
  /** Si se ha pedido un mes: lo que suma entero, y hasta dónde se puede ir. */
  readonly mes?: {
    readonly cual: string;
    readonly compras: number;
    /** Sin IVA, con lo devuelto restado. Solo a quien ve precios. */
    readonly sumaCentimos?: number;
    /** El de la primera compra. Nulo si no hay ninguna. */
    readonly primero: string | null;
    readonly ultimo: string;
  };
  readonly hoy: string;
}

/** Más compras en un mes no las tiene un local: es el tope para no pedir sin fin. */
const COMPRAS_DE_UN_MES = 500;

export const misAlbaranes = consulta<EntradaMisAlbaranes, SalidaMisAlbaranes>({
  nombre: 'mis_albaranes',
  entrada: entradaMisAlbaranes,
  exige: 'accion.enviar_pedidos',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const precios = await loQuePuedeConLosPrecios(contexto, localId);
    const vista = entrada.vista ?? 'todos';
    const mes = entrada.mes ?? null;
    const primerDia = mes === null ? null : `${mes}-01`;
    const limite = mes === null ? (entrada.limite ?? 50) : COMPRAS_DE_UN_MES;
    const salto = mes === null ? (entrada.salto ?? 0) : 0;
    const reloj = await elRelojDelLocal(contexto, localId);

    const filas = await contexto.sql<
      {
        id: string;
        tipo: 'entrega' | 'devolucion';
        papel: PapelDeCompra;
        numero: string | null;
        fecha: string;
        proveedor_id: string;
        proveedor: string;
        pedido_id: string | null;
        numero_de_pedido: number | null;
        con_incidencias: boolean;
        falto: boolean;
        lineas: number;
        quien: string | null;
        factura_id: string | null;
        factura_numero: string | null;
        total: string | null;
        sin_valorar: number;
        trae: string[] | null;
        hora: string | null;
      }[]
    >`
      select a.id, a.tipo::text as tipo,
             coalesce(to_jsonb(a) ->> 'papel', 'albaran') as papel, a.numero, to_char(a.fecha, 'YYYY-MM-DD') as fecha,
             a.proveedor_id, pv.nombre as proveedor, a.pedido_id, pd.numero as numero_de_pedido,
             a.con_incidencias,
             a.con_incidencias and exists (
               select 1 from estook.linea_de_albaran l
                where l.albaran_id = a.id
                  and l.incidencias::text[] && array['falta', 'rechazado']) as falto,
             (select count(*)::int from estook.linea_de_albaran l where l.albaran_id = a.id) as lineas,
             pe.nombre as quien, a.factura_id, f.numero as factura_numero,
             (select sum(coalesce(l.importe_facturado_centimos, l.importe_centimos))::text
                from estook.linea_de_albaran l where l.albaran_id = a.id) as total,
             (select count(*)::int from estook.linea_de_albaran l
               where l.albaran_id = a.id and l.cantidad > 0
                 and l.importe_centimos is null and l.importe_facturado_centimos is null) as sin_valorar,
             (select array_agg(x.nombre order by x.importe desc nulls last, x.nombre)
                from (select p.nombre, max(coalesce(l.importe_facturado_centimos, l.importe_centimos)) as importe
                        from estook.linea_de_albaran l
                        join estook.producto p on p.id = l.producto_id
                       where l.albaran_id = a.id
                       group by p.nombre
                       order by 2 desc nulls last, 1
                       limit 2) x) as trae,
             case when (a.recibido_en at time zone lo.zona_horaria - lo.hora_de_corte::interval)::date = a.fecha
                  then to_char(a.recibido_en at time zone lo.zona_horaria, 'FMHH24:MI') end as hora
        from estook.albaran a
        join estook.local lo on lo.id = a.local_id
        join estook.proveedor pv on pv.id = a.proveedor_id
        left join estook.pedido_de_compra pd on pd.id = a.pedido_id
        left join estook.persona pe on pe.id = a.recibido_por
        left join estook.factura_de_compra f on f.id = a.factura_id
       where a.local_id = ${localId}
         and (${entrada.proveedor_id ?? null}::uuid is null
              or a.proveedor_id = ${entrada.proveedor_id ?? null}::uuid)
         and (${primerDia}::date is null
              or (a.fecha >= ${primerDia}::date and a.fecha < ${primerDia}::date + interval '1 month'))
         -- Un tique no espera factura. Leído así vale también sin la 0175.
         and (${vista} <> 'sin_factura'
              or (a.factura_id is null
                  and coalesce(to_jsonb(a) ->> 'papel', 'albaran') <> 'tique'))
         and (${vista} <> 'con_incidencias' or a.con_incidencias)
         and (${vista} <> 'devoluciones' or a.tipo = 'devolucion')
       order by a.fecha desc, a.recibido_en desc
       limit ${limite + 1} offset ${salto}
    `;

    const cuantos = await contexto.sql<
      { sin_factura: number; con_incidencias: number; devoluciones: number }[]
    >`
      select count(*) filter (
               where factura_id is null
                 and coalesce(to_jsonb(albaran) ->> 'papel', 'albaran') <> 'tique'
             )::int as sin_factura,
             count(*) filter (where con_incidencias)::int as con_incidencias,
             count(*) filter (where tipo = 'devolucion')::int as devoluciones
        from estook.albaran
       where local_id = ${localId}
         and (${primerDia}::date is null
              or (fecha >= ${primerDia}::date and fecha < ${primerDia}::date + interval '1 month'))
    `;
    const delMes =
      mes === null
        ? []
        : await contexto.sql<{ compras: number; suma: string; primero: string | null }[]>`
            select count(distinct a.id) filter (where a.tipo = 'entrega')::int as compras,
                   coalesce(sum((case when a.tipo = 'devolucion' then -1 else 1 end)
                     * coalesce(l.importe_facturado_centimos, l.importe_centimos)), 0)::text as suma,
                   (select to_char(min(b.fecha), 'YYYY-MM') from estook.albaran b
                     where b.local_id = ${localId}) as primero
              from estook.albaran a
              left join estook.linea_de_albaran l on l.albaran_id = a.id
             where a.local_id = ${localId} and a.fecha >= ${primerDia}::date
               and a.fecha < ${primerDia}::date + interval '1 month'
          `;

    return {
      albaranes: filas.slice(0, limite).map((a) => {
        const base: AlbaranEnLista = {
          id: a.id,
          tipo: a.tipo,
          papel: a.papel,
          numero: a.numero,
          fecha: a.fecha,
          proveedorId: a.proveedor_id,
          proveedor: a.proveedor,
          pedidoId: a.pedido_id,
          numeroDePedido: a.numero_de_pedido,
          conIncidencias: a.con_incidencias,
          falto: a.falto,
          lineas: a.lineas,
          quienLoRecibio: a.quien,
          facturaId: a.factura_id,
          trae: a.trae ?? [],
          hora: a.hora,
        };
        return precios.ver
          ? {
              ...base,
              totalCentimos: a.total === null ? 0 : Number(a.total),
              sinValorar: a.sin_valorar,
              facturaNumero: a.factura_numero,
            }
          : base;
      }),
      hayMas: filas.length > limite,
      cuantos: {
        sinFactura: cuantos[0]?.sin_factura ?? 0,
        conIncidencias: cuantos[0]?.con_incidencias ?? 0,
        devoluciones: cuantos[0]?.devoluciones ?? 0,
      },
      puedeVerPrecios: precios.ver,
      ...(mes === null
        ? {}
        : {
            mes: {
              cual: mes,
              compras: delMes[0]?.compras ?? 0,
              ...(precios.ver ? { sumaCentimos: Number(delMes[0]?.suma ?? 0) } : {}),
              primero: delMes[0]?.primero ?? null,
              ultimo: reloj.hoy.slice(0, 7),
            },
          }),
      hoy: reloj.hoy,
    };
  },
});

// ── Un albarán ───────────────────────────────────────────────────────────────

export interface LineaDelAlbaran {
  readonly id: string;
  readonly productoId: string;
  readonly producto: string;
  readonly unidadDeUso: string;
  readonly formato: string | null;
  readonly pesoVariable: boolean;
  readonly formatos: number | null;
  readonly cantidad: number;
  /** Lo que se pidió de esto, en formatos, si venía en un pedido. */
  readonly pedida: number | null;
  readonly incidencias: readonly Incidencia[];
  readonly nota: string | null;
  readonly lote: string | null;
  readonly caducaEl: string | null;
  readonly importeCentimos?: number | null;
  readonly importeFacturadoCentimos?: number | null;
  readonly costeMilesimas?: number | null;
}

interface FilaDeLineaDelAlbaran {
  id: string;
  albaran_id: string;
  producto_id: string;
  producto: string;
  unidad_de_uso: string;
  formato: string | null;
  peso_variable: boolean;
  formatos: string | null;
  cantidad: string;
  pedida: string | null;
  incidencias: Incidencia[];
  nota: string | null;
  lote: string | null;
  caduca_el: string | null;
  importe: string | null;
  facturado: string | null;
  coste: string | null;
}

export async function lasLineas(
  sql: Parameters<Parameters<typeof consulta>[0]['ejecutar']>[0]['sql'],
  albaranIds: readonly string[],
): Promise<FilaDeLineaDelAlbaran[]> {
  return sql<FilaDeLineaDelAlbaran[]>`
    select l.id::text as id, l.albaran_id, l.producto_id, p.nombre as producto,
           p.unidad_de_uso::text as unidad_de_uso, p.formato, p.peso_variable,
           l.formatos::text as formatos, l.cantidad::text as cantidad,
           lp.cantidad::text as pedida, l.incidencias::text[] as incidencias, l.nota,
           lo.codigo as lote, to_char(lo.caduca_el, 'YYYY-MM-DD') as caduca_el,
           l.importe_centimos::text as importe, l.importe_facturado_centimos::text as facturado,
           l.coste_milesimas::text as coste
      from estook.linea_de_albaran l
      join estook.producto p on p.id = l.producto_id
      left join estook.lote lo on lo.id = l.lote_id
      left join estook.linea_de_pedido lp on lp.id = l.linea_de_pedido_id
     where l.albaran_id = any(${comoLista(albaranIds)}::text::uuid[])
     order by l.id
  `;
}

export function componerLinea(l: FilaDeLineaDelAlbaran, conPrecios: boolean): LineaDelAlbaran {
  const numero = (valor: string | null) => (valor === null ? null : Number(valor));
  const linea: LineaDelAlbaran = {
    id: l.id,
    productoId: l.producto_id,
    producto: l.producto,
    unidadDeUso: l.unidad_de_uso,
    formato: l.formato,
    pesoVariable: l.peso_variable,
    formatos: numero(l.formatos),
    cantidad: Number(l.cantidad),
    pedida: numero(l.pedida),
    incidencias: l.incidencias,
    nota: l.nota,
    lote: l.lote,
    caducaEl: l.caduca_el,
  };
  return conPrecios
    ? {
        ...linea,
        importeCentimos: numero(l.importe),
        importeFacturadoCentimos: numero(l.facturado),
        costeMilesimas: numero(l.coste),
      }
    : linea;
}

export interface SalidaUnAlbaran {
  readonly albaran: AlbaranEnLista & { readonly notas: string | null; readonly recibidoEn: string };
  readonly lineas: readonly LineaDelAlbaran[];
  readonly puedeVerPrecios: boolean;
  readonly puedeDevolver: boolean;
  /** Las fotos de sus hojas, mientras se guardan (3 meses). Solo a quien ve precios (0176). */
  readonly hojas: readonly HojaDeLaCompra[];
}

export const unAlbaran = consulta<{ albaran_id: string }, SalidaUnAlbaran>({
  nombre: 'un_albaran',
  entrada: z.object({ albaran_id: z.string().uuid() }).strict(),
  exige: 'accion.enviar_pedidos',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const precios = await loQuePuedeConLosPrecios(contexto, localId);

    const filas = await contexto.sql<
      {
        id: string;
        tipo: 'entrega' | 'devolucion';
        papel: PapelDeCompra;
        numero: string | null;
        fecha: string;
        proveedor_id: string;
        proveedor: string;
        pedido_id: string | null;
        numero_de_pedido: number | null;
        con_incidencias: boolean;
        quien: string | null;
        factura_id: string | null;
        factura_numero: string | null;
        notas: string | null;
        recibido_en: string;
        hora: string | null;
      }[]
    >`
      select a.id, a.tipo::text as tipo,
             coalesce(to_jsonb(a) ->> 'papel', 'albaran') as papel, a.numero, to_char(a.fecha, 'YYYY-MM-DD') as fecha,
             a.proveedor_id, pv.nombre as proveedor, a.pedido_id, pd.numero as numero_de_pedido,
             a.con_incidencias, pe.nombre as quien, a.factura_id, f.numero as factura_numero,
             a.notas, to_char(a.recibido_en, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as recibido_en,
             case when (a.recibido_en at time zone lo.zona_horaria - lo.hora_de_corte::interval)::date = a.fecha
                  then to_char(a.recibido_en at time zone lo.zona_horaria, 'FMHH24:MI') end as hora
        from estook.albaran a
        join estook.local lo on lo.id = a.local_id
        join estook.proveedor pv on pv.id = a.proveedor_id
        left join estook.pedido_de_compra pd on pd.id = a.pedido_id
        left join estook.persona pe on pe.id = a.recibido_por
        left join estook.factura_de_compra f on f.id = a.factura_id
       where a.id = ${entrada.albaran_id} and a.local_id = ${localId}
    `;
    const a = filas[0];
    if (!a) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Ese albarán no está, o no es de este local.',
      });
    }

    const lineas = (await lasLineas(contexto.sql, [a.id])).map((l) =>
      componerLinea(l, precios.ver),
    );
    const total = lineas.reduce(
      (s, l) => s + (l.importeFacturadoCentimos ?? l.importeCentimos ?? 0),
      0,
    );

    const puede = await contexto.sql<{ puede: boolean }[]>`
      select estook.puede_editar('app.almacen', ${localId}::uuid)
               and estook.puede_editar('dato.precio_de_compra', ${localId}::uuid) as puede
    `;

    const base: AlbaranEnLista = {
      id: a.id,
      tipo: a.tipo,
      papel: a.papel,
      numero: a.numero,
      fecha: a.fecha,
      proveedorId: a.proveedor_id,
      proveedor: a.proveedor,
      pedidoId: a.pedido_id,
      numeroDePedido: a.numero_de_pedido,
      conIncidencias: a.con_incidencias,
      lineas: lineas.length,
      quienLoRecibio: a.quien,
      facturaId: a.factura_id,
      hora: a.hora,
    };

    return {
      albaran: {
        ...(precios.ver
          ? { ...base, totalCentimos: total, facturaNumero: a.factura_numero }
          : base),
        notas: a.notas,
        recibidoEn: a.recibido_en,
      },
      lineas,
      puedeVerPrecios: precios.ver,
      puedeDevolver: puede[0]?.puede === true && a.tipo === 'entrega',
      hojas: await lasHojasDeLaCompra(contexto, localId, a.id),
    };
  },
});
