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
      nombre: string | null;
      nif: string | null;
      calle: string | null;
      numero: string | null;
      codigo_postal: string | null;
      municipio: string | null;
      suya: string | null;
    }[]
  >`
    select l.nombre as local, coalesce(l.telefono, l.google_telefono) as telefono,
           to_jsonb(l) ->> 'correo_para_clientes' as correo,
           e.nombre, e.nif, e.calle, e.numero, e.codigo_postal, e.municipio,
           nullif(concat_ws(', ', l.direccion, nullif(concat_ws(' ', l.codigo_postal, l.poblacion), '')), '')
             as suya
      from estook.local l left join estook.empresa e on e.id = l.empresa_id
     where l.id = ${localId}::uuid
  `;
  return {
    nombre: l?.nombre ?? l?.local ?? '',
    nif: l?.nif ?? null,
    direccion:
      l?.calle == null
        ? (l?.suya ?? null)
        : `${l.calle} ${l.numero ?? ''}, ${l.codigo_postal ?? ''} ${l.municipio ?? ''}`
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
