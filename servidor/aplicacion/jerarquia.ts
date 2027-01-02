import { ALCANCE_DEL_ROL, type Rol } from '@estook/dominio';
import type { Permiso } from '@estook/permisos';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';

/**
 * Quién manda sobre quién (M7, repaso).
 *
 * «Que los gerentes, o gente del mismo nivel, no se puedan echar ni retirar el
 *  acceso entre ellos.» La regla es la que ya tenía la retribución desde M6½, y
 * aquí vive en un sitio para que la usen todas las puertas de la gestión de
 * personas: **solo se toca a quien está por debajo de ti**.
 *
 * El número es `rol.amplitud`, que la base tiene desde M1 para ordenar los doce
 * roles: dirección 100, gerente 70, jefe de cocina 50, cocinero 30… Se compara el
 * rol más alto de cada uno **dentro de la misma organización**, que es donde una
 * jerarquía significa algo.
 *
 * ── Y la única excepción, que es a propósito ─────────────────────────────────
 *
 * **Dirección puede con dirección.** Si dos socios llevan el negocio y uno se va,
 * alguien tiene que poder retirarle el acceso, y por encima de dirección no hay
 * nadie. Lo que protege de quedarse sin nadie es el guardián de siempre —«no se
 * va el último que puede administrar»—, no esta regla.
 */

export const AMPLITUD_DE_DIRECCION = 100;

type Sql = Contexto['sql'];

/**
 * El rol más alto de alguien en una organización, con sus puestos vivos. 0 si ninguno.
 *
 * **Lo dice la base, con la única regla de quién manda más que quién** (`estook.su_amplitud`, 0143; la
 * Auditoría 3, mejora 1): la misma que usa la ficha (`manda_mas_que`). Antes se contaba aquí, y el
 * sueldo lo contaba otra vez a su manera, con los puestos caducados dentro.
 */
export async function suAmplitud(
  sql: Sql,
  organizacionId: string,
  personaId: string,
): Promise<number> {
  const filas = await sql<{ amplitud: number | null }[]>`
    select estook.su_amplitud(${personaId}::uuid, ${organizacionId}::uuid) as amplitud
  `;
  return filas[0]?.amplitud ?? 0;
}

/** Si quien actúa está por encima de la otra persona. Uno mismo no está por encima de sí. */
export function estaPorEncima(mia: number, suya: number): boolean {
  return mia >= AMPLITUD_DE_DIRECCION || mia > suya;
}

/**
 * Para aquí si la otra persona está a tu nivel o por encima.
 *
 * `que` es lo que se iba a hacer, para decirlo en la frase: «Retirar el acceso a
 * alguien de tu nivel lo hace quien está por encima de los dos».
 */
export async function exigirQueMandeMas(
  sql: Sql,
  organizacionId: string,
  yoId: string,
  otraId: string,
  que: string,
): Promise<void> {
  if (yoId === otraId) {
    throw new FalloDeAplicacion('sin_permiso', {
      porque: `${que} a ti mismo no se puede desde aquí. Lo hace quien está por encima de ti.`,
    });
  }
  const mia = await suAmplitud(sql, organizacionId, yoId);
  const suya = await suAmplitud(sql, organizacionId, otraId);
  if (!estaPorEncima(mia, suya)) {
    throw new FalloDeAplicacion('sin_permiso', {
      porque: `${que} a alguien de tu mismo nivel, o de más arriba, lo hace quien está por encima de los dos.`,
    });
  }
}

/**
 * Para aquí si esa persona **no trabaja en ningún local donde tú tienes ese permiso** (0228). Mandar más no
 * basta: en una cadena, quien lleva un local está por encima del cocinero de otro, y no es su cocinero.
 * Es la misma cuenta que hace la base al poner una contraseña (`poner_credencial`).
 *
 * Cuentan también los puestos ya acabados: a quien se fue el mes pasado aún se le corrige lo suyo.
 */
export async function exigirQueSeaDeLosTuyos(
  sql: Sql,
  organizacionId: string,
  otraId: string,
  permiso: Permiso,
): Promise<void> {
  const filas = await sql<{ si: boolean }[]>`
    select exists (
      select 1
        from estook.membresia m
        join estook.local l
          on l.organizacion_id = m.organizacion_id
         and (m.alcance = 'organizacion'
              or (m.alcance = 'area' and l.area_id = m.area_id)
              or (m.alcance = 'local' and l.id = m.local_id))
       where m.persona_id = ${otraId}::uuid
         and m.organizacion_id = ${organizacionId}::uuid
         and estook.puede_editar(${permiso}, l.id)
    ) as si
  `;
  if (filas[0]?.si !== true) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Esa persona no trabaja en ningún local de los que llevas.',
    });
  }
}

/**
 * Para aquí si el rol que se va a dar es el tuyo o está por encima.
 *
 * **El tuyo tampoco**, y es lo que hace que la regla cierre: si un gerente
 * pudiera nombrar a otro gerente, crearía a alguien a quien después no puede ni
 * darle la contraseña ni retirarle el acceso. A alguien de tu nivel lo nombra, lo
 * gestiona y lo echa quien está por encima de los dos (0034).
 */
export async function exigirQueNoDeMasDeLoQueTiene(
  sql: Sql,
  organizacionId: string,
  yoId: string,
  rol: string,
): Promise<void> {
  const filas = await sql<{ amplitud: number; nombre: string }[]>`
    select amplitud::int as amplitud, nombre from estook.rol where codigo = ${rol}
  `;
  const suyo = filas[0];
  if (suyo === undefined) throw new FalloDeAplicacion('no_existe');
  const mia = await suAmplitud(sql, organizacionId, yoId);
  if (!estaPorEncima(mia, suyo.amplitud)) {
    throw new FalloDeAplicacion('sin_permiso', {
      porque: `No puedes dar el rol de ${suyo.nombre.toLowerCase()}: es el tuyo o está por encima. Lo da quien está por encima de los dos.`,
    });
  }
  if (rol === 'gestoria' && !(await llevaElDinero(sql, organizacionId, yoId))) {
    throw new FalloDeAplicacion('sin_permiso', {
      porque:
        'La gestoría ve los tickets, las facturas y el trimestre: la invita quien lleva el plan y la facturación.',
    });
  }
}

/**
 * Si lleva el plan y la facturación de la empresa. **La gestoría la da quien la tiene** (0284): va la última en la
 * lista de quién manda, pero ve las ventas y las facturas de todos los locales, y recursos humanos, que no las ve,
 * podía darle ese puesto a otro correo suyo.
 */
async function llevaElDinero(sql: Sql, organizacionId: string, yoId: string): Promise<boolean> {
  const filas = await sql<{ si: boolean }[]>`
    select estook.nivel_de_permiso_en_organizacion(
             ${yoId}::uuid, ${organizacionId}::uuid, 'dato.facturacion') = 'ver_y_editar' as si
  `;
  return filas[0]?.si === true;
}

/** Los roles que alguien puede dar en una organización: los que quedan por debajo del suyo. */
export async function rolesQuePuedeDar(
  sql: Sql,
  organizacionId: string,
  yoId: string,
): Promise<readonly string[]> {
  const mia = await suAmplitud(sql, organizacionId, yoId);
  const filas = await sql<{ codigo: string; amplitud: number }[]>`
    select codigo, amplitud::int as amplitud from estook.rol order by amplitud desc
  `;
  // Los puestos de toda la organización o de un área, solo quien es de toda ella (la Auditoría 3, 0137):
  // lo dice la base, con la misma función que su política de `membresia`.
  const [suya] = await sql<{ es: boolean }[]>`
    select estook.es_de_toda_la_organizacion(${organizacionId}::uuid) as es
  `;
  const deTodaElla = suya?.es === true;
  const conGestoria = deTodaElla && (await llevaElDinero(sql, organizacionId, yoId));
  return filas
    .filter((r) => estaPorEncima(mia, r.amplitud))
    .filter((r) => r.codigo !== 'gestoria' || conGestoria)
    .filter((r) => deTodaElla || ALCANCE_DEL_ROL[r.codigo as Rol] === 'local')
    .map((r) => r.codigo);
}
