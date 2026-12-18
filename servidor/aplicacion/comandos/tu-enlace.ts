import { z } from 'zod';
import { LO_QUE_LE_PASA_AL_ENLACE, loQueLePasaAlEnlace } from '@estook/dominio';
import { elLocalDeLaSesion, laOrganizacionDeLaSesion } from '../alta.ts';
import { comando, consulta, FalloDeAplicacion } from '../contrato.ts';
import { enNombreDelSistema } from '../pago.ts';
import { comoEstaElEnlace, hayEnlacesDeAntesEnLaBase } from '../tu-enlace.ts';

/**
 * **Cambiar tu enlace de la carta** (la 0196): Carta › Carta online › QR › «Cambiar el enlace».
 *
 * Lo cambia quien puede tocar la ficha del local (`app.ajustes`, como la política `local_edicion`). El
 * enlace de antes **se guarda y sigue llevando a su carta** (los QR impresos), y no se le da a nadie
 * más. Los enlaces de antes se miran y se escriben como el sistema, porque hay que verlos en todo
 * Estook, y siempre acotados a este local.
 */

/** Como mucho, cinco enlaces de antes por local: cada uno queda reservado para siempre. */
const ENLACES_DE_ANTES_COMO_MUCHO = 5;

const entradaElEnlace = z
  .object({
    direccion: z.string().trim().toLowerCase().max(80),
  })
  .strict();

export type EntradaElEnlace = z.infer<typeof entradaElEnlace>;

export interface ElEnlaceEstaLibre {
  readonly libre: boolean;
  /** Por qué no vale, en castellano; nulo si está libre. */
  readonly porque: string | null;
}

/** Mientras se escribe: si el enlace vale y está libre en todo Estook. */
export const elEnlaceEstaLibre = consulta<EntradaElEnlace, ElEnlaceEstaLibre>({
  nombre: 'el_enlace_esta_libre',
  entrada: entradaElEnlace,
  exige: 'app.ajustes',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const problema = loQueLePasaAlEnlace(entrada.direccion);
    if (problema !== null) return { libre: false, porque: LO_QUE_LE_PASA_AL_ENLACE[problema] };
    if (!(await hayEnlacesDeAntesEnLaBase(contexto))) {
      return {
        libre: false,
        porque: 'Cambiar el enlace todavía no está abierto. Prueba en un rato.',
      };
    }
    const como = await comoEstaElEnlace(contexto, localId, entrada.direccion);
    if (como === 'es_el_tuyo') return { libre: false, porque: 'Es el enlace que tienes ahora.' };
    if (como === 'ocupado') return { libre: false, porque: 'Ese enlace ya lo usa otro local.' };
    return { libre: true, porque: null };
  },
});

export const cambiarElEnlaceDeLaCarta = comando<EntradaElEnlace, { readonly direccion: string }>({
  nombre: 'cambiar_el_enlace_de_la_carta',
  entrada: entradaElEnlace,
  exige: 'app.ajustes',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const nueva = entrada.direccion;

    const problema = loQueLePasaAlEnlace(nueva);
    if (problema !== null) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['direccion'],
        porque: LO_QUE_LE_PASA_AL_ENLACE[problema],
      });
    }
    if (!(await hayEnlacesDeAntesEnLaBase(contexto))) {
      throw new FalloDeAplicacion('todavia_no_disponible', {
        porque: 'Cambiar el enlace todavía no está abierto. Prueba en un rato.',
      });
    }

    // Uno detrás de otro en todo Estook: dos locales no pueden quedarse a la vez con el mismo enlace.
    await contexto.sql`select pg_advisory_xact_lock(hashtext('estook.direccion_de_la_carta'))`;

    const antes = await contexto.sql<{ direccion: string }[]>`
      select direccion_de_la_carta as direccion from estook.local
       where id = ${localId}::uuid for update
    `;
    const vieja = antes[0]?.direccion;
    if (vieja === undefined) {
      throw new FalloDeAplicacion('sin_permiso', {
        porque: 'Tu acceso no deja cambiar el enlace de este local.',
      });
    }
    if (vieja === nueva) return { direccion: nueva };

    const como = await comoEstaElEnlace(contexto, localId, nueva);
    if (como === 'ocupado') {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['direccion'],
        porque: 'Ese enlace ya lo usa otro local. Prueba con otro.',
      });
    }

    const suyas = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ direccion: string }[]>`
        select direccion from estook.direccion_antigua_de_la_carta where local_id = ${localId}::uuid
      `,
    );
    const vuelveAUnaSuya = suyas.some((s) => s.direccion === nueva);
    if (!vuelveAUnaSuya && suyas.length >= ENLACES_DE_ANTES_COMO_MUCHO) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['direccion'],
        porque: `Ya has cambiado el enlace ${String(ENLACES_DE_ANTES_COMO_MUCHO)} veces. Escríbenos a info@estook.com y lo vemos contigo.`,
      });
    }

    // El local, con la seguridad de siempre (`local_edicion`): si no la pasa, no cambia nada.
    const cambiadas = await contexto.sql<{ id: string }[]>`
      update estook.local set direccion_de_la_carta = ${nueva}
       where id = ${localId}::uuid
      returning id::text as id
    `;
    if (cambiadas.length === 0) {
      throw new FalloDeAplicacion('sin_permiso', {
        porque: 'Tu acceso no deja cambiar el enlace de este local.',
      });
    }

    // El de antes se guarda y sigue llevando aquí; si vuelve a uno suyo, ese deja de ser «de antes».
    await enNombreDelSistema(contexto, async () => {
      await contexto.sql`
        delete from estook.direccion_antigua_de_la_carta
         where direccion = ${nueva} and local_id = ${localId}::uuid
      `;
      await contexto.sql`
        insert into estook.direccion_antigua_de_la_carta (direccion, local_id, organizacion_id)
        values (${vieja}, ${localId}::uuid, ${organizacionId}::uuid)
        on conflict (direccion) do nothing
      `;
    });

    await contexto.sql`
      select estook.anotar(
        ${organizacionId}::uuid, 'cambiar', 'enlace_de_la_carta', ${localId}, ${localId}::uuid,
        ${JSON.stringify({ enlace: vieja })}::text::jsonb,
        ${JSON.stringify({ enlace: nueva })}::text::jsonb,
        null
      )
    `;
    return { direccion: nueva };
  },
});
