import { z } from 'zod';
import { TOPE_DE_LO_DE_LLEVAR } from '@estook/dominio';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { hayNumeroDeLlevar } from './el-numero-de-llevar.ts';

/**
 * **La entrega de un pedido para llevar** (0181, 0253): si lo recoge o va a domicilio, su teléfono y su
 * dirección, y cómo pagará. La misma al apuntarlo (`abrir_mesa`) y al cambiar sus datos
 * (`cambiar_la_entrega`), con las mismas reglas.
 */
export const entradaDeLaEntrega = z
  .object({
    como: z.enum(['recoge', 'domicilio']),
    telefono: z.string().trim().min(6).max(20).optional(),
    direccion: z.string().trim().min(3).max(120).optional(),
    piso: z.string().trim().min(1).max(40).optional(),
    nota: z.string().trim().min(1).max(120).optional(),
    forma_prevista: z.enum(['efectivo', 'tarjeta', 'bizum']).optional(),
    paga_con: z.number().int().min(1).max(100000).optional(),
    /** Lo programado a domicilio: a qué hora se le ha dicho que llega. `para_las` es la de salir. */
    llega_a_las: z.string().datetime().optional(),
    /**
     * A domicilio, el envío que se le ha dicho al cliente (0257). Solo vale en lo que se apuntó sin internet
     * y sube después: con internet, lo pone el local (`sumarElEnvio`).
     */
    envio_centimos: z.number().int().min(0).max(TOPE_DE_LO_DE_LLEVAR).optional(),
  })
  .strict();
export type LaEntregaDelPedido = z.infer<typeof entradaDeLaEntrega>;

/** Lo que tiene que cuadrar en una entrega; si no, el fallo que lo explica. */
export function mirarLaEntrega(entrega: LaEntregaDelPedido, nombre: string | undefined): void {
  if (nombre === undefined) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Pon su nombre, para saber de quién es al salir.',
    });
  }
  if (
    entrega.como === 'domicilio' &&
    (entrega.telefono === undefined || entrega.direccion === undefined)
  ) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'A domicilio hace falta su teléfono y su dirección, para el repartidor.',
    });
  }
  if (entrega.paga_con !== undefined && entrega.forma_prevista !== 'efectivo') {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: '«Con cuánto paga» es para el efectivo: así el repartidor lleva el cambio.',
    });
  }
}

/**
 * La hora de un pedido programado: de ahora a 24 horas vista. **A domicilio, con cinco minutos de margen**:
 * sale antes de la hora del cliente (0253), y mientras se le toma nota el reloj sigue.
 */
export function mirarLaHoraProgramada(
  contexto: Contexto,
  paraLas: Date,
  como: LaEntregaDelPedido['como'] | undefined,
): void {
  const minutos = (paraLas.getTime() - contexto.ahora.getTime()) / 60_000;
  if (minutos < (como === 'domicilio' ? -5 : 0) || minutos > 24 * 60) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'La hora de recogida es de ahora a 24 horas vista.',
    });
  }
}

/**
 * Guarda la entrega, o la cambia si ya la tenía. La base crea o encuentra al cliente por su teléfono
 * (0160), solo en este local. Lo que ya estaba «listo» sigue listo.
 */
export async function guardarLaEntrega(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
  entrega: LaEntregaDelPedido,
): Promise<void> {
  const aCasa = entrega.como === 'domicilio';
  await contexto.sql`
    insert into estook.entrega_de_la_cuenta
      (cuenta_id, local_id, como, telefono, direccion, piso, nota, forma_prevista, paga_con, creada_en)
    values (
      ${cuentaId}::uuid, ${localId}::uuid, ${entrega.como}, ${entrega.telefono ?? null},
      ${aCasa ? (entrega.direccion ?? null) : null}, ${aCasa ? (entrega.piso ?? null) : null},
      ${aCasa ? (entrega.nota ?? null) : null}, ${entrega.forma_prevista ?? null},
      ${entrega.paga_con ?? null}, ${contexto.ahora.toISOString()}::timestamptz
    )
    on conflict (cuenta_id) do update
       set como = excluded.como, telefono = excluded.telefono, direccion = excluded.direccion,
           piso = excluded.piso, nota = excluded.nota, forma_prevista = excluded.forma_prevista,
           paga_con = excluded.paga_con
  `;
}

/** A qué hora llega lo programado a domicilio. Lo que se recoge no llega a ninguna casa: se queda sin ella. */
export async function ponerLaHoraDeLlegar(
  contexto: Contexto,
  cuentaId: string,
  entrega: LaEntregaDelPedido,
): Promise<void> {
  // Con la API antes que la 0211 no hay dónde guardarla: se queda la de salir (lección 225).
  if (!(await hayNumeroDeLlevar(contexto))) return;
  const llega = entrega.como === 'domicilio' ? (entrega.llega_a_las ?? null) : null;
  await contexto.sql`
    update estook.entrega_de_la_cuenta set llega_a_las = ${llega}::timestamptz
     where cuenta_id = ${cuentaId}::uuid
  `;
}
