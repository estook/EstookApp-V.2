import type { Contexto } from './contrato.ts';
import { apuntarQueElCorreoNoSale } from './correo-que-no-sale.ts';
import { correoDeOtraEmpresa } from './correos.ts';

/**
 * Dar acceso a quien **ya tenía su cuenta** de Estook por otra empresa (0221).
 *
 * · Si su contraseña la puso esa otra empresa, deja de valer: quien la sabía entraría aquí. La persona
 *   recibe un correo que se lo dice y pone la suya con «He olvidado mi contraseña».
 * · Hasta que entre en esta empresa, aquí se ve el nombre que se escribió al invitarla, sin su foto.
 */

/** La API va antes que la migración (lección 225). */
async function hayDondeApuntarlo(contexto: Contexto): Promise<boolean> {
  const [hay] = await contexto.sql<{ si: boolean }[]>`
    select to_regclass('estook.invitado_con_cuenta') is not null as si
  `;
  return hay?.si === true;
}

/** Después de darle el puesto. A quien no venía de otra empresa no le pasa nada. */
export async function entraEnOtraEmpresa(
  contexto: Contexto,
  quien: {
    readonly personaId: string;
    readonly organizacionId: string;
    readonly nombre: string;
    readonly apellidos: string | null;
    readonly correo: string | null;
  },
): Promise<void> {
  if (!(await hayDondeApuntarlo(contexto))) return;
  const [dice] = await contexto.sql<{ la_quita: boolean }[]>`
    select estook.entra_en_otra_empresa(
      ${quien.personaId}::uuid, ${quien.organizacionId}::uuid, ${quien.nombre}, ${quien.apellidos}
    ) as la_quita
  `;
  if (dice?.la_quita !== true || quien.correo === null || contexto.correo === null) return;
  try {
    await contexto.correo.mandar(correoDeOtraEmpresa(quien.correo));
  } catch (fallo) {
    // El acceso ya está dado: que el correo no salga no lo deshace.
    await apuntarQueElCorreoNoSale(contexto, fallo);
  }
}

/** De quienes ve quien pregunta, quién no ha entrado todavía en su empresa, y cómo se escribió. */
export async function losQueNoHanEntrado(
  contexto: Contexto,
): Promise<ReadonlyMap<string, { readonly nombre: string; readonly apellidos: string | null }>> {
  if (!(await hayDondeApuntarlo(contexto))) return new Map();
  const filas = await contexto.sql<
    { persona_id: string; nombre: string; apellidos: string | null }[]
  >`select persona_id::text as persona_id, nombre, apellidos from estook.sin_entrar_aqui()`;
  return new Map(
    filas.map((f) => [f.persona_id, { nombre: f.nombre, apellidos: f.apellidos }] as const),
  );
}

/** La fila de una persona, con su nombre como se escribió y sin foto si aún no ha entrado aquí. */
export function comoSeLaVe<
  T extends {
    readonly nombre: string;
    readonly apellidos: string | null;
    foto_clave: string | null;
  },
>(
  fila: T,
  personaId: string,
  sinEntrar: ReadonlyMap<string, { readonly nombre: string; readonly apellidos: string | null }>,
): T {
  const escrita = sinEntrar.get(personaId);
  return escrita === undefined ? fila : { ...fila, ...escrita, foto_clave: null };
}

/** Si quien pregunta le puede cambiar la foto: la suya, o la de quien trabaja solo ahí y por debajo. */
export async function puedeCambiarleLaFoto(
  contexto: Contexto,
  personaId: string,
): Promise<boolean> {
  const [hay] = await contexto.sql<{ si: boolean }[]>`
    select to_regprocedure('estook.puede_cambiarle_la_foto(uuid)') is not null as si
  `;
  // Sin la migración, como hasta ahora: lo deciden las políticas de `estook.persona`.
  if (hay?.si !== true) return true;
  const [puede] = await contexto.sql<{ si: boolean }[]>`
    select estook.puede_cambiarle_la_foto(${personaId}::uuid) as si
  `;
  return puede?.si === true;
}
