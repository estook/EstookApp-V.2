import {
  esLoQueFaltaParaVender,
  loQueFaltaDeQuienVende,
  type LoDeQuienVende,
  type LoQueFaltaParaVender,
} from '@estook/dominio';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { enNombreDelSistema } from './pago.ts';
import type { QuienVende } from './quien-vende.ts';

/**
 * **Las puertas de la ley** (0273 y 0275), como las mira el servidor: si este local puede hacer tickets, y si
 * se sabe quién vende. Lo preguntan la caja al abrirse, la tienda online y Ajustes, y a todos se les contesta
 * lo mismo.
 */

const deCadaPeticion = new WeakMap<object, Promise<boolean>>();

/** Si la base tiene ya la 0218: la API puede desplegarse antes que la migración (lección 225). */
export function hayPuertasEnLaBase(contexto: Contexto): Promise<boolean> {
  const ya = deCadaPeticion.get(contexto.sql);
  if (ya !== undefined) return ya;
  const mira = contexto.sql<{ hay: boolean }[]>`
    select to_regprocedure('facturacion.lo_que_falta_para_vender(uuid, timestamptz)') is not null as hay
  `.then((filas) => filas[0]?.hay === true);
  deCadaPeticion.set(contexto.sql, mira);
  return mira;
}

/**
 * **Qué le falta a este local para hacer un ticket.** Nulo, nada. Lo dice la base, que es quien los numera:
 * así la puerta y el ticket no pueden pedir cosas distintas.
 */
export async function loQueFaltaParaVender(
  contexto: Contexto,
  localId: string,
): Promise<LoQueFaltaParaVender | null> {
  if (!(await hayPuertasEnLaBase(contexto))) return null;
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ falta: string | null }[]>`
      select facturacion.lo_que_falta_para_vender(
        ${localId}::uuid, ${contexto.ahora.toISOString()}::timestamptz
      ) as falta
    `,
  );
  return esLoQueFaltaParaVender(fila?.falta) ? fila.falta : null;
}

/**
 * **Con la caja abierta no se deja al local sin poder hacer tickets** (0281): se cobraría una mesa sin el suyo.
 * Hace el cambio y, si era él quien lo impedía, lo niega. La base de antes no lo sabe mirar: se queda como estaba.
 */
export async function sinPararLaCaja<T>(
  contexto: Contexto,
  localId: string,
  cambiar: () => Promise<T>,
): Promise<T> {
  const faltaba = await loQueFaltaParaVender(contexto, localId);
  const hecho = await cambiar();
  if (faltaba === null && (await loQueFaltaParaVender(contexto, localId)) !== null) {
    const [caja] = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ abierta: boolean }[]>`
        select exists (
          select 1 from estook.turno_de_caja where local_id = ${localId}::uuid and cerrada_en is null
        ) as abierta
      `,
    );
    if (caja?.abierta === true) throw new FalloDeAplicacion('hay_una_caja_abierta');
  }
  return hecho;
}

/** Qué falta de quien vende para tener una tienda online. Sin la 0218, nada: no hay dónde poner el correo. */
export async function loQueFaltaParaVenderOnline(
  contexto: Contexto,
  vende: QuienVende,
): Promise<readonly LoDeQuienVende[]> {
  return (await hayPuertasEnLaBase(contexto)) ? loQueFaltaDeQuienVende(vende) : [];
}
