import { FORMAS_DE_PAGO, type FormaDePago } from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { NADA_DEVUELTO, sumarPorForma, type PorFormaDePago } from './lo-devuelto-por-forma.ts';
import { enNombreDelSistema } from './pago.ts';

/** Un cobro cuyo ticket se ha anulado, con lo que se pagó de cada forma. */
export interface CobroAnulado {
  readonly cobroId: string;
  /** La jornada en que se cobró, la misma con la que cuenta la caja. */
  readonly fecha: string;
  /** Se anuló con su caja ya cerrada: su Z no cambia, y lo resta el día. */
  readonly trasCerrar: boolean;
  readonly pagos: PorFormaDePago;
}

/**
 * **Lo que se anula deja de contar en la caja** (0214; Richi, 24-dic: «tienes que restar el efectivo»).
 * Antes un ticket de 11,00 € anulado seguía sumando: la caja pedía esos 11,00 al contar y «faltaban».
 * Da igual por qué se anula: si el cliente pagó, su dinero sale; si fue un error, nunca entró. Por eso no
 * se pregunta nada. **Una anulación que Hacienda no admite no quita nada**: el ticket sigue valiendo.
 *
 * El cobro guarda el ticket que se hizo al cobrar: si Hacienda lo rechazó y otro lo corrigió, el anulado
 * es ese otro, y se busca hacia atrás. Lo lee el sistema, acotado al local.
 */
export async function losCobrosAnulados(
  contexto: Contexto,
  donde:
    | { readonly turnoId: string }
    | { readonly cobroId: string }
    | { readonly localId: string; readonly desde: string; readonly hasta: string },
): Promise<readonly CobroAnulado[]> {
  const turno = 'turnoId' in donde ? donde.turnoId : null;
  const cobro = 'cobroId' in donde ? donde.cobroId : null;
  const local = 'localId' in donde ? donde.localId : null;
  const desde = 'desde' in donde ? donde.desde : null;
  const hasta = 'hasta' in donde ? donde.hasta : null;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        id: string;
        fecha: string;
        tras_cerrar: boolean;
        pagos: Partial<Record<FormaDePago, number>> | null;
      }[]
    >`
      with recursive el_local as (
        select coalesce(${local}::uuid,
                        (select t.local_id from estook.turno_de_caja t where t.id = ${turno}::uuid),
                        (select c.local_id from estook.cobro c where c.id = ${cobro}::uuid)) as id
      ),
      de (id, en) as (
        select a.documento_id, a.en
          from facturacion.anulacion a
          join facturacion.documento d on d.id = a.documento_id
         where d.local_id = (select id from el_local) and d.tipo = 'F2'
           and coalesce((select p.queda from facturacion.paso_de_anulacion p
                          where p.anulacion_id = a.id order by p.en desc, p.id desc limit 1),
                        'sigue') <> 'no_salio'
        union
        select h.original_id, de.en
          from facturacion.rehecho h join de on h.nuevo_id = de.id
      ),
      suyos as (
        select c.id, min(de.en) as en, t.cerrada_en,
               greatest(t.fecha_operativa,
                        ((c.cobrado_en at time zone l.zona_horaria) - l.hora_de_corte::interval)::date
               ) as fecha
          from de
          join estook.cobro c on c.documento_id = de.id and c.local_id = (select id from el_local)
          join estook.turno_de_caja t on t.id = c.turno_id
          join estook.local l on l.id = c.local_id
         where (${turno}::uuid is null or c.turno_id = ${turno}::uuid)
           and (${cobro}::uuid is null or c.id = ${cobro}::uuid)
         group by c.id, t.cerrada_en, t.fecha_operativa, c.cobrado_en, l.zona_horaria, l.hora_de_corte
      )
      select s.id::text as id, s.fecha::text as fecha,
             (s.cerrada_en is not null and s.en > s.cerrada_en) as tras_cerrar,
             (select jsonb_object_agg(x.forma, x.importe)
                from (select p.forma, sum(p.importe)::integer as importe
                        from estook.pago_vigente p where p.cobro_id = s.id group by p.forma) x) as pagos
        from suyos s
       where ${desde}::date is null or s.fecha between ${desde}::date and ${hasta}::date
    `,
  );
  return filas.map((f) => ({
    cobroId: f.id,
    fecha: f.fecha,
    trasCerrar: f.tras_cerrar,
    pagos: Object.fromEntries(
      FORMAS_DE_PAGO.map((forma) => [forma, f.pagos?.[forma] ?? 0]),
    ) as unknown as PorFormaDePago,
  }));
}

/** Los que no cuentan en el Z de su caja: los anulados mientras estaba abierta. */
export async function losQueNoCuentanEnLaCaja(
  contexto: Contexto,
  turnoId: string,
): Promise<readonly string[]> {
  return (await losCobrosAnulados(contexto, { turnoId }))
    .filter((c) => !c.trasCerrar)
    .map((c) => c.cobroId);
}

/**
 * **Lo anulado con su caja ya cerrada, por día**: el Z de esa caja se queda como se contó, y lo resta el
 * total del día, igual que lo devuelto después de cerrar (0212).
 */
export async function loAnuladoTrasCerrar(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
): Promise<ReadonlyMap<string, { readonly pagos: PorFormaDePago; readonly tickets: number }>> {
  const dias = new Map<string, { pagos: PorFormaDePago; tickets: number }>();
  for (const c of await losCobrosAnulados(contexto, { localId, desde, hasta })) {
    if (!c.trasCerrar) continue;
    const habia = dias.get(c.fecha) ?? { pagos: NADA_DEVUELTO, tickets: 0 };
    dias.set(c.fecha, {
      pagos: sumarPorForma([habia.pagos, c.pagos]),
      tickets: habia.tickets + 1,
    });
  }
  return dias;
}
