import { afterAll, beforeAll, expect, it } from 'vitest';
import { elFallo, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * **La cuenta es de la persona, no de la empresa que la invita** (la auditoría a fondo, parte 2).
 *
 * Una misma persona puede trabajar en dos empresas con una sola cuenta. Quien la lleva en una puede
 * gestionar **su acceso a esa empresa**, y nada más: lo que vale en todas —su contraseña y su correo—
 * solo lo cambia ella en cuanto pertenece a otra.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;

const ELENA = 'elena@ejemplo.estook.com'; // dirección de Grupo Costa
const SARA = 'sara@ejemplo.estook.com'; // camarera de Bar Centro, de otra empresa
const NUEVA = 'una frase que pone otra persona';

const q = async (t: string, p: unknown[] = []) =>
  (await base.bd.query<Record<string, unknown>>(t, p)).rows;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

it('a quien también trabaja en otra empresa no se le cambia la contraseña', async () => {
  const sara = await base.personaPorCorreo(SARA);
  const barPuerto = await base.localPorCodigo('bar-puerto');
  const [org] = await q(`select organizacion_id::text as id from estook.local where id = $1`, [
    barPuerto,
  ]);
  const suClave = async () =>
    (await q(`select derivada from estook.credencial where persona_id = $1`, [sara]))[0]?.[
      'derivada'
    ];
  const antes = await suClave();

  const elena = await api.entrar(ELENA);
  const invitada = await api.ejecutar(elena, 'invitar_persona', {
    correo: SARA,
    nombre: 'Sara',
    rol: 'camarero',
    local_id: barPuerto,
    organizacion_id: org?.['id'],
  });
  expect(invitada.estado, JSON.stringify(invitada)).toBe('ok');

  const puesta = await api.ejecutar(elena, 'poner_clave_a', {
    persona_id: sara,
    organizacion_id: org?.['id'],
    nueva: NUEVA,
  });
  expect(elFallo(puesta)).toBe('sin_permiso');
  expect(await suClave()).toBe(antes);
});

it('la base también lo niega, sin pasar por el servidor', async () => {
  const sara = await base.personaPorCorreo(SARA);
  const elena = await base.personaPorCorreo(ELENA);
  const [org] = await q(
    `select id::text as id from estook.organizacion where codigo = 'grupo-costa'`,
  );
  await expect(
    base.comoPersona(elena, () =>
      q(`select estook.poner_credencial($1, 'una-huella-cualquiera', $2)`, [sara, org?.['id']]),
    ),
  ).rejects.toMatchObject({ code: '42501' });
});

it('a quien es solo de su empresa, sí se le pone una', async () => {
  const luis = await base.personaPorCorreo('luis@ejemplo.estook.com');
  const [org] = await q(
    `select id::text as id from estook.organizacion where codigo = 'grupo-costa'`,
  );
  const puesta = await api.ejecutar(await api.entrar(ELENA), 'poner_clave_a', {
    persona_id: luis,
    organizacion_id: org?.['id'],
    nueva: NUEVA,
  });
  expect(puesta.estado, JSON.stringify(puesta)).toBe('ok');
});
