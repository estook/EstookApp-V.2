import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { elFallo, losDatos } from './despachador.ts';
import { enTodos, montarLasOfertas, type UnMontaje } from './un-montaje-de-ofertas.ts';

/**
 * **La API antes de la 0207** (lección 225): entre desplegarla y migrar, se cobra, se devuelve, se da de
 * baja a un vendedor y el reloj late como hasta hoy. Las comisiones todavía no están, y lo dice.
 */
let m: UnMontaje;
const SECRETO = 'el-reloj-antes-de-las-comisiones';

beforeAll(async () => {
  m = await montarLasOfertas();
  // De la última a la suya.
  for (const una of [
    '0210_la_rentabilidad',
    '0209_el_cliente_que_vuelve',
    '0208_el_contrato_de_la_comision',
    '0207_las_comisiones',
  ]) {
    await m.base.bd.exec(
      await readFile(new URL(`../migraciones/${una}.revertir.sql`, import.meta.url), 'utf8'),
    );
  }
  await m.comoDuena(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO],
  );
}, 180_000);
afterAll(async () => {
  await m.base.cerrar();
});

describe('con la API desplegada antes de migrar', () => {
  it('se cobra y se devuelve igual, y el reloj late', async () => {
    const { token, org } = await m.cuenta();
    await m.pagar(token);
    await m.pagos.cobrar(org);
    await m.pasaElPeriodo(org);
    await m.pagos.devolver(org, 1000);
    expect(await m.loCobrado(org)).toEqual([6900, 6900]);
    const [devuelto] = await m.comoDuena<{ n: number }>(
      `select importe as n from plataforma.devolucion where organizacion_id = $1`,
      [org],
    );
    expect(devuelto?.n).toBe(1000);
    await m.api.despachador.latir(
      { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
      SECRETO,
    );
  });

  it('las pantallas se leen sin comisiones, y la baja de siempre funciona', async () => {
    const lista = losDatos<{ comisiones: unknown }>(
      await m.api.consultar(m.admin, 'admin_los_vendedores'),
    );
    expect(lista.comisiones).toBeNull();
    expect(
      losDatos<{ comisiones: unknown }>(await m.api.consultar(m.admin, 'admin_los_clientes'))
        .comisiones,
    ).toBeNull();
    expect(
      losDatos<{ comisiones: unknown }>(
        await m.api.consultar(m.admin, 'admin_un_vendedor', { vendedor_id: m.vendedor }),
      ).comisiones,
    ).toBeNull();
    expect(
      elFallo(
        await m.api.ejecutar(m.admin, 'admin_cambiar_la_comision', {
          vendedor_id: m.vendedor,
          comision: { tipo: 'lineal', escalones: [enTodos(null, 20)], inicial: null },
        }),
      ),
    ).toBe('faltan_datos');
    losDatos(
      await m.api.ejecutar(m.admin, 'admin_dar_de_baja_al_vendedor', {
        vendedor_id: m.vendedor,
        motivo: 'Ya no trabaja con nosotros',
      }),
    );
  });
});
