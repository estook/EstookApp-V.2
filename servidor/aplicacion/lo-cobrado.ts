import type { Contexto } from './contrato.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **Lo cobrado de una cuenta, en una sola cuenta** (la mesa que paga y se queda, 0167). Lo usan el
 * cobro, la mesa del TPV, el plano, liberar y quitar un plato, para que todos digan lo mismo:
 *
 *   · **las unidades cubiertas** de cada plato: de «4 Cañas» se cobran 1 y luego 3. Lo de antes de la
 *     0154 no dice unidades: la línea entera.
 *   · **la ronda**: una cuenta pagada que sigue abierta empieza otra. Lo nuevo se cobra sin mezclarse
 *     con las partes o los importes de antes.
 *   · **lo que queda**, de lo que se puede cobrar: en una mesa, lo mandado (lo que no ha salido del
 *     aparato no está en la cuenta todavía). En la barra y para llevar, todo, como siempre.
 *
 * Se lee en nombre del sistema: quien quita un plato quizá no ve la caja, y tiene que saber si ese
 * plato está pagado. No devuelve nada de la caja: solo cuánto y qué.
 */

/** Lo mínimo de una línea para saber si se cobra y cuánto vale. */
export interface LineaQueSeCobra {
  readonly id: string;
  readonly parte_de: string | null;
  readonly cantidad: number;
  readonly precio_centimos: number;
  readonly mandada_en: string | null;
  readonly quitada_en: string | null;
}

/** Un cobro de la ronda de ahora: cómo se hizo, para seguir igual. */
export interface CobroDeLaRonda {
  readonly importe: number;
  readonly parte: number | null;
  readonly dePartes: number | null;
  /** Cubrió platos (por platos o la cuenta entera). Sin ellos: a partes o un importe. */
  readonly conPlatos: boolean;
}

export interface LoCobrado {
  /** Todo lo cobrado de la cuenta, en todas sus rondas. */
  readonly cobrado: number;
  readonly ronda: number;
  readonly enLaRonda: readonly CobroDeLaRonda[];
  /** Las unidades ya cubiertas de cada plato (también las saldadas al cerrar una ronda). */
  readonly cubiertas: ReadonlyMap<string, number>;
}

/** Cómo va la ronda de ahora: sin empezar, por platos, a partes o con importes. */
export type ComoVaLaRonda = 'sin_empezar' | 'platos' | 'partes' | 'importe';

export function comoVaLaRonda(lo: Pick<LoCobrado, 'enLaRonda'>): ComoVaLaRonda {
  if (lo.enLaRonda.some((c) => c.parte !== null)) return 'partes';
  if (lo.enLaRonda.some((c) => !c.conPlatos)) return 'importe';
  return lo.enLaRonda.length > 0 ? 'platos' : 'sin_empezar';
}

/** Lo cobrado en la ronda de ahora. */
export function loCobradoEnLaRonda(lo: Pick<LoCobrado, 'enLaRonda'>): number {
  return lo.enLaRonda.reduce((s, c) => s + c.importe, 0);
}

/**
 * Las líneas que se cobran: vivas y, en una mesa, mandadas. Lo ya cubierto cuenta siempre, aunque no
 * se hubiera mandado (lo cobrado antes de la 0154).
 */
export function lasQueSeCobran<L extends LineaQueSeCobra>(
  tipo: string,
  lineas: readonly L[],
  cubiertas: ReadonlyMap<string, number>,
): L[] {
  return lineas.filter(
    (l) =>
      l.quitada_en === null && (tipo !== 'mesa' || l.mandada_en !== null || cubiertas.has(l.id)),
  );
}

/** Lo que falta por cobrar de un plato, en unidades. */
export function loQueFaltaDe(
  linea: LineaQueSeCobra,
  cubiertas: ReadonlyMap<string, number>,
): number {
  return Math.max(0, linea.cantidad - (cubiertas.get(linea.id) ?? 0));
}

/** Lo que vale lo que se cobra de una cuenta, entero. */
export function loQueValen(lineas: readonly LineaQueSeCobra[]): number {
  return lineas.reduce((s, l) => s + l.precio_centimos * l.cantidad, 0);
}

/** Lo cobrado de varias cuentas a la vez (el plano). */
export async function loCobradoDe(
  contexto: Contexto,
  cuentas: readonly string[],
): Promise<Map<string, LoCobrado>> {
  const porCuenta = new Map<string, LoCobrado>();
  if (cuentas.length === 0) return porCuenta;
  const ids = cuentas as string[];
  const [rondas, cobros, cubiertas] = await enNombreDelSistema(contexto, () =>
    Promise.all([
      contexto.sql<{ id: string; ronda: number }[]>`
        select id::text as id, ronda from estook.cuenta where id = any (${ids}::uuid[])
      `,
      contexto.sql<
        {
          cuenta_id: string;
          importe: number;
          parte: number | null;
          de_partes: number | null;
          ronda: number;
          con_platos: boolean;
        }[]
      >`
        select c.cuenta_id::text as cuenta_id, c.importe, c.parte, c.de_partes, c.ronda,
               exists (select 1 from estook.cobro_de_linea cl
                        where cl.cobro_id = c.id and not cl.al_saldar) as con_platos
          from estook.cobro c
         where c.cuenta_id = any (${ids}::uuid[])
      `,
      contexto.sql<{ cuenta_id: string; linea_id: string; unidades: number }[]>`
        select c.cuenta_id::text as cuenta_id, cl.linea_id::text as linea_id,
               sum(coalesce(cl.cantidad, l.cantidad))::integer as unidades
          from estook.cobro_de_linea cl
          join estook.cobro c on c.id = cl.cobro_id
          join estook.linea_de_cuenta l on l.id = cl.linea_id
         where c.cuenta_id = any (${ids}::uuid[])
         group by c.cuenta_id, cl.linea_id
      `,
    ]),
  );
  for (const { id, ronda } of rondas) {
    const suyos = cobros.filter((c) => c.cuenta_id === id);
    porCuenta.set(id, {
      cobrado: suyos.reduce((s, c) => s + c.importe, 0),
      ronda,
      enLaRonda: suyos
        .filter((c) => c.ronda === ronda)
        .map((c) => ({
          importe: c.importe,
          parte: c.parte,
          dePartes: c.de_partes,
          conPlatos: c.con_platos,
        })),
      cubiertas: new Map(
        cubiertas.filter((c) => c.cuenta_id === id).map((c) => [c.linea_id, c.unidades]),
      ),
    });
  }
  return porCuenta;
}

/** Lo cobrado de una cuenta. */
export async function loCobradoDeUna(contexto: Contexto, cuentaId: string): Promise<LoCobrado> {
  return (
    (await loCobradoDe(contexto, [cuentaId])).get(cuentaId) ?? {
      cobrado: 0,
      ronda: 1,
      enLaRonda: [],
      cubiertas: new Map(),
    }
  );
}

/** Lo que queda por cobrar de una cuenta: lo que se cobra menos lo cobrado. */
export function loQueQuedaDe(
  tipo: string,
  lineas: readonly LineaQueSeCobra[],
  lo: LoCobrado,
): number {
  return loQueValen(lasQueSeCobran(tipo, lineas, lo.cubiertas)) - lo.cobrado;
}
