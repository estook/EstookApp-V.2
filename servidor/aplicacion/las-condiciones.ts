import { VERSION_DE_LAS_CONDICIONES } from '@estook/dominio';
import type { CorreoParaMandar } from '../infraestructura/correo.ts';
import type { Contexto } from './contrato.ts';

/**
 * **Quién ha aceptado las condiciones** (0278, migración 0219): al crear la cuenta, al unirse al equipo y al
 * cambiar. Aceptarlas no abre ni cierra nada: mientras no se acepten, se sigue trabajando igual.
 */

/** Dónde se aceptaron. Al unirse, cada uno por sí mismo; las otras dos, por la empresa. */
export type DondeSeAcepta = 'al_crear' | 'al_unirse' | 'al_cambiar';

/** Sin la 0219 no hay dónde apuntarlo, y no se pregunta (lección 225). */
async function hayDondeApuntarlo(contexto: Contexto): Promise<boolean> {
  const [fila] = await contexto.sql<{ hay: boolean }[]>`
    select to_regclass('estook.condiciones_aceptadas') is not null as hay
  `;
  return fila?.hay === true;
}

/** Apunta que quien pregunta acepta las de ahora. Repetirlo no deja dos. */
export async function apuntarQueLasAcepta(
  contexto: Contexto,
  personaId: string,
  organizacionId: string | null,
  donde: DondeSeAcepta,
): Promise<void> {
  if (!(await hayDondeApuntarlo(contexto))) return;
  await contexto.sql`
    insert into estook.condiciones_aceptadas (persona_id, organizacion_id, version, donde, aceptadas_en)
    values (${personaId}::uuid, ${organizacionId}::uuid, ${VERSION_DE_LAS_CONDICIONES}, ${donde},
            ${contexto.ahora.toISOString()}::timestamptz)
    on conflict do nothing
  `;
}

/** Lo que le falta por aceptar a quien entra. */
export interface LoQueFaltaPorAceptar {
  /** Es del equipo y entra por primera vez: la pantalla con la frase. Una vez por persona. */
  readonly alUnirse: boolean;
  /** Lleva la cuenta y las condiciones han cambiado: una línea en su Panel. */
  readonly porLaCuenta: boolean;
}

export const NADA_POR_ACEPTAR: LoQueFaltaPorAceptar = { alUnirse: false, porLaCuenta: false };

/**
 * A quien lleva la cuenta se lo dice la línea de su Panel; a los demás, la pantalla de la primera vez. **Nunca las
 * dos**: quien acepta por la empresa ya ha aceptado él.
 */
export async function loQueFaltaPorAceptar(
  contexto: Contexto,
  personaId: string,
  organizacionId: string,
  llevaLaCuenta: boolean,
): Promise<LoQueFaltaPorAceptar> {
  if (!(await hayDondeApuntarlo(contexto))) return NADA_POR_ACEPTAR;
  const [fila] = await contexto.sql<{ alguna_vez: boolean; la_empresa: boolean }[]>`
    select exists (
             select 1 from estook.condiciones_aceptadas where persona_id = ${personaId}::uuid
           ) as alguna_vez,
           exists (
             select 1 from estook.condiciones_aceptadas
              where organizacion_id = ${organizacionId}::uuid and version = ${VERSION_DE_LAS_CONDICIONES}
           ) as la_empresa
  `;
  const porLaCuenta = llevaLaCuenta && fila?.la_empresa !== true;
  return { alUnirse: !porLaCuenta && fila?.alguna_vez !== true, porLaCuenta };
}

// ── Los correos que salen después ────────────────────────────────────────────

/**
 * Lo que una petición deja por mandar: la bienvenida de la cuenta nueva (0278) y el aviso de que hay otro
 * propietario (0284). **Sale con todo guardado y la respuesta ya dada**: si Resend no contesta, lo hecho está hecho
 * y nadie ha esperado.
 */
const paraDespues = new Map<string, CorreoParaMandar[]>();

export function mandarDespues(correlacionId: string, ...correos: CorreoParaMandar[]): void {
  paraDespues.set(correlacionId, [...(paraDespues.get(correlacionId) ?? []), ...correos]);
}

/** Los que ha dejado esta petición. Pregunta y olvida, se haya guardado o no. */
export function losDeDespues(correlacionId: string): readonly CorreoParaMandar[] {
  const correos = paraDespues.get(correlacionId) ?? [];
  paraDespues.delete(correlacionId);
  return correos;
}
