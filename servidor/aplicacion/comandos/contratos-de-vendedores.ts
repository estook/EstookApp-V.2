import { z } from 'zod';
import { TOPE_DEL_CONTRATO } from '@estook/dominio';
import { claveDelContrato } from '../../infraestructura/almacen.ts';
import { anotarEnElAdmin } from '../admin.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { sabeDeContratos } from '../contratos-de-vendedores.ts';
import { decodificar, esDeVerdadDeEseTipo } from '../ficheros.ts';

/**
 * El contrato de cada comisión, en PDF (0248, apartado 7; decisión 0249). Se sube con la comisión o después,
 * **uno nuevo no borra el anterior**, y nunca es obligatorio.
 */

export const entradaDelContrato = z
  .object({
    /** Cómo se llama el fichero. */
    nombre: z.string().trim().min(1).max(260),
    /** El PDF, en base64. */
    contenido: z.string().min(1, 'Elige el contrato.'),
  })
  .strict();

type UnContrato = z.infer<typeof entradaDelContrato>;

/** Lo guarda junto a su comisión. Si el almacén falla, no queda nada a medias: se deshace todo. */
export async function guardarSuContrato(
  contexto: Contexto,
  que: { readonly vendedorId: string; readonly comisionId: string; readonly contrato: UnContrato },
): Promise<string> {
  if (!(await sabeDeContratos(contexto))) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Falta poner al día la base: los contratos todavía no se pueden guardar.',
    });
  }
  const bytes = decodificar(que.contrato.contenido, 'contrato');
  if (bytes.byteLength > TOPE_DEL_CONTRATO) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['contrato'],
      porque: 'El contrato pesa más de 10 MB.',
    });
  }
  if (!esDeVerdadDeEseTipo(bytes, 'application/pdf')) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['contrato'],
      porque: 'El contrato tiene que ser un PDF.',
    });
  }
  if (contexto.almacen === null) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Ahora mismo no se pueden guardar documentos. Prueba en un rato.',
    });
  }
  const contratoId = crypto.randomUUID();
  const clave = claveDelContrato(que.comisionId, contratoId);
  await contexto.sql`
    insert into plataforma.contrato_de_comision
      (id, comision_id, clave, nombre, bytes, subido_en, subido_por)
    values (${contratoId}, ${que.comisionId}, ${clave}, ${elNombre(que.contrato.nombre)},
            ${bytes.byteLength}, ${contexto.ahora.toISOString()}::timestamptz, ${contexto.personaId})
  `;
  // Sin el nombre del fichero: suele llevar el del vendedor, y la Auditoría no se borra.
  await anotarEnElAdmin(contexto, {
    accion: 'subir_el_contrato',
    entidad: 'vendedor',
    entidadId: que.vendedorId,
    despues: { contrato: contratoId },
  });
  // El fichero, después de la fila: si el almacén falla, se deshace todo.
  try {
    await contexto.almacen.guardar(clave, bytes, 'application/pdf');
  } catch {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'No se ha podido guardar el contrato. Prueba otra vez, o súbelo después en su ficha.',
    });
  }
  return contratoId;
}

const elNombre = (nombre: string) =>
  nombre
    .replace(/\.pdf$/i, '')
    .trim()
    .slice(0, 160) || 'Contrato';

/** Subirlo después: a la comisión de ahora o a una de antes, siga el vendedor o esté de baja. */
export const adminSubirElContrato = comando<
  { comision_id: string; contrato: UnContrato },
  { contratoId: string }
>({
  nombre: 'admin_subir_el_contrato',
  entrada: z.object({ comision_id: z.string().uuid(), contrato: entradaDelContrato }).strict(),
  soloAdmin: true,

  async ejecutar(contexto, e) {
    const [comision] = await contexto.sql<{ vendedor_id: string }[]>`
      select vendedor_id from plataforma.comision_de_vendedor where id = ${e.comision_id}
    `;
    if (comision === undefined) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Esa comisión no está.' });
    }
    return {
      contratoId: await guardarSuContrato(contexto, {
        vendedorId: comision.vendedor_id,
        comisionId: e.comision_id,
        contrato: e.contrato,
      }),
    };
  },
});
