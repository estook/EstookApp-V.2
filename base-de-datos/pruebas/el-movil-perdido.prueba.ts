import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { montarUnaCaja } from './un-servicio-de-verdad.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **Cerrar Estook en los aparatos de alguien, sin echarlo** (0226): pierde el móvil con Estook abierto.
 * Hasta ahora había que retirarle el acceso y volver a dárselo.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let empresa: string;

const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro
const SARA = 'sara@ejemplo.estook.com'; // camarera
const MARCOS = 'marcos@ejemplo.estook.com'; // cocinero

const q = async (t: string, p: unknown[] = []) =>
  (await base.bd.query<Record<string, unknown>>(t, p)).rows;

const cerrarle = async (quien: string, a: string, organizacion = empresa) =>
  api.ejecutar(await api.entrar(quien), 'cerrar_en_sus_aparatos', {
    persona_id: await base.personaPorCorreo(a),
    organizacion_id: organizacion,
  });

const abierta = async (token: string) =>
  (await api.consultar(token, 'quien_soy', {})).estado === 'ok';

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifactiDeMentira() });
  const [fila] = await q(
    `select organizacion_id::text as id from estook.local where codigo = 'bar-centro'`,
  );
  empresa = String(fila?.['id']);
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

it('se cierra en todos sus aparatos, y sigue en el equipo con su PIN y su turno en el TPV', async () => {
  const sara = await base.personaPorCorreo(SARA);
  const movil = await api.entrar(SARA);
  const otro = await api.entrar(SARA);
  const deMarcos = await api.entrar(MARCOS);
  const caja = await montarUnaCaja(api, base, { local: 'bar-centro', quien: ROSA, series: 'BC' });
  const enLaCaja = await caja.enLaCaja(SARA);
  await q(
    `insert into estook.movil_suscrito (persona_id, direccion, p256dh, auth)
     values ($1, 'https://ejemplo.test/el-movil-de-sara', repeat('a', 87), repeat('b', 22))`,
    [sara],
  );

  expect(losDatos(await cerrarle(ROSA, SARA))).toMatchObject({ cerradas: 2 });
  expect([await abierta(movil), await abierta(otro)]).toEqual([false, false]);
  // El móvil perdido deja de recibir los avisos, y su PIN ya no abre sin el código del correo.
  expect(await q(`select 1 from estook.movil_suscrito where persona_id = $1`, [sara])).toEqual([]);
  expect(
    await q(`select 1 from estook.aparato_de_confianza where persona_id = $1`, [sara]),
  ).toEqual([]);
  // Lo demás, igual: su puesto, su PIN, el TPV del local y los demás.
  expect(await q(`select 1 as si from estook.pin where persona_id = $1`, [sara])).not.toEqual([]);
  expect((await api.consultar(enLaCaja, 'la_caja', {})).estado).toBe('ok');
  expect(await abierta(deMarcos)).toBe(true);
  expect(await abierta(await api.entrar(SARA))).toBe(true);
});

it('solo quien manda más, en su empresa y con el permiso', async () => {
  const suya = await api.entrar(ROSA);
  // Una camarera no se lo cierra a la gerente ni a un compañero, ni la gerente a sí misma.
  for (const [quien, a] of [
    [SARA, ROSA],
    [SARA, MARCOS],
    [ROSA, ROSA],
  ] as const) {
    expect((await cerrarle(quien, a)).estado, `${quien} a ${a}`).toBe('fallo');
  }
  expect(await abierta(suya)).toBe(true);
  // La gerente de otra empresa, ni con la suya ni con esta.
  const deMarcos = await api.entrar(MARCOS);
  const [otra] = await q(
    `select id::text as id from estook.organizacion where codigo = 'grupo-costa'`,
  );
  for (const org of [empresa, String(otra?.['id'])]) {
    expect((await cerrarle('vera@ejemplo.estook.com', MARCOS, org)).estado).toBe('fallo');
  }
  expect(await abierta(deMarcos)).toBe(true);
});
