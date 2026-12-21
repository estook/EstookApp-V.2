import type { FotoParaFogon } from '../ia/modelo.ts';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import {
  CUBO_DE_LAS_COMPRAS,
  SEGUNDOS_DEL_ENLACE_DE_LA_HOJA,
  claveDeLaHoja,
} from '../infraestructura/almacen.ts';
import type { Contexto } from './contrato.ts';
import { decodificar } from './ficheros.ts';
import { loQuePuedeConLosPrecios } from './compras.ts';

/**
 * Las hojas de una compra, 3 meses (0199, apartado 21; migración 0176).
 *
 * Se guardan al leer el papel, en el cubo privado `compras` y dentro de la carpeta de su local,
 * con una fila por hoja **para borrar al día siguiente**: si al final no se registra, no se
 * queda nada. Al registrarla se unen a su compra y su borrado pasa a 3 meses. El reloj borra lo
 * caducado cada hora: primero el fichero, después la fila.
 */

/** Cuánto se guarda la foto de una compra registrada. Los datos, 6 años: eso no lo toca nadie. */
export const MESES_QUE_SE_GUARDA_LA_HOJA = 3;

/**
 * Si la base ya tiene la tabla. **La API puede llegar antes que la migración** (lección 225):
 * sin ella se lee y se registra igual, solo que la foto no se guarda.
 */
async function hayDondeGuardarlas(contexto: Contexto): Promise<boolean> {
  const filas = await contexto.sql<{ hay: boolean }[]>`
    select to_regclass('estook.hoja_de_compra') is not null as hay
  `;
  return filas[0]?.hay === true;
}

/** Cuántas hojas borra el reloj de una vez, para no tardar. Lo que quede, a la hora siguiente. */
const HOJAS_POR_LATIDO = 300;

/**
 * Guarda las hojas recién leídas. Devuelve con qué se unen después a la compra, o nulo si no
 * hay almacén (la API de pruebas) o no se ha podido guardar. **Leer no falla por esto**: la foto
 * ayuda a mirar, pero la compra se registra igual sin ella.
 */
export async function guardarLasHojas(
  contexto: Contexto,
  localId: string,
  hojas: readonly FotoParaFogon[],
): Promise<string | null> {
  const almacen = contexto.almacen;
  if (almacen === null || hojas.length === 0) return null;
  if (!(await hayDondeGuardarlas(contexto))) return null;
  const lecturaId = crypto.randomUUID();
  const claves = hojas.map((h, i) =>
    claveDeLaHoja(localId, lecturaId, i + 1, h.tipo === 'image/webp' ? 'webp' : 'jpg'),
  );
  const subidas = await Promise.allSettled(
    hojas.map((h, i) => almacen.guardar(claves[i] ?? '', decodificar(h.base64, 'foto'), h.tipo)),
  );
  if (subidas.some((s) => s.status === 'rejected')) {
    // Todas o ninguna: media foto no sirve para mirar nada.
    await Promise.allSettled(claves.map((c) => almacen.borrar(c)));
    const fallo = subidas.find((s) => s.status === 'rejected');
    await apuntarUnFallo(fallo?.status === 'rejected' ? fallo.reason : null, {
      mensaje: 'no se han podido guardar las hojas de una compra',
      correlacionId: contexto.correlacionId,
    });
    return null;
  }
  await contexto.sql`
    insert into estook.hoja_de_compra (local_id, lectura_id, pagina, clave, borrar_el)
    select ${localId}::uuid, ${lecturaId}::uuid, n, clave, ${contexto.ahora}::timestamptz + interval '1 day'
      from unnest(${claves}::text[]) with ordinality as h(clave, n)
  `;
  return lecturaId;
}

/**
 * Une las hojas de una lectura a su compra, y las guarda 3 meses. Solo las de ese local y que
 * aún no son de otra compra: una lectura vale para una compra.
 */
export async function unirLasHojas(
  contexto: Contexto,
  localId: string,
  lecturaId: string,
  albaranId: string,
): Promise<number> {
  if (!(await hayDondeGuardarlas(contexto))) return 0;
  const filas = await contexto.sql<{ id: string }[]>`
    update estook.hoja_de_compra
       set albaran_id = ${albaranId}::uuid,
           borrar_el = ${contexto.ahora}::timestamptz
             + make_interval(months => ${MESES_QUE_SE_GUARDA_LA_HOJA})
     where local_id = ${localId}::uuid and lectura_id = ${lecturaId}::uuid
       and albaran_id is null
    returning id
  `;
  return filas.length;
}

export interface HojaDeLaCompra {
  readonly pagina: number;
  readonly enlace: string;
  /** Hasta cuándo se guarda: después, se borra sola. */
  readonly hasta: string;
}

/**
 * Las hojas de una compra, para mirarlas. **Solo a quien ve precios**: el papel los lleva
 * escritos (0027). La base lo niega igual (la política de la 0176); esto evita firmar enlaces.
 */
export async function lasHojasDeLaCompra(
  contexto: Contexto,
  localId: string,
  albaranId: string,
): Promise<readonly HojaDeLaCompra[]> {
  const almacen = contexto.almacen;
  if (almacen === null) return [];
  if (!(await loQuePuedeConLosPrecios(contexto, localId)).ver) return [];
  if (!(await hayDondeGuardarlas(contexto))) return [];
  const filas = await contexto.sql<{ pagina: number; clave: string; hasta: string }[]>`
    select pagina, clave, to_char(borrar_el at time zone 'Europe/Madrid', 'YYYY-MM-DD') as hasta
      from estook.hoja_de_compra
     where local_id = ${localId}::uuid and albaran_id = ${albaranId}::uuid
       and borrar_el > ${contexto.ahora}::timestamptz
     order by pagina
  `;
  if (filas.length === 0) return [];
  const enlaces = await almacen.enlaces(
    filas.map((f) => f.clave),
    SEGUNDOS_DEL_ENLACE_DE_LA_HOJA,
  );
  return filas.flatMap((f) => {
    const enlace = enlaces.get(f.clave);
    return enlace === undefined ? [] : [{ pagina: f.pagina, enlace, hasta: f.hasta }];
  });
}

/**
 * Lo que toca borrar, cada hora (el reloj, en nombre del sistema). Sin almacén no se borra la
 * fila: se perdería la pista de un fichero que sigue ahí.
 */
export async function borrarLasHojasCaducadas(contexto: Contexto): Promise<number> {
  const almacen = contexto.almacen;
  if (almacen === null || !(await hayDondeGuardarlas(contexto))) return 0;
  const caducadas = await contexto.sql<{ id: string; clave: string }[]>`
    select id::text as id, clave from estook.hoja_de_compra
     where borrar_el <= ${contexto.ahora}::timestamptz
     order by borrar_el
     limit ${HOJAS_POR_LATIDO}
  `;
  const borradas: string[] = [];
  for (const h of caducadas) {
    // Solo las del cubo de compras: una fila no puede llevar al reloj a borrar otra cosa.
    if (!h.clave.startsWith(`${CUBO_DE_LAS_COMPRAS}/`)) continue;
    try {
      await almacen.borrar(h.clave);
      borradas.push(h.id);
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: 'el reloj no ha podido borrar la hoja de una compra',
        correlacionId: contexto.correlacionId,
      });
    }
  }
  if (borradas.length > 0) {
    await contexto.sql`delete from estook.hoja_de_compra where id = any(${borradas}::uuid[])`;
  }
  return borradas.length;
}
