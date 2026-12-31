import { HORAS_ANTES_DE_RENOVAR_LA_PAUSA, HORAS_DE_UNA_PAUSA_A_MANO } from '@estook/dominio';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import type { Contexto } from './contrato.ts';
import { hayPedidosOnlineEnLaBase } from './el-envase.ts';
import { enNombreDelSistema } from './pago.ts';
import { elTokenDeEstook } from './uber-eats.ts';

/**
 * **«Hasta que la abra yo»** (0265): el local para Uber Eats o Glovo sin decir hasta cuándo, y se queda parado
 * hasta que él lo abre.
 *
 * Los dos piden siempre una hora (`is_offline_until` y `until`), así que se les da un día entero, se apunta la
 * marca y **el reloj la renueva** cada hora a las que les quedan menos de seis: si la plataforma falla, hay
 * varias vueltas para volver a probar. Lo que se enseña sigue siendo la hora que tiene la plataforma: si no se
 * hubiera podido renovar, la tienda sale abierta, que es la verdad.
 */

type Plataforma = 'uber_eats' | 'glovo';

/** Apunta la marca, y dice si está puesta. Sin la 0215 no se puede: la pausa se queda con su hora. */
export async function apuntarLaPausaSinFin(
  contexto: Contexto,
  plataforma: Plataforma,
  localId: string,
  sinFin: boolean,
): Promise<boolean> {
  if (!(await hayPedidosOnlineEnLaBase(contexto))) return false;
  const { sql } = contexto;
  await enNombreDelSistema(contexto, () =>
    plataforma === 'uber_eats'
      ? sql`update estook.tienda_de_uber set pausada_sin_fin = ${sinFin} where local_id = ${localId}::uuid`
      : sql`update estook.tienda_de_glovo set pausada_sin_fin = ${sinFin} where local_id = ${localId}::uuid`,
  );
  return sinFin;
}

interface PorRenovar {
  readonly plataforma: Plataforma;
  readonly local_id: string;
  readonly tienda: string;
  readonly vence: string;
}

/** Las que se renuevan en cada vuelta del reloj, y cuántas a la vez. */
const EN_CADA_VUELTA = 100;
const A_LA_VEZ = 10;

export async function renovarLasPausas(contexto: Contexto): Promise<number> {
  const uber = contexto.uber ?? null;
  const glovo = contexto.glovo ?? null;
  if ((uber === null && glovo === null) || !(await hayPedidosOnlineEnLaBase(contexto))) return 0;
  const { sql } = contexto;
  const antesDe = new Date(contexto.ahora.getTime() + HORAS_ANTES_DE_RENOVAR_LA_PAUSA * 3_600_000);
  const hasta = new Date(contexto.ahora.getTime() + HORAS_DE_UNA_PAUSA_A_MANO * 3_600_000);

  const laMarca = async (p: PorRenovar): Promise<boolean> => {
    const [fila] = await enNombreDelSistema(contexto, () =>
      p.plataforma === 'uber_eats'
        ? sql<{ sigue: boolean }[]>`
            select pausada_sin_fin as sigue from estook.tienda_de_uber where local_id = ${p.local_id}::uuid`
        : sql<{ sigue: boolean }[]>`
            select pausada_sin_fin as sigue from estook.tienda_de_glovo where local_id = ${p.local_id}::uuid`,
    );
    return fila?.sigue === true;
  };

  const porRenovar = await enNombreDelSistema(
    contexto,
    () => sql<PorRenovar[]>`
      select 'uber_eats' as plataforma, local_id::text as local_id, tienda_id as tienda, pausada_hasta::text as vence
        from estook.tienda_de_uber
       where pausada_sin_fin and pausada_hasta < ${antesDe.toISOString()}::timestamptz
         and entorno = ${uber?.entorno ?? ''}
      union all
      select 'glovo', local_id::text, codigo, cerrada_hasta::text
        from estook.tienda_de_glovo
       where pausada_sin_fin and cerrada_hasta < ${antesDe.toISOString()}::timestamptz
         and ${glovo !== null}
       order by vence
       limit ${EN_CADA_VUELTA}
    `,
  );

  let renovadas = 0;
  const renovar = async (p: PorRenovar): Promise<void> => {
    try {
      if (p.plataforma === 'uber_eats' && uber !== null) {
        await uber.pausar(await elTokenDeEstook(contexto, uber), p.tienda, hasta);
      } else if (p.plataforma === 'glovo' && glovo !== null) await glovo.cerrar(p.tienda, hasta);
      else return;
      await enNombreDelSistema(contexto, () =>
        p.plataforma === 'uber_eats'
          ? sql`update estook.tienda_de_uber set pausada_hasta = ${hasta.toISOString()}::timestamptz
                 where local_id = ${p.local_id}::uuid and pausada_sin_fin`
          : sql`update estook.tienda_de_glovo set cerrada_hasta = ${hasta.toISOString()}::timestamptz
                 where local_id = ${p.local_id}::uuid and pausada_sin_fin`,
      );
      renovadas += 1;
      // Si la han abierto mientras se renovaba, manda quien la ha abierto.
      if (await laMarca(p)) return;
      if (p.plataforma === 'uber_eats' && uber !== null) {
        await uber.abrir(await elTokenDeEstook(contexto, uber), p.tienda);
      } else if (glovo !== null) await glovo.abrir(p.tienda);
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: `no se ha podido renovar una pausa sin hora en ${p.plataforma === 'glovo' ? 'Glovo' : 'Uber'}`,
        correlacionId: contexto.correlacionId,
      });
    }
  };
  for (let i = 0; i < porRenovar.length; i += A_LA_VEZ) {
    await Promise.all(porRenovar.slice(i, i + A_LA_VEZ).map(renovar));
  }
  return renovadas;
}
