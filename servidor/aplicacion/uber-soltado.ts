import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import { avisar, losQueLoQuieren, quienesPuedenRecibir } from './avisos.ts';
import { yaNoTrabaja } from './cerrar-un-local.ts';
import type { Contexto } from './contrato.ts';
import { enNombreDelSistema } from './pago.ts';
import { enUnPuntoDeGuardado } from './punto-de-guardado.ts';

/**
 * **Uber Eats, desconectado sin que lo pida el local** (0272). Otro programa se queda la tienda, o alguien la
 * quita en Uber: Uber avisa y la conexión se borra. Antes desaparecía de Ajustes sin decir nada, y el local se
 * enteraba cuando dejaban de entrar pedidos.
 *
 * Aquí se guarda cuándo fue, se avisa a quien puede volver a conectarla, y se olvida al conectar otra vez o al
 * decir «Ya no lo uso». Sin la 0217 no hay dónde guardarlo: se borra como antes, sin aviso (lección 225).
 */

async function sePuedeApuntar(contexto: Contexto): Promise<boolean> {
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.uber_soltado') is not null as si
  `;
  return fila?.si === true;
}

/** Lo apunta y avisa. El aviso va en su punto de guardado: si no sale, la tienda queda suelta igual. */
export async function apuntarQueSeSolto(
  contexto: Contexto,
  localId: string,
  nombre: string,
): Promise<void> {
  // De un local cerrado la suelta Estook: ahí no se ha cortado nada.
  if (!(await sePuedeApuntar(contexto)) || (await yaNoTrabaja(contexto, localId))) return;
  const ahora = contexto.ahora.toISOString();
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ organizacion_id: string }[]>`
      with apuntada as (
        insert into estook.uber_soltado (local_id, nombre, soltada_en)
        values (${localId}::uuid, left(${nombre}, 120), ${ahora}::timestamptz)
        on conflict (local_id) do update set nombre = excluded.nombre, soltada_en = excluded.soltada_en
        returning local_id
      )
      select l.organizacion_id::text as organizacion_id
        from estook.local l join apuntada a on a.local_id = l.id
    `,
  );
  if (fila === undefined) return;
  try {
    await enUnPuntoDeGuardado(contexto, async (aparte) => {
      await avisar(
        aparte,
        {
          tipo: 'uber.desconectado',
          organizacionId: fila.organizacion_id,
          localId,
          // Uno por cada vez que se suelta.
          clave: `${localId}:${ahora}`,
          texto: () => ({
            titulo: 'Uber Eats se ha desconectado',
            detalle: 'Ya no entran sus pedidos. Vuelve a entrar en Ajustes, en Ventas y canales.',
          }),
          ir: '/ajustes/canales#uber-eats',
          quien: null,
        },
        await losQueLoQuieren(
          aparte,
          'uber.desconectado',
          await quienesPuedenRecibir(aparte, localId, 'uber.desconectado'),
        ),
      );
    });
  } catch (fallo) {
    await apuntarUnFallo(fallo, {
      mensaje: 'no se ha podido avisar de que Uber Eats se ha desconectado',
      correlacionId: contexto.correlacionId,
    });
  }
}

/** Se ha vuelto a conectar, se ha cerrado el local o ya no se usa: deja de salir. */
export async function olvidarQueSeSolto(contexto: Contexto, localId: string): Promise<void> {
  if (!(await sePuedeApuntar(contexto))) return;
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`delete from estook.uber_soltado where local_id = ${localId}::uuid`,
  );
}

/** Cuándo se soltó sola, y qué tienda era. Nula, si no ha pasado o ya se ha resuelto. */
export async function cuandoSeSolto(
  contexto: Contexto,
  localId: string,
): Promise<{ readonly nombre: string; readonly en: string } | null> {
  if (!(await sePuedeApuntar(contexto))) return null;
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ nombre: string; en: string }[]>`
      select nombre, to_char(soltada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as en
        from estook.uber_soltado where local_id = ${localId}::uuid
    `,
  );
  return fila ?? null;
}
