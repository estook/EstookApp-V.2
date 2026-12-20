import { ENTRAR_CON_PIN, entraConPin } from '@estook/dominio';
import { huellaDeToken, tokenNuevo } from '../dominio/secretos.ts';
import type { SesionViva } from '../infraestructura/postgres.ts';
import type { Contexto } from './contrato.ts';
import { enNombreDelSistema } from './pago.ts';
import { comoEsaPersona } from './sin-haber-entrado.ts';

/**
 * Los aparatos donde alguien de la plantilla ya escribió el código de su correo, y por eso
 * entra en Estook solo con su PIN (0200). Y quién entra así.
 */

/** La API se despliega antes que la migración 0173: sin ella, esto todavía no está. */
export async function sePuedeEntrarConPin(contexto: Contexto): Promise<boolean> {
  if (contexto.correo === null) return false;
  return hayAparatos(contexto);
}

/** Los puestos que tiene hoy, en todos sus sitios. Con su identidad ya puesta. */
export async function susPuestos(contexto: Contexto, personaId: string): Promise<string[]> {
  const filas = await contexto.sql<{ rol: string }[]>`
    select distinct m.rol from estook.membresia m
     where m.persona_id = ${personaId}::uuid
       and m.desde <= current_date and (m.hasta is null or m.hasta >= current_date)
       and (m.revocada_en is null or m.revocada_en > now())
  `;
  return filas.map((f) => f.rol);
}

/** Si esa persona entra en Estook con su PIN. Deja la identidad como estaba. */
export async function entraEnEstookConPin(contexto: Contexto, personaId: string): Promise<boolean> {
  await comoEsaPersona(contexto, personaId);
  const puede = entraConPin(await susPuestos(contexto, personaId));
  await comoEsaPersona(contexto, null);
  return puede;
}

/**
 * Confirma un aparato: a partir de ahora, ahí basta el PIN. Devuelve la llave, que solo
 * sabe ese navegador. La da el código del correo, y también el enlace del PIN nuevo: quien
 * lo abre ya ha demostrado que el correo es suyo.
 */
export async function confiarEnEsteAparato(contexto: Contexto, personaId: string): Promise<string> {
  const llave = tokenNuevo();
  const huella = await huellaDeToken(llave);
  await enNombreDelSistema(contexto, async () => {
    await contexto.sql`
      delete from estook.aparato_de_confianza
       where caduca_en <= ${contexto.ahora.toISOString()}::timestamptz
    `;
    await contexto.sql`
      insert into estook.aparato_de_confianza (persona_id, huella, caduca_en)
      values (
        ${personaId}::uuid, ${huella},
        ${hastaCuando(contexto)}::timestamptz
      )
    `;
  });
  return llave;
}

/** Lo que aguanta un aparato sin usarse. Cada vez que se entra, vuelve a empezar. */
export function hastaCuando(contexto: Contexto): string {
  return new Date(
    contexto.ahora.getTime() + ENTRAR_CON_PIN.diasDelAparato * 24 * 60 * 60_000,
  ).toISOString();
}

/**
 * Olvidar los aparatos donde basta el PIN (0200), al cerrar su sesión desde otro sitio: si
 * se pierde el móvil y se cierra su sesión, ese móvil tiene que volver a pedir el código del
 * correo. Salir uno mismo **no** lo olvida: al volver, con el PIN basta.
 */
async function hayAparatos(contexto: Contexto): Promise<boolean> {
  const filas = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.aparato_de_confianza') is not null as si
  `;
  return filas[0]?.si === true;
}

/** El de una sesión que se acaba de cerrar. Quien la cierra ya ha pasado su permiso. */
export async function olvidarElAparatoDe(
  contexto: Contexto,
  dispositivoId: string | null,
): Promise<void> {
  if (dispositivoId === null || !(await hayAparatos(contexto))) return;
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      delete from estook.aparato_de_confianza where dispositivo_id = ${dispositivoId}::uuid
    `,
  );
}

/** Todos los de esta persona, menos el que tiene en la mano. */
export async function olvidarLosDemasAparatos(
  contexto: Contexto,
  sesion: SesionViva,
): Promise<void> {
  if (!(await hayAparatos(contexto))) return;
  const [esta] = await contexto.sql<{ dispositivo_id: string | null }[]>`
    select dispositivo_id::text as dispositivo_id from estook.sesion where id = ${sesion.id}::uuid
  `;
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      delete from estook.aparato_de_confianza
       where persona_id = ${sesion.personaId}::uuid
         and (dispositivo_id is null or dispositivo_id is distinct from ${esta?.dispositivo_id ?? null}::uuid)
    `,
  );
}
