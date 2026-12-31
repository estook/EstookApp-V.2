import { NOMBRE_DEL_ENVIO, esElEnvio, esUnSuplementoDelPedido } from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { hayCartaOnlineEnLaBase } from './la-carta-online.ts';
import { loCobradoDeUna, loQueQuedaDe } from './lo-cobrado.ts';
import { enNombreDelSistema } from './pago.ts';
import { losPlatos, type FilaDeLinea } from './sala.ts';

/**
 * **El envío y el pedido mínimo, los de la carta online** (el reparto del local, entrega 4; 0253 y 0257).
 * No hay otros: se leen y se cambian donde ya estaban (`carta_online`, la 0170), también desde Ajustes ›
 * Reparto.
 *
 * **El envío es una línea de la cuenta** que pone Estook al apuntar un pedido a domicilio y quita al pasar a
 * «Lo recoge». Así sale en el ticket, en la gestoría y en las ventas sin que nadie lo teclee, y con ello
 * se cobra, se parte la cuenta y se devuelve como lo demás. **No es un plato**: no va a la cocina, no baja
 * del almacén y no sale en lo que más se vende (`esUnSuplementoDelPedido` lo aparta en cada uno de esos sitios, igual que el
 * envase, 0265).
 *
 * **Su línea se llama como su cuenta** (el mismo número): el aparato la sabe sin preguntar, también sin
 * internet, y repetir la orden no suma dos envíos. **Nunca se «manda»**: no hay a quién.
 */

export interface ElEnvioDelLocal {
  /** Nulo: el local no lo ha puesto. Cero: el envío es gratis. */
  readonly envioCentimos: number | null;
  readonly pedidoMinimoCentimos: number | null;
}

const SIN_ENVIO: ElEnvioDelLocal = { envioCentimos: null, pedidoMinimoCentimos: null };

export async function elEnvioDelLocal(
  contexto: Contexto,
  localId: string,
): Promise<ElEnvioDelLocal> {
  if (!(await hayCartaOnlineEnLaBase(contexto))) return SIN_ENVIO;
  // Como el sistema: quien toma nota no lleva la carta, y tiene que saber lo que se cobra de envío.
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ envio: number | null; minimo: number | null }[]>`
      select envio_centimos as envio, pedido_minimo_centimos as minimo
        from estook.carta_online where local_id = ${localId}::uuid
    `,
  );
  return fila === undefined
    ? SIN_ENVIO
    : { envioCentimos: fila.envio, pedidoMinimoCentimos: fila.minimo };
}

/** Si esa línea de la cuenta es la del envío. */
export function esLaLineaDelEnvio(
  l: Pick<FilaDeLinea, 'plato_id' | 'menu_id' | 'nombre'>,
): boolean {
  return esElEnvio({ platoId: l.plato_id, menuId: l.menu_id, nombre: l.nombre });
}

/** Si esa línea es el envío o el envase (0265): lo que se cobra y no es un plato. */
export function esLaLineaDeUnSuplemento(
  l: Pick<FilaDeLinea, 'plato_id' | 'menu_id' | 'nombre'>,
): boolean {
  return esUnSuplementoDelPedido({ platoId: l.plato_id, menuId: l.menu_id, nombre: l.nombre });
}

/**
 * **Suma el envío a un pedido a domicilio.** Con internet, lo que cuesta hoy en el local; lo que se apuntó
 * sin internet, lo que se le dijo al cliente entonces (`dicho`). Sin envío, o gratis, no hay línea.
 */
export async function sumarElEnvio(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
  dicho?: number,
): Promise<void> {
  const centimos =
    (contexto.hechoHaceMs ?? null) === null
      ? (await elEnvioDelLocal(contexto, localId)).envioCentimos
      : (dicho ?? null);
  await ponerLaLineaDelEnvio(contexto, localId, cuentaId, centimos ?? 0);
}

/** El renglón del envío, con lo que se le dijo al cliente. Repetirlo no suma dos. */
export async function ponerLaLineaDelEnvio(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
  centimos: number,
): Promise<void> {
  if (centimos <= 0) return;
  await contexto.sql`
    insert into estook.linea_de_cuenta
      (id, cuenta_id, local_id, nombre, cantidad, precio_centimos, destino, pedida_en, pedida_por)
    values (${cuentaId}::uuid, ${cuentaId}::uuid, ${localId}::uuid, ${NOMBRE_DEL_ENVIO}, 1, ${centimos},
            'ninguno', ${contexto.ahora.toISOString()}::timestamptz, ${contexto.personaId}::uuid)
    on conflict (id) do nothing
  `;
}

/**
 * **Quita el envío**: al final lo recoge, o se sienta en una mesa. **Lo ya cobrado no se toca** (0167): está
 * en un ticket, y si hay que devolverlo se hace desde Tickets.
 */
export async function quitarElEnvio(contexto: Contexto, cuentaId: string): Promise<void> {
  const lineas = await losPlatos(contexto, [cuentaId]);
  const envio = lineas.find((l) => l.quitada_en === null && esLaLineaDelEnvio(l));
  if (envio === undefined) return;
  const lo = await loCobradoDeUna(contexto, cuentaId);
  const sinEl = lineas.filter((l) => l.id !== envio.id);
  if (lo.cubiertas.has(envio.id) || loQueQuedaDe('para_llevar', sinEl, lo) < 0) return;
  await contexto.sql`
    delete from estook.linea_de_cuenta where id = ${envio.id}::uuid and mandada_en is null
  `;
}
