import {
  leerElLogoDelTicket,
  type ElLogoDelTicket,
  type SitioDelLogo,
  type TamanoDelLogo,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';

/**
 * **El logo del local en el ticket** (0280, migración 0220). Lo guarda Ajustes, con sus puntos ya hechos, y lo
 * baja la caja con su cola. **Ningún ticket lo lee al cobrar.**
 */
export interface ElLogoGuardado {
  readonly puesto: boolean;
  readonly tamano: TamanoDelLogo;
  readonly sitio: SitioDelLogo;
  /** Si el local ha cambiado su logo después de guardarlo aquí. */
  readonly esElDeAntes: boolean;
  /** Si el local tiene logo. */
  readonly hayLogo: boolean;
  /** Si alguna vez se guardó, con él o sin él. */
  readonly yaElegido: boolean;
}

/** Sin la 0220 no hay dónde mirarlo (lección 225). */
export async function hayLogoDelTicket(contexto: Contexto): Promise<boolean> {
  const [fila] = await contexto.sql<{ hay: boolean }[]>`
    select to_regclass('estook.logo_del_ticket') is not null as hay
  `;
  return fila?.hay === true;
}

/** Cómo está puesto en este local. Nulo sin la 0220. */
export async function elLogoGuardado(
  contexto: Contexto,
  localId: string,
): Promise<ElLogoGuardado | null> {
  if (!(await hayLogoDelTicket(contexto))) return null;
  const [fila] = await contexto.sql<
    {
      puesto: boolean;
      tamano: TamanoDelLogo;
      sitio: SitioDelLogo;
      es_el_de_antes: boolean;
      hay_logo: boolean;
      ya_elegido: boolean;
    }[]
  >`
    select coalesce(t.puesto, false) and l.logo_clave is not null as puesto,
           coalesce(t.tamano, 'mediano') as tamano, coalesce(t.sitio, 'arriba') as sitio,
           coalesce(t.puesto, false) and t.de_logo is distinct from l.logo_clave as es_el_de_antes,
           l.logo_clave is not null as hay_logo, t.local_id is not null as ya_elegido
      from estook.local l
      left join estook.logo_del_ticket t on t.local_id = l.id
     where l.id = ${localId}::uuid
  `;
  if (fila === undefined) return null;
  return {
    puesto: fila.puesto,
    tamano: fila.tamano,
    sitio: fila.sitio,
    esElDeAntes: fila.es_el_de_antes && fila.hay_logo,
    hayLogo: fila.hay_logo,
    yaElegido: fila.ya_elegido,
  };
}

/** Lo que baja la caja: el logo con su versión; sin logo, que no hay. */
export type ElLogoParaLaCaja =
  | { readonly version: string; readonly logo: ElLogoDelTicket }
  | { readonly version: null; readonly logo: null };

/**
 * **El logo para la caja, solo si ha cambiado**: dice qué versión tiene y, si es la de ahora, no viaja nada.
 * Indefinido es «el que tienes vale». Sin la 0220 falla, y quien llama sigue sin logo.
 */
export async function elLogoParaLaCaja(
  contexto: Contexto,
  localId: string,
  laQueTiene: string | null,
): Promise<ElLogoParaLaCaja | undefined> {
  const [fila] = await contexto.sql<
    { version: string; sitio: string; para_80: unknown; para_58: unknown }[]
  >`
    select t.version::text as version, t.sitio,
           case when t.version::text is distinct from ${laQueTiene} then t.para_80 end as para_80,
           case when t.version::text is distinct from ${laQueTiene} then t.para_58 end as para_58
      from estook.logo_del_ticket t
      join estook.local l on l.id = t.local_id
     where t.local_id = ${localId}::uuid and t.puesto and l.logo_clave is not null
  `;
  if (fila === undefined) return laQueTiene === null ? undefined : { version: null, logo: null };
  if (fila.version === laQueTiene) return undefined;
  const logo = leerElLogoDelTicket({
    sitio: fila.sitio,
    para80: fila.para_80,
    para58: fila.para_58,
  });
  return logo === null ? undefined : { version: fila.version, logo };
}
