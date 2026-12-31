import {
  COMO_SE_COBRA_EL_ENVASE,
  NOMBRE_DEL_ENVASE,
  cuantosEnvases,
  esElEnvase,
  esUnSuplementoDelPedido,
  yaTraeSuEnvase,
  type ComoSeCobraElEnvase,
  type ElEnvaseDelLocal,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { laCategoriaDeLaLinea } from './el-iva-del-cobro.ts';
import { loCobradoDeUna } from './lo-cobrado.ts';
import { enNombreDelSistema } from './pago.ts';
import { loQueSonLosPlatos } from './que-es-cada-plato.ts';
import { losPlatos, type FilaDeCuenta, type FilaDeLinea } from './sala.ts';

/**
 * **El envase de lo de llevar** (0262, apartado 8; 0265), el que pone el local en Carta › Carta online ›
 * Pedidos online: nada, un precio por pedido o uno por plato de comida. La ley pide cobrar el plástico de un
 * solo uso y que se vea en el ticket (Ley 7/2022, art. 55.2), y es la misma obligación si se pide online o
 * por teléfono: **una línea más de la cuenta, como el envío** (0257), que ni se cocina ni baja del almacén.
 *
 * **La venta rápida no lo lleva**: el cliente está delante y se cobra antes de saber si se lo lleva.
 * **Lo apuntado sin internet, tampoco**: el cliente paga lo que se le dijo, y el aparato no lo sabía.
 */

const NO_SE_COBRA: ElEnvaseDelLocal = { como: 'no', centimos: 0 };

/** Si la 0215 ya está puesta (la API puede desplegarse antes, lección 225). */
export async function hayPedidosOnlineEnLaBase(contexto: Contexto): Promise<boolean> {
  const [fila] = await contexto.sql<{ hay: boolean }[]>`
    select to_regclass('estook.pedido_online') is not null as hay
  `;
  return fila?.hay === true;
}

export function comoSeCobraElEnvase(valor: string): ComoSeCobraElEnvase {
  return COMO_SE_COBRA_EL_ENVASE.find((c) => c === valor) ?? 'no';
}

export async function elEnvaseDelLocal(
  contexto: Contexto,
  localId: string,
): Promise<ElEnvaseDelLocal> {
  if (!(await hayPedidosOnlineEnLaBase(contexto))) return NO_SE_COBRA;
  // Como el sistema: quien toma nota no lleva la carta, y tiene que saber lo que se cobra.
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ envase: string; centimos: number }[]>`
      select envase, envase_centimos as centimos from estook.tienda_online
       where local_id = ${localId}::uuid
    `,
  );
  return fila === undefined
    ? NO_SE_COBRA
    : { como: comoSeCobraElEnvase(fila.envase), centimos: fila.centimos };
}

export function esLaLineaDelEnvase(
  l: Pick<FilaDeLinea, 'plato_id' | 'menu_id' | 'nombre'>,
): boolean {
  return esElEnvase({ platoId: l.plato_id, menuId: l.menu_id, nombre: l.nombre });
}

/** Una línea de envase en esa cuenta. Nunca se «manda»: no hay a quién. */
export async function ponerLaLineaDelEnvase(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
  cantidad: number,
  centimos: number,
): Promise<void> {
  if (cantidad <= 0 || centimos <= 0) return;
  await contexto.sql`
    insert into estook.linea_de_cuenta
      (id, cuenta_id, local_id, nombre, cantidad, precio_centimos, destino, pedida_en, pedida_por)
    values (${crypto.randomUUID()}::uuid, ${cuentaId}::uuid, ${localId}::uuid, ${NOMBRE_DEL_ENVASE},
            ${cantidad}, ${centimos}, 'ninguno', ${contexto.ahora.toISOString()}::timestamptz,
            ${contexto.personaId}::uuid)
  `;
}

/**
 * **El envase de un pedido apuntado en el TPV**, al día con lo que lleva. Con la cuenta ya bloqueada por quien
 * llama. Se pone con lo primero que se pide (`loPrimero`); después solo se ajusta el que ya está: si alguien
 * lo quitó, porque el cliente trae su táper, no vuelve. **Con algo cobrado no se toca nada** (0167).
 */
export async function ponerAlDiaElEnvase(
  contexto: Contexto,
  localId: string,
  cuenta: Pick<FilaDeCuenta, 'id' | 'tipo'>,
  loPrimero: boolean,
): Promise<void> {
  if (cuenta.tipo !== 'para_llevar' || (contexto.hechoHaceMs ?? null) !== null) return;
  if (!(await hayPedidosOnlineEnLaBase(contexto))) return;
  const lineas = (await losPlatos(contexto, [cuenta.id])).filter((l) => l.quitada_en === null);
  const puesto = lineas.find(esLaLineaDelEnvase);
  if (puesto === undefined && !loPrimero) return;
  const envase = await elEnvaseDelLocal(contexto, localId);
  if (puesto === undefined) {
    if (envase.como === 'no') return;
    // La venta rápida no tiene entrega: ahí no se pone.
    const [entrega] = await contexto.sql<{ si: boolean }[]>`
      select exists (
        select 1 from estook.entrega_de_la_cuenta where cuenta_id = ${cuenta.id}::uuid
      ) as si
    `;
    if (entrega?.si !== true) return;
  }
  if ((await loCobradoDeUna(contexto, cuenta.id)).cobrado > 0) return;

  // Lo de dentro de un menú va con su menú: el menú cuenta una vez, como en «Para llevar».
  const deVerdad = lineas.filter(
    (l) =>
      l.parte_de === null &&
      !esUnSuplementoDelPedido({ platoId: l.plato_id, menuId: l.menu_id, nombre: l.nombre }),
  );
  const sonLos = await loQueSonLosPlatos(
    contexto,
    localId,
    deVerdad.flatMap((l) => (l.plato_id === null ? [] : [l.plato_id])),
  );
  const platos = deVerdad.map((l) => ({
    cantidad: l.cantidad,
    deBeber: yaTraeSuEnvase(laCategoriaDeLaLinea(l, sonLos)),
  }));
  if (puesto === undefined) {
    await ponerLaLineaDelEnvase(
      contexto,
      localId,
      cuenta.id,
      cuantosEnvases(envase, platos),
      envase.centimos,
    );
    return;
  }
  // El que ya estaba conserva su precio: es el que se le dijo al cliente. «Por pedido» sigue siendo uno.
  const cantidad = cuantosEnvases(
    { como: envase.como === 'plato' ? 'plato' : 'pedido', centimos: puesto.precio_centimos },
    platos,
  );
  if (cantidad === puesto.cantidad) return;
  if (cantidad === 0) {
    await contexto.sql`delete from estook.linea_de_cuenta where id = ${puesto.id}::uuid`;
    return;
  }
  await contexto.sql`
    update estook.linea_de_cuenta set cantidad = ${cantidad} where id = ${puesto.id}::uuid
  `;
}

/** Lo que se sienta en una mesa ya no lleva envase. Lo cobrado no se toca. */
export async function quitarElEnvase(contexto: Contexto, cuentaId: string): Promise<void> {
  const puesto = (await losPlatos(contexto, [cuentaId])).find(
    (l) => l.quitada_en === null && esLaLineaDelEnvase(l),
  );
  if (puesto === undefined || (await loCobradoDeUna(contexto, cuentaId)).cobrado > 0) return;
  await contexto.sql`
    delete from estook.linea_de_cuenta where id = ${puesto.id}::uuid and mandada_en is null
  `;
}
