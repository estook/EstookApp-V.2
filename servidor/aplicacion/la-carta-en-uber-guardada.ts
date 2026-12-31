import {
  LA_REGLA_DE_SERIE,
  REDONDEOS_EN_LA_PLATAFORMA,
  elHorarioEsValido,
  type HorarioDeLaSemana,
  type LaReglaDelPrecio,
  type RedondeoEnLaPlataforma,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **Lo guardado de la carta en Uber** (la 0192), solo lo que se lee: si la base tiene la 0168, la
 * regla y el horario de la carta, y si lo agotado ya va solo a Uber. Aparte de `la-carta-en-uber.ts`
 * porque lo leen Escandallos y los agotados, que `mi-carta.ts` ya usa: desde aquí no se cierra el
 * círculo de importaciones (`pnpm dependencias`, regla «sin-ciclos»).
 */

export const CANAL_DE_UBER = 'uber_eats';

/** Si la API ya tiene la 0168 en la base. */
export async function hayCartaEnUberEnLaBase(contexto: Contexto): Promise<boolean> {
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.plato_en_plataforma') is not null as si
  `;
  return fila?.si === true;
}

// ── La carta del local en Uber ────────────────────────────────────────────────

export interface LaCartaEnUberGuardada {
  readonly regla: LaReglaDelPrecio;
  readonly horarioDeGoogle: boolean;
  readonly horario: HorarioDeLaSemana | null;
  readonly empezadaEn: string | null;
  readonly empezadaDe: 'plataforma' | 'cero' | null;
  readonly subidaEn: string | null;
  readonly subidaPor: string | null;
  /** El horario tal como se subió la última vez. */
  readonly horarioSubido: HorarioDeLaSemana | null;
}

const SIN_GUARDAR: LaCartaEnUberGuardada = {
  regla: LA_REGLA_DE_SERIE,
  horarioDeGoogle: true,
  horario: null,
  empezadaEn: null,
  empezadaDe: null,
  subidaEn: null,
  subidaPor: null,
  horarioSubido: null,
};

export function comoRedondeo(valor: number): RedondeoEnLaPlataforma {
  return (REDONDEOS_EN_LA_PLATAFORMA as readonly number[]).includes(valor)
    ? (valor as RedondeoEnLaPlataforma)
    : 10;
}

export function comoHorario(valor: unknown): HorarioDeLaSemana | null {
  if (!Array.isArray(valor)) return null;
  const horario = valor as HorarioDeLaSemana;
  try {
    return elHorarioEsValido(horario) ? horario : null;
  } catch {
    return null;
  }
}

/** Lo guardado de la carta en Uber, o lo de serie. Como el sistema: la tabla la escribe la API. */
export async function laCartaEnUberGuardada(
  contexto: Contexto,
  localId: string,
): Promise<LaCartaEnUberGuardada> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        subida_porcentaje: string;
        redondeo_centimos: number;
        horario_de_google: boolean;
        horario: unknown;
        empezada_en: string | null;
        empezada_de: 'plataforma' | 'cero' | null;
        subida_en: string | null;
        subida_por: string | null;
        lo_subido: { horario?: unknown } | null;
      }[]
    >`
      select c.subida_porcentaje::text as subida_porcentaje, c.redondeo_centimos::int as redondeo_centimos,
             c.horario_de_google, c.horario,
             to_char(c.empezada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as empezada_en,
             c.empezada_de,
             to_char(c.subida_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as subida_en,
             p.nombre as subida_por, c.lo_subido
        from estook.carta_en_plataforma c
        left join estook.persona p on p.id = c.subida_por
       where c.local_id = ${localId}::uuid and c.canal = ${CANAL_DE_UBER}
    `,
  );
  const f = filas[0];
  if (f === undefined) return SIN_GUARDAR;
  return {
    regla: { porcentaje: Number(f.subida_porcentaje), redondeo: comoRedondeo(f.redondeo_centimos) },
    horarioDeGoogle: f.horario_de_google,
    horario: comoHorario(f.horario),
    empezadaEn: f.empezada_en,
    empezadaDe: f.empezada_de,
    subidaEn: f.subida_en,
    subidaPor: f.subida_por,
    horarioSubido: comoHorario(f.lo_subido?.horario),
  };
}

/** Si lo agotado de este local ya va solo a Uber (la carta subida por Estook). */
export async function loAgotadoVaSoloAUber(contexto: Contexto, localId: string): Promise<boolean> {
  if ((contexto.uber ?? null) === null || !(await hayCartaEnUberEnLaBase(contexto))) return false;
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ si: boolean }[]>`
      select exists (
        select 1 from estook.carta_en_plataforma
         where local_id = ${localId}::uuid and canal = ${CANAL_DE_UBER} and subida_en is not null
      ) as si
    `,
  );
  return filas[0]?.si === true;
}
