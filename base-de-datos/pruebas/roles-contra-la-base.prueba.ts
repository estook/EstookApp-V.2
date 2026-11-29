import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * **Roles dice lo mismo que la base** (la Auditoría 3, mejora 10; Richi, 27-nov: «sí»).
 *
 * Hasta ahora, el maestro de Roles y la matriz de permisos de la base se comparaban a mano, y la Auditoría 3
 * encontró que no decían lo mismo en varios sitios. Esta prueba **lee la tabla 1.12 del maestro** («Sala,
 * cocina, cobro y facturas») y, en cada fila que nombra su permiso (`accion.cobrar`…), mira lo que dice
 * para el camarero, el jefe de sala y el gerente:
 *
 *   · «Sí…»  → la base se lo da de fábrica (`permiso_de_rol`), al menos para ver
 *   · «No…»  → la base no le deja cambiarlo
 *
 * Lo que no empieza por «Sí» ni por «No» («Hoy y ayer…», «Solo si la dirección se la da») depende de algo
 * más que el rol, y no se mira aquí. Cambiar la tabla del maestro sin cambiar la base, o al revés, pone
 * esto en rojo: como con las apps de la tabla B5 del Plan.
 */
let base: BaseDePrueba;

const ROLES = fileURLToPath(
  new URL('../../docs/maestros/Estook-Roles-y-Administracion.md', import.meta.url),
);
const COLUMNAS: Record<string, string> = {
  Camarero: 'camarero',
  'Jefe de sala': 'jefe_de_sala',
  Gerente: 'gerente',
};

interface LoQueDiceRoles {
  readonly accion: string;
  readonly permiso: string;
  readonly rol: string;
  readonly dice: 'si' | 'no';
}

function laTabla112(): LoQueDiceRoles[] {
  const texto = readFileSync(ROLES, 'utf8');
  const desde = texto.indexOf('## 1.12');
  const hasta = texto.indexOf('\n## ', desde + 1);
  const lineas = texto
    .slice(desde, hasta)
    .split('\n')
    .filter((l) => l.startsWith('|'));
  const celdas = (l: string) =>
    l
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim());
  const cabecera = celdas(lineas[0] ?? '');
  const salida: LoQueDiceRoles[] = [];
  for (const linea of lineas.slice(2)) {
    const fila = celdas(linea);
    const accion = fila[0] ?? '';
    const permiso = /`((?:accion|dato|app)\.[a-z_]+)`/.exec(accion)?.[1];
    if (permiso === undefined) continue;
    for (const [columna, rol] of Object.entries(COLUMNAS)) {
      const celda = (fila[cabecera.indexOf(columna)] ?? '').replace(/\*/g, '');
      const dice = /^Sí\b/.test(celda) ? 'si' : /^No\b/.test(celda) ? 'no' : null;
      if (dice !== null) salida.push({ accion, permiso, rol, dice });
    }
  }
  return salida;
}

beforeAll(async () => {
  base = await levantarBase();
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

it('la tabla 1.12 se lee: tiene sus filas con permiso', () => {
  const tabla = laTabla112();
  // Sin esto, un cambio en la forma de la tabla dejaría la de abajo en verde sin mirar nada.
  expect(new Set(tabla.map((t) => t.permiso)).size).toBeGreaterThanOrEqual(8);
  expect(tabla).toContainEqual(
    expect.objectContaining({ permiso: 'accion.devolver', rol: 'camarero', dice: 'no' }),
  );
});

it('lo que dice Roles para camarero, jefe de sala y gerente es lo que da la base', async () => {
  const matriz = await base.bd.query<{ rol: string; permiso: string; nivel: string }>(
    `select rol, permiso, nivel::text as nivel from estook.permiso_de_rol`,
  );
  const nivelDe = (rol: string, permiso: string) =>
    matriz.rows.find((m) => m.rol === rol && m.permiso === permiso)?.nivel ?? 'sin_acceso';
  const noCuadra = laTabla112()
    .map((t) => ({ ...t, nivel: nivelDe(t.rol, t.permiso) }))
    .filter((t) => (t.dice === 'si' ? t.nivel === 'sin_acceso' : t.nivel === 'ver_y_editar'))
    .map(
      (t) =>
        `${t.rol} · ${t.permiso}: Roles dice «${t.dice === 'si' ? 'Sí' : 'No'}» y la base, «${t.nivel}» (${t.accion.slice(0, 60)})`,
    );
  expect(noCuadra).toEqual([]);
});
