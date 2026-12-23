import { afterAll, beforeAll, expect, it } from 'vitest';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * **Nadie saca el PIN, ni entra en la cuenta, de quien manda igual o más** (0209; la regla, 0034).
 *
 * Darle un PIN nuevo o una contraseña a alguien ya miraba quién manda más. Invitarle con su correo de
 * siempre, traerle en un fichero o ponerle el correo que no tenía acababan en lo mismo sin mirarlo.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string; // gerente de Bar Centro
let barCentro: string;
let organizacion: string;

const ELENA = 'elena@ejemplo.estook.com';
const MARCOS = 'marcos@ejemplo.estook.com'; // cocinero de Bar Centro

const q = async (t: string, p: unknown[] = []) =>
  (await base.bd.query<Record<string, unknown>>(t, p)).rows;

const suPin = async (correo: string) =>
  (
    await q(
      `select x.huella from estook.pin x join estook.persona p on p.id = x.persona_id
        where p.correo = $1 and x.local_id = $2`,
      [correo, barCentro],
    )
  )[0]?.['huella'];

async function unGerenteSinCorreo(nombre: string): Promise<string> {
  const [persona] = await q(
    `insert into estook.persona (nombre) values ($1) returning id::text as id`,
    [nombre],
  );
  await q(
    `insert into estook.membresia (persona_id, organizacion_id, local_id, alcance, rol)
     values ($1, $2, $3, 'local', 'gerente')`,
    [persona?.['id'], organizacion, barCentro],
  );
  return String(persona?.['id']);
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
  barCentro = await base.localPorCodigo('bar-centro');
  const [org] = await q(`select organizacion_id::text as id from estook.local where id = $1`, [
    barCentro,
  ]);
  organizacion = String(org?.['id']);
  // Elena es la dueña de Bar Centro: manda más que Rosa.
  await q(
    `insert into estook.membresia (persona_id, organizacion_id, alcance, rol)
     select id, $1, 'organizacion', 'direccion' from estook.persona where correo = $2`,
    [organizacion, ELENA],
  );
  rosa = await api.entrar('rosa@ejemplo.estook.com');
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

const invitar = (correo: string, rol = 'camarero') =>
  api.ejecutar(rosa, 'invitar_persona', {
    correo,
    nombre: 'Quien sea',
    rol,
    local_id: barCentro,
    organizacion_id: organizacion,
  });

async function importar(lineas: readonly string[]) {
  const propuesta = losDatos<{ importacionId: string }>(
    await api.ejecutar(rosa, 'proponer_importacion', {
      destino: 'equipo',
      nombre_del_fichero: 'equipo.csv',
      contenido: ['nombre,correo,rol', ...lineas].join('\n'),
    }),
  );
  return losDatos<{ filas: { correo: string; estado: string; pin: string | null }[] }>(
    await api.ejecutar(rosa, 'confirmar_importacion', {
      importacion_id: propuesta.importacionId,
      mapeo: ['nombre', 'correo', 'rol'].map((c) => ({ campo: c, columna: c })),
    }),
  ).filas;
}

it('invitar a la dueña con otro puesto no le cambia el PIN ni lo enseña', async () => {
  const antes = await suPin(ELENA);
  expect(elFallo(await invitar(ELENA))).toBe('sin_permiso');
  expect(await suPin(ELENA)).toBe(antes);
});

it('traerla en un fichero, tampoco, y los demás del fichero entran', async () => {
  const antes = await suPin(ELENA);
  const filas = await importar([
    `Elena,${ELENA},camarero`,
    'Nuevo,nuevo-del-fichero@correo-de-prueba.com,camarero',
  ]);
  expect(filas[0]).toMatchObject({ estado: 'se_salta', pin: null });
  expect(await suPin(ELENA)).toBe(antes);
  expect(filas[1]?.estado).toBe('entra');
});

it('un fichero no da un puesto como el tuyo o mayor, igual que al invitar a mano', async () => {
  const filas = await importar(['Otra,otra-gerente@correo-de-prueba.com,gerente']);
  expect(filas[0]).toMatchObject({ estado: 'se_salta', pin: null });
});

it('ponerle el correo a otro gerente, no; a quien está por debajo, sí', async () => {
  const igual = await unGerenteSinCorreo('Olga');
  expect(
    elFallo(
      await api.ejecutar(rosa, 'poner_correo', {
        persona_id: igual,
        correo: 'olga@correo-de-prueba.com',
      }),
    ),
  ).toBe('sin_permiso');

  const { personaId } = losDatos<{ personaId: string }>(
    await api.ejecutar(rosa, 'invitar_persona', {
      nombre: 'Un extra',
      rol: 'camarero',
      local_id: barCentro,
      organizacion_id: organizacion,
    }),
  );
  const puesto = await api.ejecutar(rosa, 'poner_correo', {
    persona_id: personaId,
    correo: 'un-extra@correo-de-prueba.com',
  });
  expect(puesto.estado, JSON.stringify(puesto)).toBe('ok');
});

it('a quien está por debajo se le sigue dando otro puesto, con su PIN', async () => {
  const invitado = losDatos<{ pin: string | null; yaExistia: boolean }>(
    await invitar(MARCOS, 'camarero'),
  );
  expect(invitado.yaExistia).toBe(true);
  expect(invitado.pin).toMatch(/^\d{6}$/);
});
