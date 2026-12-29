import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { losDatos } from './despachador.ts';
import { montarLasOfertas, type UnMontaje } from './un-montaje-de-ofertas.ts';

/**
 * **La API antes de la 0206** (lección 225): entre desplegarla y migrar, crear la cuenta, pagar, el admin y
 * el reloj siguen como estaban, sin ofertas nuevas.
 */
let m: UnMontaje;
const SECRETO = 'el-reloj-antes-de-las-ofertas';

beforeAll(async () => {
  m = await montarLasOfertas();
  // De la última a la suya.
  for (const una of [
    '0210_la_rentabilidad',
    '0209_el_cliente_que_vuelve',
    '0208_el_contrato_de_la_comision',
    '0207_las_comisiones',
    '0206_las_ofertas',
  ]) {
    await m.base.bd.exec(
      await readFile(new URL(`../migraciones/${una}.revertir.sql`, import.meta.url), 'utf8'),
    );
  }
  await m.comoDuena(
    `insert into plataforma.codigo_de_vendedor (vendedor_id, codigo, descuento) values ($1, 'DEANTES', 50)`,
    [m.vendedor],
  );
  await m.comoDuena(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO],
  );
}, 180_000);
afterAll(async () => {
  await m.base.cerrar();
});

describe('con la API desplegada antes de migrar', () => {
  it('la base no tiene la 0206', async () => {
    const [fila] = await m.comoDuena<{ hay: boolean }>(
      `select to_regclass('plataforma.oferta_del_cliente') is not null as hay`,
    );
    expect(fila?.hay).toBe(false);
  });

  it('el código de antes se lee, la cuenta se crea y se paga con su descuento', async () => {
    expect(
      losDatos(await m.api.consultar(null, 'el_codigo_de_vendedor', { codigo: 'DEANTES' })),
    ).toMatchObject({ descuento: 50, oferta: { tipo: 'fijo' } });
    expect(
      losDatos<{ descuentoGeneral: unknown }>(await m.api.consultar(null, 'como_se_entra'))
        .descuentoGeneral,
    ).toBeNull();
    const { token, org } = await m.cuenta('DEANTES');
    await m.pagar(token);
    await m.pagos.cobrar(org);
    await m.pasaElPeriodo(org);
    expect(await m.loCobrado(org)).toEqual([3450, 6900]);
    losDatos(await m.api.consultar(token, 'mi_suscripcion'));
    losDatos(await m.api.ejecutar(token, 'cambiar_de_plan', { plan: 'gestion', intervalo: 'mes' }));
    losDatos(await m.api.consultar(m.admin, 'admin_un_cliente', { organizacion_id: org }));
  });

  it('el admin se lee y se cambia, y el reloj late', async () => {
    losDatos(await m.api.consultar(m.admin, 'admin_los_vendedores'));
    losDatos(await m.api.consultar(m.admin, 'admin_los_clientes'));
    expect(
      losDatos<{ descuento: unknown }>(await m.api.consultar(m.admin, 'admin_oferta')).descuento,
    ).toBeNull();
    const { org } = await m.cuenta();
    losDatos(
      await m.api.ejecutar(m.admin, 'admin_poner_el_vendedor', {
        organizacion_id: org,
        codigo: 'DEANTES',
        motivo: 'Lo trajo Juan',
      }),
    );
    await m.api.despachador.latir(
      { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
      SECRETO,
    );
  });
});
