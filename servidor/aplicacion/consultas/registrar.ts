import { z } from 'zod';
import { ivaDeCompraPorDefecto } from '@estook/dominio';
import type { PapelDeCompra } from '../comandos/recibir.ts';
import { elProveedor, elRelojDelLocal, loQuePuedeConLosPrecios } from '../compras.ts';
import { consulta, FalloDeAplicacion } from '../contrato.ts';
import { elLocal } from './pedidos.ts';

/**
 * Registrar una compra a mano (0199, apartado 20): a quién se le compra y lo que se le compra
 * siempre. Las dos van por lo último que se apuntó, para que lo de cada día sea un toque.
 */

export interface AQuienSeCompra {
  readonly proveedores: readonly {
    readonly id: string;
    readonly nombre: string;
    /** La última compra: cuándo y con qué papel, que es el que se propone. */
    readonly ultima: { readonly fecha: string; readonly papel: PapelDeCompra } | null;
  }[];
  /** La jornada de hoy: la fecha que se propone. */
  readonly hoy: string;
  /**
   * El día del calendario. De madrugada va uno por delante de la jornada, y una factura con la fecha
   * de hoy es de hoy (0199, 25).
   */
  readonly hoyDelCalendario: string;
}

export const aQuienSeCompra = consulta<Record<string, never>, AQuienSeCompra>({
  nombre: 'a_quien_se_compra',
  entrada: z.object({}).strict(),
  exige: 'accion.enviar_pedidos',

  async ejecutar(contexto) {
    const localId = elLocal(contexto);
    const reloj = await elRelojDelLocal(contexto, localId);
    const filas = await contexto.sql<
      { id: string; nombre: string; fecha: string | null; papel: PapelDeCompra | null }[]
    >`
      select p.id::text as id, p.nombre, to_char(u.fecha, 'YYYY-MM-DD') as fecha, u.papel
        from estook.proveedor p
        left join lateral (
          select a.fecha, a.recibido_en, coalesce(to_jsonb(a) ->> 'papel', 'albaran') as papel
            from estook.albaran a
           where a.proveedor_id = p.id and a.tipo = 'entrega'
           order by a.fecha desc, a.recibido_en desc
           limit 1
        ) u on true
       where p.local_id = ${localId} and p.activo
       order by u.fecha desc nulls last, u.recibido_en desc nulls last, p.nombre
       limit 500
    `;
    return {
      proveedores: filas.map((f) => ({
        id: f.id,
        nombre: f.nombre,
        ultima: f.fecha === null ? null : { fecha: f.fecha, papel: f.papel ?? 'albaran' },
      })),
      hoy: reloj.jornada,
      hoyDelCalendario: reloj.hoy,
    };
  },
});

export interface ProductoDeSiempre {
  readonly id: string;
  readonly nombre: string;
  readonly formato: string | null;
  readonly factor: number;
  readonly unidadDeUso: string;
  readonly pesoVariable: boolean;
  /** Lo que hay ahora, en su unidad de uso. */
  readonly hay: number;
  readonly ivaDeCompra: number | null;
  /** Lo que llegó la última vez, en su unidad de uso. */
  readonly ultimaCantidad: number;
  /** Por formato y sin IVA, el de ese proveedor. Solo a quien ve precios. */
  readonly precioCentimos?: number | null;
}

/** De cuánto atrás sale «lo de siempre». */
const DIAS_DE_LO_DE_SIEMPRE = 180;
const CUANTOS_DE_SIEMPRE = 12;

export const loDeSiempre = consulta<
  { proveedor_id: string },
  {
    readonly proveedor: { readonly id: string; readonly nombre: string };
    readonly productos: readonly ProductoDeSiempre[];
    readonly puedeVerPrecios: boolean;
    /** Falso donde no hay IVA que quitar (Canarias): entonces no se pregunta. */
    readonly llevaIva: boolean;
  }
>({
  nombre: 'lo_de_siempre',
  entrada: z.object({ proveedor_id: z.string().uuid() }).strict(),
  exige: 'accion.enviar_pedidos',

  async ejecutar(contexto, entrada) {
    const localId = elLocal(contexto);
    const proveedor = await elProveedor(contexto, entrada.proveedor_id);
    if (proveedor.localId !== localId) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese proveedor no es de este local.' });
    }
    const precios = await loQuePuedeConLosPrecios(contexto, localId);
    const [local] = await contexto.sql<{ territorio: string }[]>`
      select territorio::text as territorio from estook.local where id = ${localId}
    `;
    const filas = await contexto.sql<
      {
        id: string;
        nombre: string;
        formato: string | null;
        factor: string;
        unidad_de_uso: string;
        peso_variable: boolean;
        hay: string;
        iva_de_compra: string | null;
        categoria_fiscal: string;
        territorio: string;
        ultima: string;
        precio: string | null;
      }[]
    >`
      with comprado as (
        select l.producto_id, count(distinct a.id) as veces, max(a.fecha) as la_ultima,
               (array_agg(l.cantidad order by a.fecha desc, a.recibido_en desc, l.id desc))[1]
                 as cantidad
          from estook.albaran a
          join estook.linea_de_albaran l on l.albaran_id = a.id
         where a.proveedor_id = ${proveedor.id} and a.local_id = ${localId}
           and a.tipo = 'entrega' and l.cantidad > 0
           and a.fecha > (${contexto.ahora.toISOString()}::timestamptz)::date
                         - ${DIAS_DE_LO_DE_SIEMPRE}::int
         group by l.producto_id
      )
      select p.id::text as id, p.nombre, p.formato, p.factor::text as factor,
             p.unidad_de_uso::text as unidad_de_uso, p.peso_variable,
             coalesce(e.cantidad, 0)::text as hay, p.iva_de_compra::text as iva_de_compra,
             p.categoria_fiscal::text as categoria_fiscal, lc.territorio::text as territorio,
             c.cantidad::text as ultima,
             (select pr.precio_centimos::text from estook.precio_de_producto pr
               where pr.producto_id = p.id and pr.proveedor_id = ${proveedor.id}
                 and pr.hasta is null and pr.factor = p.factor
               limit 1) as precio
        from comprado c
        join estook.producto p on p.id = c.producto_id and p.activo
        join estook.local lc on lc.id = p.local_id
        left join estook.existencias e on e.producto_id = p.id
       order by c.veces desc, c.la_ultima desc, p.nombre
       limit ${CUANTOS_DE_SIEMPRE}
    `;
    return {
      proveedor: { id: proveedor.id, nombre: proveedor.nombre },
      productos: filas.map((f) => ({
        id: f.id,
        nombre: f.nombre,
        formato: f.formato,
        factor: Number(f.factor),
        unidadDeUso: f.unidad_de_uso,
        pesoVariable: f.peso_variable,
        hay: Number(f.hay),
        ivaDeCompra:
          f.iva_de_compra === null
            ? ivaDeCompraPorDefecto(f.categoria_fiscal, f.territorio)
            : Number(f.iva_de_compra),
        ultimaCantidad: Number(f.ultima),
        ...(precios.ver ? { precioCentimos: f.precio === null ? null : Number(f.precio) } : {}),
      })),
      puedeVerPrecios: precios.ver,
      llevaIva: ivaDeCompraPorDefecto('alimento', local?.territorio ?? '') !== null,
    };
  },
});
