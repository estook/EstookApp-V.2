import { afterAll, beforeAll, expect, it } from 'vitest';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { montarUnServicio, type ElServicio } from './un-servicio-de-verdad.ts';

/**
 * **El gasto medio del cliente es lo que pagó de verdad** (la Auditoría 3, 8.2): contaba las líneas de sus
 * mesas, y una caña devuelta seguía sumando.
 *
 * En Bar Centro, la mesa 1 se cobró (29,00 € entre 2) y se devolvió una caña de 2,50 €. Se une esa mesa a
 * la reserva del cliente, como si se le hubiera sentado en ella: su gasto medio por persona es
 * (29,00 − 2,50) / 2 = 13,25 €, y no 14,50.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let servicio: ElServicio;

const q = async <T = Record<string, unknown>>(t: string, p: unknown[] = []) =>
  (await base.bd.query<T>(t, p)).rows;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifactiDeMentira(), almacen: almacenEnMemoria() });
  servicio = await montarUnServicio(api, base, {
    local: 'bar-centro',
    gerente: 'rosa@ejemplo.estook.com',
    sala: 'sara@ejemplo.estook.com',
    trabajador: 'sara@ejemplo.estook.com',
    series: 'BC',
  });
}, 300_000);

afterAll(async () => {
  await base.cerrar();
});

it('lo cobrado menos lo devuelto, entre los que eran', async () => {
  const [cliente] = await q<{ id: string }>(
    `select id::text as id from estook.cliente_del_local where local_id = $1 and nombre = $2`,
    [servicio.local, servicio.huellas.cliente],
  );
  // La mesa cobrada, unida a su reserva: «se le sentó en la mesa 1».
  await q(
    `update estook.cuenta set reserva_id = (select id from estook.reserva where cliente_id = $1 limit 1)
      where id = (select cuenta_id from estook.cobro where local_id = $2 limit 1)`,
    [cliente?.id, servicio.local],
  );
  const ficha = losDatos<{ veElGasto: boolean; gastoMedioPorPersona: number | null }>(
    await api.consultar(
      await servicio.enLaCaja('rosa@ejemplo.estook.com'),
      'la_ficha_del_cliente',
      { cliente_id: cliente?.id ?? '' },
    ),
  );
  expect(ficha.veElGasto).toBe(true);
  // (29,00 − 2,50) / 2 = 13,25.
  expect(ficha.gastoMedioPorPersona).toBe(1325);
});
