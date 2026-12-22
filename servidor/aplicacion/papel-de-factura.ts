import { hastaCuandoSeGuardaLaFactura } from '@estook/dominio';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import {
  CUBO_DE_LAS_FACTURAS,
  SEGUNDOS_DEL_ENLACE_DE_LA_HOJA,
  TIPOS_DEL_PAPEL_DE_FACTURA,
  TOPE_DEL_PAPEL_DE_FACTURA,
  claveDelPapelDeFactura,
} from '../infraestructura/almacen.ts';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { decodificar, esDeVerdadDeEseTipo } from './ficheros.ts';

/**
 * El papel de una factura de compra, **6 años y tal como llegó** (0199, apartado 25; migración
 * 0177): el PDF que manda el proveedor, sin convertirlo, o las fotos de sus hojas.
 *
 * Se sube **antes** de leerla o de guardarla, un fichero por petición, y queda para borrar al día
 * siguiente: si al final no se guarda la factura, no se queda nada. Al guardarla se une a ella y su
 * borrado pasa a 6 años. El reloj borra lo caducado: primero el fichero, después la fila.
 */

/** Los días que queda el papel de una factura que se ha quitado, por si fue sin querer. */
export const DIAS_DEL_PAPEL_DE_UNA_QUITADA = 30;

/** Cuántos borra el reloj de una vez, para no tardar. Lo que quede, a la hora siguiente. */
const PAPELES_POR_LATIDO = 300;

/** Si la base ya tiene la 0177. **La API puede llegar antes que la migración** (lección 225). */
export async function hayFacturaEntera(contexto: Contexto): Promise<boolean> {
  const [fila] = await contexto.sql<{ hay: boolean }[]>`
    select to_regclass('estook.papel_de_factura') is not null as hay
  `;
  return fila?.hay === true;
}

/** Lo de esta entrega, pedido a una base que aún no lo tiene. */
export function todaviaNo(): FalloDeAplicacion {
  return new FalloDeAplicacion('faltan_datos', {
    porque: 'Esto se está poniendo al día ahora mismo. Vuelve a intentarlo en unos minutos.',
  });
}

/** Guarda uno de los ficheros de una factura, tal cual. */
export async function guardarUnPapel(
  contexto: Contexto,
  localId: string,
  fichero: {
    readonly envioId: string;
    readonly pagina: number;
    readonly tipo: string;
    readonly nombre: string;
    readonly base64: string;
  },
): Promise<void> {
  const almacen = contexto.almacen;
  const extension = TIPOS_DEL_PAPEL_DE_FACTURA[fichero.tipo];
  const bytes = decodificar(fichero.base64, 'contenido');
  if (extension === undefined || !esDeVerdadDeEseTipo(bytes, fichero.tipo)) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['contenido'],
      porque: 'Eso no es un PDF ni una foto.',
    });
  }
  if (bytes.byteLength > TOPE_DEL_PAPEL_DE_FACTURA) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['contenido'],
      porque: 'Ese fichero pesa más de 10 MB. Pide al proveedor uno más pequeño.',
    });
  }
  if (almacen === null) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Ahora mismo no se pueden guardar ficheros. Vuelve a intentarlo en un rato.',
    });
  }
  const clave = claveDelPapelDeFactura(localId, fichero.envioId, fichero.pagina, extension);
  // La fila antes que el fichero: si el envío ya es de una factura guardada, no se le cuela nada.
  const [ya] = await contexto.sql<{ suya: boolean }[]>`
    select true as suya from estook.papel_de_factura
     where envio_id = ${fichero.envioId}::uuid
       and (local_id <> ${localId}::uuid or factura_id is not null or pagina = ${fichero.pagina})
     limit 1
  `;
  if (ya !== undefined) {
    throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese fichero ya está guardado.' });
  }
  await contexto.sql`
    insert into estook.papel_de_factura
      (local_id, envio_id, pagina, clave, tipo, nombre, bytes, borrar_el, subido_por)
    values (
      ${localId}::uuid, ${fichero.envioId}::uuid, ${fichero.pagina}, ${clave}, ${fichero.tipo},
      ${fichero.nombre}, ${bytes.byteLength}, ${contexto.ahora}::timestamptz + interval '1 day',
      ${contexto.personaId}
    )
  `;
  await almacen.guardar(clave, bytes, fichero.tipo);
}

/** Une lo subido a su factura, y lo guarda 6 años. Un envío vale para una sola factura. */
export async function unirElPapel(
  contexto: Contexto,
  localId: string,
  envioId: string,
  factura: { readonly id: string; readonly fecha: string },
): Promise<number> {
  const filas = await contexto.sql<{ id: string }[]>`
    update estook.papel_de_factura
       set factura_id = ${factura.id}::uuid,
           borrar_el = ${hastaCuandoSeGuardaLaFactura(factura.fecha)}::date::timestamptz
     where local_id = ${localId}::uuid and envio_id = ${envioId}::uuid and factura_id is null
    returning id
  `;
  return filas.length;
}

/** Si cambia la fecha de la factura, cambia hasta cuándo se guarda. */
export async function guardarloHastaSuFecha(
  contexto: Contexto,
  facturaId: string,
  fecha: string,
): Promise<void> {
  await contexto.sql`
    update estook.papel_de_factura
       set borrar_el = ${hastaCuandoSeGuardaLaFactura(fecha)}::date::timestamptz
     where factura_id = ${facturaId}::uuid
  `;
}

/** Al quitar una factura, su papel se borra a los 30 días. */
export async function soltarElPapel(contexto: Contexto, facturaId: string): Promise<void> {
  await contexto.sql`
    update estook.papel_de_factura
       set borrar_el = ${contexto.ahora}::timestamptz
             + make_interval(days => ${DIAS_DEL_PAPEL_DE_UNA_QUITADA})
     where factura_id = ${facturaId}::uuid
  `;
}

export interface PapelDeLaFactura {
  readonly pagina: number;
  readonly nombre: string;
  readonly tipo: string;
  readonly enlace: string;
}

/** Los ficheros de una factura, con su enlace de unos minutos. Solo de ese local. */
export async function elPapelDeLaFactura(
  contexto: Contexto,
  localId: string,
  facturaId: string,
): Promise<readonly PapelDeLaFactura[]> {
  const almacen = contexto.almacen;
  if (almacen === null) return [];
  const filas = await contexto.sql<
    { pagina: number; clave: string; tipo: string; nombre: string }[]
  >`
    select pagina, clave, tipo, nombre from estook.papel_de_factura
     where local_id = ${localId}::uuid and factura_id = ${facturaId}::uuid
       and borrar_el > ${contexto.ahora}::timestamptz
     order by creado_en, pagina
  `;
  if (filas.length === 0) return [];
  const enlaces = await almacen.enlaces(
    filas.map((f) => f.clave),
    SEGUNDOS_DEL_ENLACE_DE_LA_HOJA,
  );
  return filas.flatMap((f) => {
    const enlace = enlaces.get(f.clave);
    return enlace === undefined
      ? []
      : [{ pagina: f.pagina, nombre: f.nombre, tipo: f.tipo, enlace }];
  });
}

/**
 * Lo que toca borrar, cada hora (el reloj, en nombre del sistema). Sin almacén no se borra la fila:
 * se perdería la pista de un fichero que sigue ahí.
 */
export async function borrarLosPapelesCaducados(contexto: Contexto): Promise<number> {
  const almacen = contexto.almacen;
  if (almacen === null || !(await hayFacturaEntera(contexto))) return 0;
  const caducados = await contexto.sql<{ id: string; clave: string }[]>`
    select id::text as id, clave from estook.papel_de_factura
     where borrar_el <= ${contexto.ahora}::timestamptz
     order by borrar_el
     limit ${PAPELES_POR_LATIDO}
  `;
  const borrados: string[] = [];
  for (const p of caducados) {
    // Solo los de su cubo: una fila no puede llevar al reloj a borrar otra cosa.
    if (!p.clave.startsWith(`${CUBO_DE_LAS_FACTURAS}/`)) continue;
    try {
      await almacen.borrar(p.clave);
      borrados.push(p.id);
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: 'el reloj no ha podido borrar el papel de una factura',
        correlacionId: contexto.correlacionId,
      });
    }
  }
  if (borrados.length > 0) {
    await contexto.sql`delete from estook.papel_de_factura where id = any(${borrados}::uuid[])`;
  }
  return borrados.length;
}
