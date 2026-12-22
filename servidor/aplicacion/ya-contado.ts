import { fechaOperativa, yaEstariaAlContar, type FechaOperativa } from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { comoLista } from './listas.ts';

/**
 * **Que nada cuente dos veces** (0199, 27, la C): lo que se contó el día en que llegó una compra, o
 * después, y se registra ahora. Quien contó ya lo vio en la cámara, así que el almacén ya lo tiene.
 *
 * Contar es cerrar un inventario, mandarlo a cerrar (al cerrarlo se corrige por lo contado) o decir
 * cuánto hay de un producto.
 */
export interface YaContado {
  readonly productoId: string;
  /** El día en que se contó por última vez. */
  readonly contadoEl: FechaOperativa;
  /** Hasta qué línea del libro llegaba lo contado: ahí cae esta compra en las cuentas (0079). */
  readonly hastaMovimiento: string;
  /** Lo que se propone: contado después del día en que llegó, ya estaba. */
  readonly ya: boolean;
}

/** El día del papel, o el que tenía el pedido para llegar. Nunca uno que no ha llegado. */
export function elDiaQueLlego(dia: string | null, jornada: FechaOperativa): FechaOperativa {
  return dia !== null && dia < jornada ? fechaOperativa(dia) : jornada;
}

export async function loYaContado(
  contexto: Contexto,
  localId: string,
  productoIds: readonly string[],
  llego: FechaOperativa,
): Promise<ReadonlyMap<string, YaContado>> {
  if (productoIds.length === 0) return new Map();
  const filas = await contexto.sql<{ producto_id: string; dia: string; hasta: string }[]>`
    select distinct on (x.producto_id) x.producto_id::text as producto_id,
           to_char(x.dia, 'YYYY-MM-DD') as dia, x.hasta::text as hasta
      from (
        select li.producto_id, li.contado_en as en, li.hasta_movimiento as hasta,
               -- La jornada del local, con su hora de corte: contar a la 1:00 es de ese día.
               ((li.contado_en at time zone lc.zona_horaria) - lc.hora_de_corte::interval)::date as dia
          from estook.linea_de_inventario li
          join estook.inventario i on i.id = li.inventario_id
          join estook.local lc on lc.id = li.local_id
         where li.local_id = ${localId}::uuid and i.estado in ('contado', 'cerrado')
           and not li.recontar
           and li.producto_id = any (${comoLista(productoIds)}::text::uuid[])
        union all
        select m.producto_id, m.ocurrido_en, m.id, m.fecha_operativa
          from estook.movimiento_de_stock m
         where m.local_id = ${localId}::uuid and m.tipo = 'ajuste'
           and m.producto_id = any (${comoLista(productoIds)}::text::uuid[])
      ) x
     where x.dia >= ${llego}::date
     order by x.producto_id, x.en desc
  `;
  return new Map(
    filas.map((f) => {
      const contadoEl = f.dia as FechaOperativa;
      return [
        f.producto_id,
        {
          productoId: f.producto_id,
          contadoEl,
          hastaMovimiento: f.hasta,
          ya: yaEstariaAlContar(llego, contadoEl),
        },
      ];
    }),
  );
}
