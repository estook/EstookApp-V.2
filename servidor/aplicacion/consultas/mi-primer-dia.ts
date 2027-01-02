import { z } from 'zod';
import { consulta, FalloDeAplicacion } from '../contrato.ts';

/**
 * **El primer día de quien trabaja** (0285): tres pasos según su puesto, en su Panel. La sala mira su horario; la
 * cocina, las fichas de los platos; los dos tienen su PIN y fichan al llegar.
 *
 * ── A quién ──────────────────────────────────────────────────────────────────
 *
 * A quien entra a trabajar en un local, **en sus dos primeras semanas**: a la plantilla que ya estaba no le sale
 * nada nuevo. Quien lleva el local tiene la Puesta en marcha, que es la suya.
 *
 * ── Lo hecho de verdad ───────────────────────────────────────────────────────
 *
 * El PIN y el fichaje se miran donde están. Lo que solo se mira lo apunta quien lo abre.
 */
export type PasoDelPrimerDia = 'pin' | 'horario' | 'fichas' | 'fichar';

export interface MiPrimerDia {
  /** Vacío si no le toca, si ya lo ha hecho todo o si lo ha quitado. */
  readonly pasos: readonly { readonly paso: PasoDelPrimerDia; readonly hecho: boolean }[];
}

const DIAS = 14;
const DE_LA_COCINA: readonly string[] = ['cocinero', 'jefe_de_cocina'];
const DE_LA_SALA: readonly string[] = ['camarero', 'jefe_de_sala'];

export const miPrimerDia = consulta<Record<string, never>, MiPrimerDia>({
  nombre: 'mi_primer_dia',
  entrada: z.object({}).strict(),

  async ejecutar({ sql, sesion, personaId }) {
    const localId = sesion?.localId ?? null;
    if (personaId === null) throw new FalloDeAplicacion('sin_sesion');
    if (localId === null) return { pasos: [] };

    const filas = await sql<
      { roles: string[]; con_pin: boolean; ha_fichado: boolean; mirado: string[] | null }[]
    >`
      select array_agg(m.rol) as roles,
             exists (
               select 1 from estook.pin n
                where n.persona_id = ${personaId}::uuid and n.local_id = ${localId}::uuid
             ) as con_pin,
             exists (
               select 1 from estook.fichaje f
                where f.persona_id = ${personaId}::uuid and f.local_id = ${localId}::uuid
             ) as ha_fichado,
             -- Sin la 0223 no está la columna: nada mirado (lección 225).
             (select array(select jsonb_array_elements_text(to_jsonb(p) -> 'primer_dia'))
                from estook.preferencias_de_persona p
               where p.persona_id = ${personaId}::uuid
                 and jsonb_typeof(to_jsonb(p) -> 'primer_dia') = 'array') as mirado
        from estook.membresia m
        join estook.persona pe on pe.id = m.persona_id and not pe.es_ejemplo
       where m.persona_id = ${personaId}::uuid
         and m.local_id = ${localId}::uuid
         and m.desde between current_date - ${DIAS}::int and current_date
         and (m.hasta is null or m.hasta >= current_date)
         and (m.revocada_en is null or m.revocada_en > now())
      having count(*) > 0
    `;
    const fila = filas[0];
    if (fila === undefined) return { pasos: [] };
    const mirado = fila.mirado ?? [];
    const enLaCocina = fila.roles.some((rol) => DE_LA_COCINA.includes(rol));
    const enLaSala = fila.roles.some((rol) => DE_LA_SALA.includes(rol));
    if (mirado.includes('quitado') || (!enLaCocina && !enLaSala)) return { pasos: [] };

    const pasos = [
      { paso: 'pin' as const, hecho: fila.con_pin },
      enLaCocina
        ? { paso: 'fichas' as const, hecho: mirado.includes('fichas') }
        : { paso: 'horario' as const, hecho: mirado.includes('horario') },
      { paso: 'fichar' as const, hecho: fila.ha_fichado },
    ];
    return { pasos: pasos.every((p) => p.hecho) ? [] : pasos };
  },
});
