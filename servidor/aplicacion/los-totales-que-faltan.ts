import {
  fechaOperativa,
  losTotalesQueFaltan,
  masDias,
  type FechaOperativa,
  type UnDiaConTotal,
} from '@estook/dominio';
import type { LoDeUnDia } from './cifras-del-dia.ts';
import type { Contexto } from './contrato.ts';
import { comoLista } from './listas.ts';

/**
 * Qué días faltan por poner en varios restaurantes del plan de gestión (0232), de una lectura: la misma
 * cuenta que en Cuentas (`losTotalesQueFaltan`), con lo de cada día ya leído. A quien no ha puesto ninguno
 * no se le reclama.
 */
export async function losTotalesQueFaltanEnVarios(
  contexto: Contexto,
  locales: readonly { readonly id: string; readonly hoy: FechaOperativa }[],
  dias: ReadonlyMap<string, readonly LoDeUnDia[]>,
): Promise<ReadonlyMap<string, readonly FechaOperativa[]>> {
  if (locales.length === 0) return new Map();
  const filas = await contexto.sql<{ local_id: string; dia: string }[]>`
    select c.local_id::text as local_id, to_char(c.fecha_operativa, 'YYYY-MM-DD') as dia
      from estook.cierre_de_caja c
     where c.local_id = any (${comoLista(locales.map((l) => l.id))}::text::uuid[])
       and c.fecha_operativa >= ${contexto.ahora.toISOString()}::timestamptz::date - 36
       -- Así, la API puede ir antes que la 0197.
       and coalesce((to_jsonb(c) ->> 'no_se_abrio')::boolean, false)
  `;
  const cerrados = new Set(filas.map((f) => `${f.local_id}|${f.dia}`));
  return new Map(
    locales.map((l) => {
      const desde = masDias(l.hoy, -35);
      const puestos: UnDiaConTotal[] = (dias.get(l.id) ?? [])
        .filter((d) => d.dia >= desde && (d.lineas > 0 || d.cierre !== null))
        .map((d) => ({
          dia: fechaOperativa(d.dia),
          noSeAbrio: cerrados.has(`${l.id}|${d.dia}`),
        }));
      return [
        l.id,
        puestos.length === 0 ? [] : losTotalesQueFaltan(puestos, masDias(l.hoy, -1)),
      ] as const;
    }),
  );
}
