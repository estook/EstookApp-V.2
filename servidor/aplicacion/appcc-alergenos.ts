import {
  alergenosDeLaReceta,
  enSuOrden,
  esAlergeno,
  loQueHaCambiadoEnElPlato,
  losProductosDeLaReceta,
  type LoQueEntraEnElPlato,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { elLibroDelLocal } from './escandallos.ts';

/**
 * Los alérgenos de los platos, **los mismos que la Carta y los Escandallos** (los de la ficha y los de la
 * carta, juntos): el APPCC no lleva otra lista. Lo suyo es quién los revisó, cuándo, y las trazas (0238).
 */
export interface PlatoConSusAlergenos {
  readonly id: string;
  readonly nombre: string;
  readonly seccion: string | null;
  readonly alergenos: readonly string[];
  readonly lleva: readonly LoQueEntraEnElPlato[];
  readonly trazas: readonly string[];
  readonly revisado: {
    readonly personaId: string | null;
    readonly quien: string | null;
    readonly en: string;
  } | null;
  /** Por qué hay que volver a mirarlo. Vacío si está al día. */
  readonly cambios: readonly string[];
}

export async function losAlergenosDeLosPlatos(
  contexto: Contexto,
  localId: string,
): Promise<readonly PlatoConSusAlergenos[]> {
  const libro = await elLibroDelLocal(contexto, localId, false);
  const platos = await contexto.sql<
    { id: string; nombre: string; seccion: string | null; alergenos: string }[]
  >`
    select p.id::text as id, p.nombre, s.nombre as seccion, to_json(p.alergenos)::text as alergenos
      from estook.plato p
      left join estook.seccion_de_carta s on s.id = p.seccion_id
     where p.local_id = ${localId}::uuid and p.activo
     order by s.orden nulls last, s.nombre, p.orden, p.nombre
  `;
  const revisados = new Map(
    (
      await contexto.sql<
        {
          plato_id: string;
          alergenos: string;
          trazas: string;
          lleva: string;
          persona_id: string | null;
          quien: string | null;
          en: string;
        }[]
      >`
        select distinct on (r.plato_id) r.plato_id::text as plato_id,
               to_json(r.alergenos)::text as alergenos, to_json(r.trazas)::text as trazas,
               r.lleva::text as lleva, r.persona_id::text as persona_id, q.nombre as quien,
               to_char(r.revisado_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as en
          from estook.appcc_plato_revisado r
          left join estook.persona q on q.id = r.persona_id
         where r.local_id = ${localId}::uuid
         order by r.plato_id, r.revisado_en desc, r.id
      `
    ).map((r) => [r.plato_id, r] as const),
  );
  return platos.map((p): PlatoConSusAlergenos => {
    const lineas = libro.recetaDelPlato.get(p.id)?.lineas ?? [];
    const alergenos = enSuOrden(
      [
        ...alergenosDeLaReceta(lineas, libro.libro),
        ...(JSON.parse(p.alergenos) as string[]),
      ].filter(esAlergeno),
    );
    const lleva = losProductosDeLaReceta(lineas, libro.libro);
    const era = revisados.get(p.id);
    return {
      id: p.id,
      nombre: p.nombre,
      seccion: p.seccion,
      alergenos,
      lleva,
      // Lo que pasó a llevarlo de verdad ya no es una traza.
      trazas: (era === undefined ? [] : (JSON.parse(era.trazas) as string[])).filter(
        (t) => !alergenos.includes(t),
      ),
      revisado:
        era === undefined ? null : { personaId: era.persona_id, quien: era.quien, en: era.en },
      cambios:
        era === undefined
          ? []
          : loQueHaCambiadoEnElPlato(
              {
                alergenos: JSON.parse(era.alergenos) as string[],
                lleva: JSON.parse(era.lleva) as LoQueEntraEnElPlato[],
              },
              { alergenos, lleva },
            ),
    };
  });
}
