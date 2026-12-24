import type { Contexto } from './contrato.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **De qué tickets es un documento** (0212): el mismo ticket; los que sustituye la factura que pidió el
 * cliente; el que rechazó Hacienda y este corrige; o la factura a la que este corrige los datos. El cobro
 * de la caja guarda **el ticket que se hizo al cobrar** y no cambia, así que lo que se devuelve sobre
 * cualquiera de los otros tiene que llegar hasta él: por aquí salen el dinero del cajón y el género que
 * vuelve al almacén.
 *
 * Devuelve el propio documento y todos los que hay detrás. Lo lee el sistema: quien devuelve no tiene por
 * qué llevar la facturación.
 */
export async function losDocumentosDeLaVenta(
  contexto: Contexto,
  documentoId: string,
): Promise<string[]> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      with recursive de (id) as (
        select ${documentoId}::uuid
        union
        select x.id
          from de
         cross join lateral (
           select k.ticket_id as id from facturacion.canje k where k.factura_id = de.id
           union all
           select h.original_id from facturacion.rehecho h where h.nuevo_id = de.id
           union all
           select r.documento_id from facturacion.rectificacion r
            where r.rectificativa_id = de.id and r.clase = 'datos'
         ) x
      )
      select id::text as id from de
    `,
  );
  return filas.map((f) => f.id);
}

/** Un plato de un ticket y cuánto se devolvió de él sobre el documento que lo sustituye. */
export interface LoDevueltoDeUnPlato {
  readonly rectificativaId: string;
  readonly motivo: string;
  readonly cobroId: string;
  readonly lineaId: string;
  /** Su sitio en el ticket. */
  readonly posicion: number;
  readonly cantidad: number;
  readonly importe: number;
}

/**
 * **De qué plato es lo devuelto sobre una factura** (0212). La factura junta los platos iguales de sus
 * tickets y los pone en otro orden: la cuenta la hace la base (`lo_devuelto_de_lo_sustituido`, 0184), que
 * mira los tickets que se le dicen. Sin la 0184, nada, como hasta ahora.
 */
export async function loDevueltoDeLoSustituido(
  contexto: Contexto,
  localId: string,
  tickets: readonly string[],
): Promise<readonly LoDevueltoDeUnPlato[]> {
  if (tickets.length === 0) return [];
  const [esta] = await contexto.sql<{ si: boolean }[]>`
    select to_regprocedure('facturacion.lo_devuelto_de_lo_sustituido(uuid,uuid[])') is not null as si
  `;
  if (esta?.si !== true) return [];
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        rectificativa_id: string;
        motivo: string;
        cobro_id: string;
        linea_id: string;
        posicion: number;
        cantidad: number;
        importe: number;
      }[]
    >`
      select rectificativa_id::text as rectificativa_id, motivo, cobro_id::text as cobro_id,
             linea_id::text as linea_id, posicion, cantidad, importe
        from facturacion.lo_devuelto_de_lo_sustituido(${localId}::uuid, ${tickets as string[]}::uuid[])
    `,
  );
  return filas.map((f) => ({
    rectificativaId: f.rectificativa_id,
    motivo: f.motivo,
    cobroId: f.cobro_id,
    lineaId: f.linea_id,
    posicion: f.posicion,
    cantidad: f.cantidad,
    importe: f.importe,
  }));
}
