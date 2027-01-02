import { elTelefonoParaLeer } from '@estook/dominio';
import type { Contexto } from './contrato.ts';

export interface QuienVende {
  /** Su nombre para Hacienda; sin la facturación puesta, el del local. */
  readonly nombre: string;
  readonly nif: string | null;
  readonly direccion: string | null;
  readonly telefono: string | null;
  /** El que se enseña a los clientes, nunca el de la cuenta (0275). */
  readonly correo: string | null;
}

interface LoDeLaEmpresa {
  readonly nombre: string;
  readonly nif: string;
  readonly calle: string;
  readonly numero: string;
  readonly codigo_postal: string;
  readonly municipio: string;
}

/**
 * La empresa que vende en un local: la de su facturación y, sin ella, la ficha de la cuenta (0281). Nula si no se
 * sabe. Antes de la 0221, solo la de la facturación. Ya dentro del sistema.
 */
export async function laEmpresaQueVende(
  contexto: Contexto,
  localId: string,
): Promise<LoDeLaEmpresa | null> {
  const [base] = await contexto.sql<{ hay: boolean }[]>`
    select to_regprocedure('estook.quien_vende_en(uuid)') is not null as hay
  `;
  const filas =
    base?.hay === true
      ? await contexto.sql<LoDeLaEmpresa[]>`select * from estook.quien_vende_en(${localId}::uuid)`
      : await contexto.sql<LoDeLaEmpresa[]>`
          select e.nombre, e.nif, e.calle, e.numero, e.codigo_postal, e.municipio
            from estook.local l join estook.empresa e on e.id = l.empresa_id
           where l.id = ${localId}::uuid
        `;
  return filas[0] ?? null;
}

/**
 * **Quién vende** (LGDCU, art. 97.1 b, y Ley 34/2002, art. 10): la empresa del local, su NIF y su dirección.
 * Los mismos que salen en sus tickets. Ya dentro del sistema.
 */
export async function quienVendeEnElLocal(
  contexto: Contexto,
  localId: string,
): Promise<QuienVende> {
  const [l] = await contexto.sql<
    {
      local: string;
      telefono: string | null;
      correo: string | null;
      suya: string | null;
    }[]
  >`
    select l.nombre as local, coalesce(l.telefono, l.google_telefono) as telefono,
           to_jsonb(l) ->> 'correo_para_clientes' as correo,
           nullif(concat_ws(', ', l.direccion, nullif(concat_ws(' ', l.codigo_postal, l.poblacion), '')), '')
             as suya
      from estook.local l
     where l.id = ${localId}::uuid
  `;
  const e = await laEmpresaQueVende(contexto, localId);
  return {
    nombre: e?.nombre ?? l?.local ?? '',
    nif: e?.nif ?? null,
    direccion:
      e === null
        ? (l?.suya ?? null)
        : `${`${e.calle} ${e.numero}`.trim()}, ${e.codigo_postal} ${e.municipio}`
            .replace(/\s+/g, ' ')
            .trim(),
    telefono: l?.telefono == null ? null : elTelefonoParaLeer(l.telefono),
    correo: l?.correo ?? null,
  };
}

export function quienVendeEnUnaLinea(v: QuienVende): string {
  return [v.nombre, v.nif, v.direccion, v.telefono, v.correo]
    .filter((x) => x !== null && x !== '')
    .join(' · ');
}
