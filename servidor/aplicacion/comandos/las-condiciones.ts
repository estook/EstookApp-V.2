import { z } from 'zod';
import { elLocalDeLaSesion, laOrganizacionDeLaSesion } from '../alta.ts';
import { comando, FalloDeAplicacion } from '../contrato.ts';
import { apuntarQueLasAcepta } from '../las-condiciones.ts';

/** **Aceptar las condiciones** (0278): «Aceptar y entrar» al unirse al equipo, o «Vale» cuando han cambiado. */
export const entradaAceptarLasCondiciones = z
  .object({
    /** Por uno mismo, o por la empresa: eso solo quien lleva su cuenta. */
    por: z.enum(['mi', 'la_empresa']),
  })
  .strict();

export type EntradaAceptarLasCondiciones = z.infer<typeof entradaAceptarLasCondiciones>;

export const aceptarLasCondiciones = comando<EntradaAceptarLasCondiciones, { hecho: true }>({
  nombre: 'aceptar_las_condiciones',
  // Es de la persona y no apunta nada del negocio: vale también en solo lectura (0048).
  sinPagar: true,
  entrada: entradaAceptarLasCondiciones,

  async ejecutar(contexto, { por }) {
    const { sql, personaId } = contexto;
    if (!personaId) throw new FalloDeAplicacion('sin_sesion');
    if (por === 'mi') {
      await apuntarQueLasAcepta(contexto, personaId, null, 'al_unirse');
      return { hecho: true };
    }
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const [fila] = await sql<{ la_lleva: boolean }[]>`
      select estook.nivel_de_permiso_en_organizacion(
        ${personaId}::uuid, ${organizacionId}::uuid, 'dato.facturacion'
      ) = 'ver_y_editar' as la_lleva
    `;
    if (fila?.la_lleva !== true) throw new FalloDeAplicacion('sin_permiso');
    await apuntarQueLasAcepta(contexto, personaId, organizacionId, 'al_cambiar');
    return { hecho: true };
  },
});

/**
 * El aviso del cartel de los envases (0278): con «Ver el cartel» o con «No me hace falta», no vuelve a salir en ese
 * local. El cartel sigue en Ajustes › Ventas y canales.
 */
export const yaHeVistoElCartelDeEnvases = comando<Record<string, never>, { hecho: true }>({
  nombre: 'ya_he_visto_el_cartel_de_envases',
  entrada: z.object({}).strict(),
  exige: 'app.ajustes',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    await contexto.sql`
      update estook.local set cartel_de_envases_visto_en = ${contexto.ahora.toISOString()}::timestamptz
       where id = ${localId}::uuid and cartel_de_envases_visto_en is null
    `;
    return { hecho: true };
  },
});
