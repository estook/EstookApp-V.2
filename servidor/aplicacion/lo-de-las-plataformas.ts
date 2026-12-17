import { CANALES_DE_VENTA } from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **Lo vendido por las plataformas** (M29 · 2 · 3, decisión 0193; migración 0169).
 *
 * Un pedido de Uber Eats o de Glovo no se cobra en Estook: lo cobra la plataforma. Por eso no está en
 * el cierre de caja, y el arqueo no cambia. Pero es una venta, y cuenta entera: cada pedido guarda al
 * aceptarlo **su comisión y su envase, los de Ajustes ese día**, y de aquí sale lo de cada jornada.
 *
 * **Sin la 0169 nada se rompe** (lección 225): la API puede desplegarse antes que la migración, y
 * entonces todo sigue como antes (sin las plataformas en las cuentas).
 */

export type Plataforma = 'uber_eats' | 'glovo';

export interface LoDeUnaPlataforma {
  readonly plataforma: Plataforma;
  readonly pedidos: number;
  /** Con IVA: lo que pagó el cliente por lo que vende el local. */
  readonly vendido: number;
  /** Sin IVA, si se sabe de todos sus pedidos (Uber lo da; Glovo no). */
  readonly sinIva: number | null;
  /** **Un gasto, no una venta** (Richi, 17-dic): lo que se lleva la plataforma. */
  readonly comision: number;
  readonly envase: number;
}

/** Si la base ya tiene la 0169. */
export async function hayLoDeLasPlataformas(contexto: Contexto): Promise<boolean> {
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select to_regprocedure('estook.lo_de_las_plataformas(uuid, date, date)') is not null as si
  `;
  return fila?.si === true;
}

/**
 * Lo de cada jornada entre dos fechas (las dos incluidas), por plataforma y en su orden. A quien no ve
 * las ventas del local, nada (lo niega la base). Sin la 0169, nada.
 */
export async function loDeLasPlataformas(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
): Promise<ReadonlyMap<string, readonly LoDeUnaPlataforma[]>> {
  const porJornada = new Map<string, LoDeUnaPlataforma[]>();
  if (!(await hayLoDeLasPlataformas(contexto))) return porJornada;
  const filas = await contexto.sql<
    {
      jornada: string;
      plataforma: Plataforma;
      pedidos: number;
      vendido: number;
      sin_iva: number | null;
      comision: number;
      envase: number;
    }[]
  >`
    select to_char(jornada, 'YYYY-MM-DD') as jornada, plataforma, pedidos, vendido, sin_iva,
           comision, envase
      from estook.lo_de_las_plataformas(${localId}::uuid, ${desde}::date, ${hasta}::date)
  `;
  for (const f of filas) {
    porJornada.set(f.jornada, [
      ...(porJornada.get(f.jornada) ?? []),
      {
        plataforma: f.plataforma,
        pedidos: f.pedidos,
        vendido: f.vendido,
        sinIva: f.sin_iva,
        comision: f.comision,
        envase: f.envase,
      },
    ]);
  }
  return porJornada;
}

/** Lo vendido por todas, con IVA. */
export function loVendidoPorTodas(plataformas: readonly LoDeUnaPlataforma[]): number {
  return plataformas.reduce((s, p) => s + p.vendido, 0);
}

/**
 * **Congela lo que se lleva la plataforma** en el pedido recién aceptado: la comisión y el envase de
 * Integraciones de este momento. Sin fila en Ajustes, la habitual, que es la que enseña Integraciones
 * con la plataforma conectada (0185, 5.5); con la fila y sin comisión, sin comisión. Como el sistema:
 * quien acepta un pedido no lleva la carta, y la comisión es de la carta. Sin la 0169, nada.
 */
export async function congelarLoQueSeLleva(
  contexto: Contexto,
  localId: string,
  plataforma: Plataforma,
  pedidoId: string,
): Promise<void> {
  if (!(await hayLoDeLasPlataformas(contexto))) return;
  const habitual = CANALES_DE_VENTA.find((c) => c.canal === plataforma)?.comisionHabitual ?? null;
  await enNombreDelSistema(contexto, async () => {
    const [ajustes] = await contexto.sql<
      { comision_porcentaje: string | null; envase_centimos: number | null }[]
    >`
      select comision_porcentaje::text as comision_porcentaje, envase_centimos
        from estook.canal_de_venta_del_local
       where local_id = ${localId}::uuid and canal = ${plataforma}::estook.canal_de_venta
    `;
    const porcentaje =
      ajustes === undefined
        ? habitual
        : ajustes.comision_porcentaje === null
          ? null
          : Number(ajustes.comision_porcentaje);
    const envase = ajustes?.envase_centimos ?? 0;
    if (plataforma === 'uber_eats') {
      await contexto.sql`
        update estook.pedido_de_uber
           set comision_porcentaje = ${porcentaje}::numeric,
               comision_centimos = round(coalesce(total_centimos, 0)
                                         * coalesce(${porcentaje}::numeric, 0) / 100)::integer,
               envase_centimos = ${envase}
         where id = ${pedidoId} and local_id = ${localId}::uuid
      `;
    } else {
      await contexto.sql`
        update estook.pedido_de_glovo
           set comision_porcentaje = ${porcentaje}::numeric,
               comision_centimos = round(total_centimos * coalesce(${porcentaje}::numeric, 0) / 100)::integer,
               envase_centimos = ${envase}
         where id = ${pedidoId} and local_id = ${localId}::uuid
      `;
    }
  });
}
