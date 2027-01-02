import { derivarConSalDelLocal, pinNuevo } from '../dominio/secretos.ts';
import type { Sql } from '../infraestructura/postgres.ts';
import { FalloDeAplicacion } from './contrato.ts';

/**
 * Generar un PIN para una persona en un local (M4).
 *
 * Lo usan invitar, reactivar y regenerar, asi que vive aqui: un calculo, un
 * unico dueno (regla 6).
 *
 * ── Como se cumple «PIN unico por local» ─────────────────────────────────────
 *
 * **Lo garantiza el indice unico `pin_unico_en_su_local` de la migracion 0018**, y
 * eso no cambia: si dos personas del mismo local acabaran con el mismo PIN, la
 * base de datos lo rechaza. Funciona porque la sal es del local, asi que el mismo
 * PIN da siempre la misma huella.
 *
 * Lo de aqui es solo para **no llegar a chocar**: se tira un PIN, se mira si ya
 * esta cogido en ese local y, si lo esta, se tira otro. Con un millon de PIN y un
 * local de cuarenta personas eso pasa una vez de cada veinticinco mil.
 *
 * Se comprueba antes de insertar, y no se atrapa el choque, por una razon de
 * Postgres: **una sentencia que falla aborta la transaccion entera**. Atrapar el
 * error y volver a intentarlo dentro del mismo `begin` no funcionaria; haria falta
 * un punto de guardado por intento, que es maquinaria para un caso de uno entre
 * veinticinco mil.
 *
 * Queda un hueco de carrera: dos invitaciones a la vez, en el mismo local, con el
 * mismo PIN. Ahi el indice unico salta y el comando falla con «ese PIN ya lo
 * tiene otra persona», que es un mensaje honesto y se resuelve repitiendo. Lo que
 * **no** puede pasar es que dos personas acaben compartiendo PIN.
 *
 * ── Cuantas veces se reintenta ───────────────────────────────────────────────
 *
 * Diez, y **no es un bucle infinito a proposito**: si un dia un local llegara a
 * tener tantas personas que no cupieran, hay que enterarse, no dar vueltas.
 */
const INTENTOS = 10;

export async function ponerPinNuevo(sql: Sql, personaId: string, localId: string): Promise<string> {
  const locales = await sql<{ sal_del_pin: string }[]>`
    select sal_del_pin from estook.local
     where id = ${localId} and id in (select local_id from estook.locales_visibles())
  `;

  const sal = locales[0]?.sal_del_pin;
  // Si las politicas no devuelven el local, no es suyo. La misma respuesta para
  // «no existe» y para «no es tuyo», igual que en `un_local`.
  if (sal === undefined) throw new FalloDeAplicacion('local_ajeno');

  for (let intento = 0; intento < INTENTOS; intento++) {
    const pin = pinNuevo();
    const huella = await derivarConSalDelLocal(pin, sal);

    const cogido = await sql<{ persona_id: string }[]>`
      select persona_id from estook.pin
       where local_id = ${localId} and huella = ${huella} and persona_id <> ${personaId}
    `;
    if (cogido.length > 0) continue;

    await sql`
      insert into estook.pin (persona_id, local_id, huella)
      values (${personaId}, ${localId}, ${huella})
      on conflict (persona_id, local_id) do update
        set huella = excluded.huella,
            intentos_fallidos = 0,
            bloqueado_hasta = null
    `;
    return pin;
  }

  throw new FalloDeAplicacion('pin_ocupado', {
    porque:
      'No se ha encontrado un PIN libre en este local después de diez intentos. Avísanos: es algo que no debería pasar.',
  });
}

/**
 * **El mismo PIN en todos sus locales** (0284), para quien lleva varios: uno por local serían cinco números que
 * apuntar. La huella lleva la sal de cada local, así que por dentro siguen siendo distintas; se busca uno que esté
 * libre en todos a la vez.
 */
export async function ponerElMismoPin(
  sql: Sql,
  personaId: string,
  localesIds: readonly string[],
): Promise<string> {
  const locales = await sql<{ id: string; sal: string }[]>`
    select id::text as id, sal_del_pin as sal from estook.local
     where id = any (${[...localesIds]}::uuid[])
       and id in (select local_id from estook.locales_visibles())
  `;
  if (locales.length === 0) throw new FalloDeAplicacion('local_ajeno');

  for (let intento = 0; intento < INTENTOS; intento++) {
    const pin = pinNuevo();
    const suyas = await Promise.all(
      locales.map(async (l) => ({ id: l.id, huella: await derivarConSalDelLocal(pin, l.sal) })),
    );
    const cogido = await sql<{ si: boolean }[]>`
      select true as si from estook.pin n
        join unnest(${suyas.map((s) => s.id)}::uuid[], ${suyas.map((s) => s.huella)}::text[])
          as u(local_id, huella) on u.local_id = n.local_id and u.huella = n.huella
       where n.persona_id <> ${personaId}::uuid
       limit 1
    `;
    if (cogido.length > 0) continue;
    await sql`
      insert into estook.pin (persona_id, local_id, huella)
      select ${personaId}::uuid, u.local_id, u.huella
        from unnest(${suyas.map((s) => s.id)}::uuid[], ${suyas.map((s) => s.huella)}::text[])
          as u(local_id, huella)
      on conflict (persona_id, local_id) do update
        set huella = excluded.huella, intentos_fallidos = 0, bloqueado_hasta = null
    `;
    return pin;
  }

  throw new FalloDeAplicacion('pin_ocupado', {
    porque:
      'No se ha encontrado un PIN libre en todos tus restaurantes después de diez intentos. Avísanos: es algo que no debería pasar.',
  });
}

/**
 * Si esa persona trabaja hoy en ese local: una membresía viva de la organización, del
 * área o del propio local. Un PIN de un local para quien no trabaja ahí no significa
 * nada. Lo usan regenerar el PIN, Mi acceso y el PIN que llega por correo (0109).
 */
export async function trabajaEn(sql: Sql, personaId: string, localId: string): Promise<boolean> {
  const filas = await sql<{ hay: boolean }[]>`
    select true as hay
      from estook.membresia m
      join estook.local l on l.id = ${localId}::uuid
     where m.persona_id = ${personaId}
       and m.organizacion_id = l.organizacion_id
       and m.desde <= current_date
       and (m.hasta is null or m.hasta >= current_date)
       and (m.revocada_en is null or m.revocada_en > now())
       and (
         m.alcance = 'organizacion'
         or (m.alcance = 'area' and l.area_id = m.area_id)
         or (m.alcance = 'local' and l.id = m.local_id)
       )
     limit 1
  `;
  return filas.length > 0;
}
