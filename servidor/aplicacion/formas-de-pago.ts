import {
  NOMBRE_DE_LA_FORMA_DE_PAGO,
  NOMBRE_DEL_MOTIVO_DEL_CAMBIO,
  aQueSePuedeCambiar,
  porQueNoSeCambiaLaForma,
  type FormaDePago,
  type MotivoDelCambioDePago,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { esDeLaWeb } from './hay-pago-online.ts';
import { lasFormasDelLocal, losAjustesDeLaCaja } from './caja.ts';

/**
 * **La forma de pago de un ticket** (M20C · 1, decisión 0156): lo que necesitan Tickets y un ticket
 * abierto. Se lee con los permisos de quien pregunta: quien no ve la caja no ve sus cobros, y no le
 * sale nada de esto.
 */

/** Un cambio de forma de pago, para la historia del ticket. */
export interface UnCambioDeForma {
  readonly en: string;
  readonly que: string;
  readonly detalle: string | null;
}

/** Los cambios de forma de pago del cobro de un ticket, en orden. */
export async function losCambiosDeLaForma(
  contexto: Contexto,
  documentoId: string,
): Promise<UnCambioDeForma[]> {
  const filas = await contexto.sql<
    {
      en: Date | string;
      de_forma: FormaDePago;
      a_forma: FormaDePago;
      motivo: MotivoDelCambioDePago;
      nota: string | null;
      quien: string | null;
      aprobo: string | null;
    }[]
  >`
    select x.en, x.de_forma, x.a_forma, x.motivo, x.nota, p.nombre as quien, a.nombre as aprobo
      from estook.cambio_de_forma_de_pago x
      join estook.cobro c on c.id = x.cobro_id
      left join estook.persona p on p.id = x.hecho_por
      left join estook.persona a on a.id = x.aprobado_por
     where c.documento_id = any (array(
            select ${documentoId}::uuid
            union all
            select k.ticket_id from facturacion.canje k where k.factura_id = ${documentoId}::uuid))
     order by x.en, x.id
  `;
  return filas.map((f) => {
    const motivo =
      f.motivo === 'otro' ? (f.nota ?? 'Otro') : NOMBRE_DEL_MOTIVO_DEL_CAMBIO[f.motivo];
    const quien = [f.quien, f.aprobo === null ? null : `lo aprobó ${f.aprobo}`]
      .filter((x) => x !== null)
      .join(', ');
    return {
      en: f.en instanceof Date ? f.en.toISOString() : f.en,
      que: `Forma de pago: de ${NOMBRE_DE_LA_FORMA_DE_PAGO[f.de_forma]} a ${NOMBRE_DE_LA_FORMA_DE_PAGO[f.a_forma]}`,
      detalle: quien === '' ? motivo : `${motivo} · ${quien}`,
    };
  });
}

/** Lo que sale para cambiar la forma de pago de un ticket: nulo si no se puede. */
export interface LaFormaQueSeCambia {
  readonly forma: FormaDePago;
  readonly importe: number;
  readonly aQue: readonly FormaDePago[];
}

/**
 * **Si se puede cambiar la forma de pago de este ticket** (0156), y a qué. Solo en Estook TPV (es de la
 * caja), con su cobro de la caja, un solo pago, la caja abierta y nada devuelto. Lo que no se puede no
 * sale; la API lo mira igual al cambiarlo.
 */
export async function laFormaQueSeCambia(
  contexto: Contexto,
  documentoId: string,
  localId: string,
): Promise<LaFormaQueSeCambia | null> {
  if (contexto.sesion?.aparato == null) return null;
  const cobros = await contexto.sql<
    { id: string; cerrada: boolean; en_pie: boolean; con_devolucion: boolean }[]
  >`
    select c.id::text as id, t.cerrada_en is not null as cerrada,
           facturacion.sigue_en_pie(c.documento_id) as en_pie,
           exists (
             select 1 from facturacion.rectificacion r
              where r.clase = 'devolucion'
                and facturacion.sigue_en_pie(r.rectificativa_id)
                and (r.documento_id = c.documento_id or r.documento_id = ${documentoId}::uuid)
           ) as con_devolucion
      from estook.cobro c
      join estook.turno_de_caja t on t.id = c.turno_id
     where c.local_id = ${localId}::uuid
       and c.documento_id = any (array(
              select ${documentoId}::uuid
              union all
              select k.ticket_id from facturacion.canje k where k.factura_id = ${documentoId}::uuid))
  `;
  const cobro = cobros[0];
  if (cobro === undefined || cobros.length > 1) return null;
  const pagos = await contexto.sql<{ forma: FormaDePago; importe: number }[]>`
    select forma, importe from estook.pago_vigente where cobro_id = ${cobro.id}::uuid
  `;
  const pago = pagos[0];
  if (
    pago === undefined ||
    (await esDeLaWeb(contexto, cobro.id)) ||
    porQueNoSeCambiaLaForma({
      cajaCerrada: cobro.cerrada,
      pagos: pagos.length,
      conDevolucion: cobro.con_devolucion,
      anulado: !cobro.en_pie,
    }) !== null
  ) {
    return null;
  }
  const aQue = aQueSePuedeCambiar(
    lasFormasDelLocal(await losAjustesDeLaCaja(contexto, localId)),
    pago.forma,
  );
  return aQue.length === 0 ? null : { forma: pago.forma, importe: pago.importe, aQue };
}
