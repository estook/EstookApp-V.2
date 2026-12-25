import { alMovilDeLosAdmins } from './al-movil-de-los-admins.ts';
import type { Contexto } from './contrato.ts';

/**
 * **Que se sepa si alguien está probando PIN o contraseñas** (0221). La base cuenta cuántos fallan cada
 * hora en todo Estook; el reloj de cada hora lo mira y, si son muchos, avisa al móvil de quien
 * administra Estook, una vez al día.
 */

/** En dos horas. Un local entero, en un día malo, no llega. */
const SON_MUCHOS = 100;
/** Un aparato con más fallos que estos en el día ya hace esperar (0190): se dice cuál es. */
const DE_UN_APARATO = 50;

/** Lo llama el reloj, ya como el sistema. Devuelve a cuántos móviles ha avisado. */
export async function avisarDeLosIntentosFallidos(contexto: Contexto): Promise<number> {
  // La API va antes que la migración (lección 225).
  const [hay] = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('plataforma.intento_fallido') is not null as si
  `;
  if (hay?.si !== true) return 0;

  const ahora = contexto.ahora.toISOString();
  await contexto.sql`
    delete from plataforma.intento_fallido where hora < ${ahora}::timestamptz - interval '7 days'
  `;
  const [van] = await contexto.sql<{ cuantos: number; avisado: boolean }[]>`
    select coalesce(sum(cuantos) filter (
             where hora >= date_trunc('hour', ${ahora}::timestamptz) - interval '1 hour'
           ), 0)::int as cuantos,
           coalesce(bool_or(avisado_en > ${ahora}::timestamptz - interval '24 hours'), false) as avisado
      from plataforma.intento_fallido
  `;
  if (van === undefined || van.avisado || van.cuantos < SON_MUCHOS) return 0;

  const [aparato] = await contexto.sql<{ aparato: string; local: string }[]>`
    select t.nombre as aparato, l.nombre as local
      from estook.terminal t join estook.local l on l.id = t.local_id
     where t.fallos_del_dia > ${DE_UN_APARATO}
       and t.fallos_desde > ${ahora}::timestamptz - interval '24 hours'
     order by t.fallos_del_dia desc
     limit 1
  `;
  const entregados = await alMovilDeLosAdmins(contexto, {
    titulo: 'Muchos intentos fallidos en Estook',
    detalle:
      `En las dos últimas horas han fallado ${String(van.cuantos)} PIN o contraseñas.` +
      (aparato === undefined ? '' : ` Donde más, en «${aparato.aparato}», de ${aparato.local}.`),
    etiqueta: 'estook-intentos-fallidos',
  });
  if (entregados > 0) {
    await contexto.sql`
      update plataforma.intento_fallido set avisado_en = ${ahora}::timestamptz
       where hora = (select max(hora) from plataforma.intento_fallido)
    `;
  }
  return entregados;
}
