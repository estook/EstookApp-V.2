import {
  SEGUNDOS_DEL_ENLACE_DE_LA_FOTO,
  SEGUNDOS_DEL_ENLACE_QUE_SE_REPITE,
  seRepiteElEnlace,
} from '../infraestructura/almacen.ts';
import type { Contexto } from './contrato.ts';
import { comoLista } from './listas.ts';

/** Si está la tabla de la 0191. La API puede ir antes que la migración (lección 225). */
let estaLaTabla = false;

async function haySitio(contexto: Contexto): Promise<boolean> {
  if (estaLaTabla) return true;
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.enlace_de_foto') is not null as si
  `;
  estaLaTabla = fila?.si === true;
  return estaLaTabla;
}

/**
 * **El mismo enlace mientras dure** (0225). El navegador guarda cada foto por su dirección: con un enlace
 * nuevo en cada petición, las descargaba todas otra vez. Se firma por un día y se da el mismo mientras le
 * quede al menos `alMenos`, así que nadie recibe un enlace más corto que antes. **Solo las fotos**: un papel
 * (`seRepiteElEnlace`) se firma cada vez.
 */
async function losEnlaces(
  contexto: Contexto,
  claves: readonly string[],
  alMenos: number,
): Promise<ReadonlyMap<string, string>> {
  const almacen = contexto.almacen;
  if (almacen === null) return new Map();
  const seRepiten = claves.filter(seRepiteElEnlace);
  if (seRepiten.length === 0 || !(await haySitio(contexto))) {
    return almacen.enlaces(claves, alMenos);
  }
  const dentroDe = (segundos: number) =>
    new Date(contexto.ahora.getTime() + segundos * 1000).toISOString();
  const guardados = await contexto.sql<{ clave: string; enlace: string }[]>`
    select clave, enlace
      from estook.los_enlaces_de_las_fotos(${comoLista(seRepiten)}::text::text[],
                                           ${dentroDe(alMenos)}::timestamptz)
  `;
  const todos = new Map(guardados.map((g) => [g.clave, g.enlace]));
  const faltan = claves.filter((clave) => !todos.has(clave));
  if (faltan.length === 0) return todos;

  const papeles = faltan.filter((clave) => !seRepiteElEnlace(clave));
  if (papeles.length > 0) {
    for (const [clave, enlace] of await almacen.enlaces(papeles, alMenos)) todos.set(clave, enlace);
  }
  const fotos = faltan.filter(seRepiteElEnlace);
  if (fotos.length === 0) return todos;
  const nuevos = await almacen.enlaces(fotos, SEGUNDOS_DEL_ENLACE_QUE_SE_REPITE);
  for (const [clave, enlace] of nuevos) todos.set(clave, enlace);
  // En las pruebas el enlace es el fichero entero: eso no se guarda.
  const paraGuardar = [...nuevos].filter(([, enlace]) => enlace.startsWith('https://'));
  if (paraGuardar.length > 0) {
    await contexto.sql`
      select estook.guardar_los_enlaces_de_las_fotos(
        ${comoLista(paraGuardar.map(([clave]) => clave))}::text::text[],
        ${comoLista(paraGuardar.map(([, enlace]) => enlace))}::text::text[],
        ${dentroDe(SEGUNDOS_DEL_ENLACE_QUE_SE_REPITE)}::timestamptz)
    `;
  }
  return todos;
}

/**
 * Los enlaces de unas fotos, firmados **de una vez** (entrega V, punto 5; aquí desde
 * la experiencia, 0083, que la usan también las caras del equipo).
 *
 * Una lista de cincuenta productos —o de treinta personas— no puede costar cincuenta
 * viajes al almacén: se piden todos en una tanda. Y **nunca rompe la lista**: si el
 * almacén no está o no contesta, vuelve vacío, y cada uno sale con sus iniciales, que
 * es como se veía antes de que hubiera fotos.
 */
export async function firmarLasFotos(
  contexto: Contexto,
  claves: readonly (string | null)[],
  alMenos: number = SEGUNDOS_DEL_ENLACE_DE_LA_FOTO,
): Promise<ReadonlyMap<string, string>> {
  const deVerdad = [...new Set(claves.filter((clave): clave is string => clave !== null))];
  if (deVerdad.length === 0 || contexto.almacen === null) return new Map();
  try {
    return await losEnlaces(contexto, deVerdad, alMenos);
  } catch {
    return new Map();
  }
}

/** Cada noche, lo que ya no abre nada. Lo llama el reloj, como el sistema. */
export async function borrarLosEnlacesCaducados(contexto: Contexto): Promise<void> {
  if (!(await haySitio(contexto))) return;
  await contexto.sql`
    delete from estook.enlace_de_foto where caduca_en < ${contexto.ahora.toISOString()}::timestamptz
  `;
}

/** La foto firmada de una clave, o nada. */
export function laFirmada(
  firmadas: ReadonlyMap<string, string>,
  clave: string | null | undefined,
): string | null {
  return clave === null || clave === undefined ? null : (firmadas.get(clave) ?? null);
}
