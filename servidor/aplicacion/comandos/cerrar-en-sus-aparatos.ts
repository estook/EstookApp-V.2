import { z } from 'zod';
import { comando, FalloDeAplicacion } from '../contrato.ts';
import { exigirQueMandeMas, exigirQueSeaDeLosTuyos } from '../jerarquia.ts';
import { enNombreDelSistema } from '../pago.ts';

/**
 * **Cerrar Estook en los aparatos de alguien, sin echarlo** (0226): se pierde un móvil con Estook abierto.
 *
 *   · se cierran todas sus sesiones, y sus aparatos vuelven a pedir el código del correo
 *   · dejan de llegarle los avisos: un móvil perdido no enseña los mensajes del chat
 *   · **su PIN, su contraseña y su puesto siguen igual**, y su turno en Estook TPV también: el aparato del
 *     local no se ha perdido
 *
 * Lo hace quien puede darle un PIN o retirarle el acceso: con el permiso y por encima de él (0034).
 */
export const entradaCerrarEnSusAparatos = z
  .object({ persona_id: z.string().uuid(), organizacion_id: z.string().uuid() })
  .strict();

export type EntradaCerrarEnSusAparatos = z.infer<typeof entradaCerrarEnSusAparatos>;

export const cerrarEnSusAparatos = comando<
  EntradaCerrarEnSusAparatos,
  { readonly cerradas: number }
>({
  nombre: 'cerrar_en_sus_aparatos',
  entrada: entradaCerrarEnSusAparatos,
  exige: 'accion.invitar_personas',

  async ejecutar(contexto, entrada) {
    const { sql, sesion } = contexto;
    if (sesion === null) throw new FalloDeAplicacion('sin_sesion');

    // De esta empresa y con su puesto vivo. `personas_visibles` lo filtra por las políticas.
    const suya = await sql<{ persona_id: string }[]>`
      select m.persona_id
        from estook.membresia m
       where m.persona_id = ${entrada.persona_id}
         and m.organizacion_id = ${entrada.organizacion_id}
         and m.revocada_en is null
         and m.persona_id in (select persona_id from estook.personas_visibles())
       limit 1
    `;
    if (!suya[0]) throw new FalloDeAplicacion('no_existe');
    // Y de los tuyos: la gerente de un local no cierra nada a la gente de otro (0228).
    await exigirQueSeaDeLosTuyos(
      sql,
      entrada.organizacion_id,
      entrada.persona_id,
      'accion.invitar_personas',
    );
    await exigirQueMandeMas(
      sql,
      entrada.organizacion_id,
      sesion.personaId,
      entrada.persona_id,
      'Cerrar Estook en los aparatos',
    );

    const [hecho] = await sql<{ cerradas: number }[]>`
      select estook.cerrar_sesiones_de(
        ${entrada.persona_id}::uuid, ${sesion.personaId}::uuid
      ) as cerradas
    `;
    // En nombre del sistema: cada uno solo ve sus móviles, y esto es de otra persona, ya comprobada. Al
    // volver a entrar, el móvil que sí tiene se apunta solo.
    await enNombreDelSistema(
      contexto,
      () => sql`delete from estook.movil_suscrito where persona_id = ${entrada.persona_id}::uuid`,
    );
    const cerradas = hecho?.cerradas ?? 0;
    await sql`
      select estook.anotar(
        ${entrada.organizacion_id}::uuid, 'cerrar', 'sesion', ${entrada.persona_id}::text,
        null, null, ${JSON.stringify({ cerradas })}::text::jsonb, null
      )
    `;
    return { cerradas };
  },
});
