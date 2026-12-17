import { CANALES_DE_VENTA, sinElIva } from '@estook/dominio';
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
  /** Los que canceló la plataforma ese día: no cuentan en nada de lo de arriba, solo se dicen. */
  readonly cancelados: number;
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
      cancelados: number;
    }[]
  >`
    select to_char(jornada, 'YYYY-MM-DD') as jornada, plataforma, pedidos, vendido, sin_iva,
           comision, envase, cancelados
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
        cancelados: f.cancelados,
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

/**
 * **Apunta el pedido cancelado** cuya cuenta se acaba de anular (0193): la cocina lo sigue viendo en
 * rojo hasta su «OK», y si algún plato bajó del almacén, la caja dirá qué se llegó a hacer. Si no bajó
 * nada (Glovo hasta Glovo · 2, o platos que no son de la carta), no hay nada que decir: queda guardada.
 * Como el sistema; sin la 0169, nada.
 */
export async function apuntarLaCancelacion(
  contexto: Contexto,
  localId: string,
  plataforma: Plataforma,
  cuentaId: string,
  codigo: string,
): Promise<void> {
  if (!(await hayLoDeLasPlataformas(contexto))) return;
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      with pregunta as (
        select exists (
                 select 1 from estook.linea_bajada b
                  where b.cuenta_id = ${cuentaId}::uuid and b.estado = 'bajada'
               )
            or exists (
                 select 1 from estook.lo_vendido_por_bajar c,
                        jsonb_array_elements(c.partes) p
                  where c.que = 'reparto' and c.cuenta_id = ${cuentaId}::uuid
                    and jsonb_typeof(p -> 'plato') = 'string'
               ) as si
      )
      insert into estook.cancelacion_de_reparto
        (cuenta_id, local_id, plataforma, codigo, cancelada_en, pregunta, hechas, guardada_en, sola)
      select ${cuentaId}::uuid, ${localId}::uuid, ${plataforma}, ${codigo.slice(0, 40)},
             ${contexto.ahora.toISOString()}::timestamptz, pregunta.si,
             case when pregunta.si then null else '[]'::jsonb end,
             case when pregunta.si then null else ${contexto.ahora.toISOString()}::timestamptz end,
             not pregunta.si
        from pregunta
      on conflict (cuenta_id) do nothing
    `,
  );
}

/**
 * **Cuáles de estas cuentas son pedidos de plataforma cancelados**: lo que bajó de ellos ya no es una
 * venta (0193), y «Por producto» no los cuenta. Solo se pregunta por las cuentas dadas, por su clave:
 * no se leen todos los cancelados del local desde siempre. Como el sistema, acotado al local: quien
 * llama ya ve las ventas. Sin la 0169, ninguno.
 */
export async function losRepartosCancelados(
  contexto: Contexto,
  localId: string,
  cuentas: readonly (string | null)[],
): Promise<ReadonlySet<string>> {
  const ids = [...new Set(cuentas.filter((c): c is string => c !== null))];
  if (ids.length === 0 || !(await hayLoDeLasPlataformas(contexto))) return new Set();
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ cuenta_id: string }[]>`
      select cuenta_id::text as cuenta_id from estook.cancelacion_de_reparto
       where local_id = ${localId}::uuid and cuenta_id = any(${ids}::uuid[])
    `,
  );
  return new Set(filas.map((f) => f.cuenta_id));
}

/**
 * Lo vendido por las plataformas sin IVA: el que da la plataforma (Uber) y, si no lo da (Glovo), el
 * total quitándole el IVA del día, como los cierres en Negocio.
 */
export function sinIvaDeLasPlataformas(
  plataformas: readonly LoDeUnaPlataforma[],
  tipoDelDia: number | null,
): number {
  return plataformas.reduce((s, p) => s + (p.sinIva ?? sinElIva(p.vendido, tipoDelDia)), 0);
}

/** Lo que se llevan, sumado: comisión y envases. Un gasto, no una venta. */
export function loQueSeLlevan(plataformas: readonly LoDeUnaPlataforma[]): number {
  return plataformas.reduce((s, p) => s + p.comision + p.envase, 0);
}

/** Lo de varias jornadas, junto por plataforma y en su orden (Uber Eats, Glovo). */
export function juntasPorPlataforma(
  jornadas: Iterable<readonly LoDeUnaPlataforma[]>,
): LoDeUnaPlataforma[] {
  const juntas = new Map<Plataforma, LoDeUnaPlataforma>();
  for (const dia of jornadas) {
    for (const p of dia) {
      const antes = juntas.get(p.plataforma);
      juntas.set(
        p.plataforma,
        antes === undefined
          ? p
          : {
              plataforma: p.plataforma,
              pedidos: antes.pedidos + p.pedidos,
              vendido: antes.vendido + p.vendido,
              sinIva: antes.sinIva === null || p.sinIva === null ? null : antes.sinIva + p.sinIva,
              comision: antes.comision + p.comision,
              envase: antes.envase + p.envase,
              cancelados: antes.cancelados + p.cancelados,
            },
      );
    }
  }
  return (['uber_eats', 'glovo'] as const).flatMap((q) => {
    const una = juntas.get(q);
    return una === undefined ? [] : [una];
  });
}

/**
 * **Las ventas de cada día, con las plataformas** (0193): lo de los cierres de caja más lo de Uber
 * Eats y Glovo, y el día que solo tuvo pedidos también. Para lo que mira cuánto trabajo hubo (la
 * previsión del horario, los días fuertes de Fogón): un pedido de Uber también se cocina.
 */
export async function lasVentasDeCadaDia(
  contexto: Contexto,
  localId: string,
  filas: readonly { fecha: string; centimos: number }[],
  desde: string,
  hastaAntesDe: string,
): Promise<{ fecha: string; centimos: number }[]> {
  const plataformas = await loDeLasPlataformas(contexto, localId, desde, hastaAntesDe);
  const porDia = new Map(filas.map((f) => [f.fecha, f.centimos]));
  for (const [fecha, suyas] of plataformas) {
    if (fecha >= hastaAntesDe) continue;
    porDia.set(fecha, (porDia.get(fecha) ?? 0) + loVendidoPorTodas(suyas));
  }
  return [...porDia.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([fecha, centimos]) => ({ fecha, centimos }));
}
