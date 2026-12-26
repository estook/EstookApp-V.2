import { afterAll, beforeAll, expect, it } from 'vitest';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **El area manager, solo en los locales que lleva** (Plan, E5, punto 7), en lo que trajeron las entregas del
 * 25-dic: las cifras de cada día (0225) y cerrar Estook en los aparatos de alguien (0226).
 *
 * Ignacio lleva la Zona Norte de Grupo Costa. Luis cocina en ella; Vera es gerente en la Zona Sur.
 *
 * Y lo que encontró al escribirla (la auditoría del 26-dic): **mandar más no basta**. En una cadena, la
 * gerente de un local está por encima del cocinero de otro, y no es su cocinero (`exigirQueSeaDeLosTuyos`).
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let empresa = '';

const IGNACIO = 'ignacio@ejemplo.estook.com';
const VERA = 'vera@ejemplo.estook.com';
const LUIS = 'luis@ejemplo.estook.com';

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
  const { rows } = await base.bd.query<{ id: string }>(
    `select id::text as id from estook.organizacion where codigo = 'grupo-costa'`,
  );
  empresa = rows[0]?.id ?? '';
  await base.bd.query(
    `insert into estook.cifra_del_dia
       (local_id, dia, lineas, cobrado, devuelto, mesas, personas, platos, iva_total, iva_sin, hecha_en)
     select l.id, '2026-12-01', 1, 1000, 0, 1, 2, 1, 1000, 909, now()
       from estook.local l where l.organizacion_id = $1`,
    [empresa],
  );
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

const susCifras = async (correo: string) =>
  base.comoPersona(await base.personaPorCorreo(correo), async () => {
    const { rows } = await base.bd.query<{ codigo: string }>(
      `select l.codigo from estook.cifra_del_dia c join estook.local l on l.id = c.local_id
        order by l.codigo`,
    );
    return rows.map((r) => r.codigo);
  });

it('de las ventas de cada día ve las de su zona, y la gerente, las de su local', async () => {
  expect(await susCifras(IGNACIO)).toEqual(['bar-faro', 'bar-playa', 'bar-puerto']);
  expect(await susCifras(VERA)).toEqual(['bar-ribera']);
});

it('cierra Estook en los aparatos de su zona, y no en los de otra', async () => {
  const cerrarle = async (a: string) =>
    api.ejecutar(await api.entrar(IGNACIO), 'cerrar_en_sus_aparatos', {
      persona_id: await base.personaPorCorreo(a),
      organizacion_id: empresa,
    });
  const deVera = await api.entrar(VERA);
  await api.entrar(LUIS);
  expect(elFallo(await cerrarle(VERA))).toBe('no_existe');
  expect((await api.consultar(deVera, 'quien_soy', {})).estado).toBe('ok');
  expect(losDatos<{ cerradas: number }>(await cerrarle(LUIS)).cerradas).toBe(1);
});

it('la gerente de un local no pone el sueldo ni cierra Estook a quien trabaja solo en otro', async () => {
  const deLuis = await api.entrar(LUIS);
  const luis = await base.personaPorCorreo(LUIS);
  const sueldos = async () =>
    (
      await base.bd.query(
        `select id, importe_centimos from estook.retribucion where persona_id = $1`,
        [luis],
      )
    ).rows;
  const antes = await sueldos();
  const sueldo = { forma: 'por_hora', importe_centimos: 100 };

  const deVera = await api.entrar(VERA);
  for (const local_id of [undefined, await base.localPorCodigo('bar-ribera')])
    expect(
      elFallo(
        await api.ejecutar(deVera, 'poner_retribucion', { persona_id: luis, ...sueldo, local_id }),
      ),
    ).toBe('no_existe');
  expect(
    elFallo(
      await api.ejecutar(deVera, 'cerrar_en_sus_aparatos', {
        persona_id: luis,
        organizacion_id: empresa,
      }),
    ),
  ).toBe('no_existe');

  expect(await sueldos()).toEqual(antes);
  expect((await api.consultar(deLuis, 'quien_soy', {})).estado).toBe('ok');
});
