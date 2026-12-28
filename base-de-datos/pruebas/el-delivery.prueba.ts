import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { cobrarLaMesaEscrita } from './un-cobro-escrito.ts';

/**
 * **Servicio › Delivery** (0240), contra la base:
 *
 *   · cada canal con lo vendido sin IVA, lo que se lleva y lo que llega; lo de llevar, sin comisión
 *   · lo cancelado no cuenta como venta, y se dice cuántos
 *   · lo que tarda en salir: de mandarlo a cocina a estar listo
 *   · la lista, lo último primero, con sus platos y sin la línea del total de la plataforma
 *   · solo lo ve quien ve las ventas, y **otro local no ve nada**
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
/** Martes 20-oct-2026, a las 22:00 en Madrid. */
const AHORA = new Date('2026-10-20T20:00:00Z');
const ROSA = 'rosa@ejemplo.estook.com';
const MARCOS = 'marcos@ejemplo.estook.com'; // cocinero: no ve las ventas
const PABLO = 'pablo@ejemplo.estook.com'; // gerente de Casa Lola, otra empresa
let local: string;

const comoDuena = (texto: string, valores: unknown[] = []) => base.bd.query(texto, valores);

async function unaCuenta(lo: {
  tipo: 'reparto' | 'para_llevar';
  nombre: string;
  abierta: string;
  liberada?: string;
  anulada?: string;
  platos: { nombre: string; cantidad: number; precio: number; salio?: string; total?: true }[];
}): Promise<string> {
  const { rows } = await base.bd.query<{ id: string }>(
    `insert into estook.cuenta (local_id, tipo, nombre, abierta_en, liberada_en, anulada_en, motivo_de_anular)
     values ($1, $2, $3, $4, $5, $6, $7) returning id`,
    [
      local,
      lo.tipo,
      lo.nombre,
      lo.abierta,
      lo.liberada ?? null,
      lo.anulada ?? null,
      lo.anulada === undefined ? null : 'Lo canceló el cliente',
    ],
  );
  const cuenta = rows[0]?.id ?? '';
  for (const p of lo.platos) {
    await comoDuena(
      `insert into estook.linea_de_cuenta
         (id, cuenta_id, local_id, nombre, cantidad, precio_centimos, destino, pase, pedida_en, mandada_en, salio_en)
       values (gen_random_uuid(), $1, $2, $3, $4, $5, $6, case when $6 = 'cocina' then 1 end, $7, $8, $9)`,
      [
        cuenta,
        local,
        p.nombre,
        p.cantidad,
        p.precio,
        p.total === true ? 'ninguno' : 'cocina',
        lo.abierta,
        p.total === true ? null : lo.abierta,
        p.salio ?? null,
      ],
    );
  }
  return cuenta;
}

const unoDeUber = (id: string, codigo: string, cuenta: string, llego: string) =>
  comoDuena(
    `insert into estook.pedido_de_uber
       (id, local_id, cuenta_id, codigo, estado, llego_en, aceptado_en, total_centimos, sin_iva_centimos,
        comision_porcentaje, comision_centimos, envase_centimos)
     values ($1, $2, $3, $4, 'aceptado', $5, $5, 3300, 3000, 30, 990, 50)`,
    [id, local, cuenta, codigo, llego],
  );

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { ahora: () => AHORA });
  local = await base.localPorCodigo('bar-centro');
  // Uber: uno entregado, que tardó 20 minutos, y uno cancelado.
  const entregado = await unaCuenta({
    tipo: 'reparto',
    nombre: 'Uber 4F284',
    abierta: '2026-10-20T18:00:00Z',
    liberada: '2026-10-20T18:25:00Z',
    platos: [
      { nombre: 'Hamburguesa', cantidad: 2, precio: 0, salio: '2026-10-20T18:20:00Z' },
      { nombre: 'Pedido de Uber Eats 4F284', cantidad: 1, precio: 3300, total: true },
    ],
  });
  await unoDeUber('uber-1', '4F284', entregado, '2026-10-20T18:00:00Z');
  const cancelado = await unaCuenta({
    tipo: 'reparto',
    nombre: 'Uber 4E71A',
    abierta: '2026-10-20T18:30:00Z',
    anulada: '2026-10-20T18:35:00Z',
    platos: [{ nombre: 'Solomillo', cantidad: 1, precio: 0 }],
  });
  await unoDeUber('uber-2', '4E71A', cancelado, '2026-10-20T18:30:00Z');
  // Para llevar: cobrado y recogido, y otro que sigue en cocina.
  const recogido = await unaCuenta({
    tipo: 'para_llevar',
    nombre: 'Carmen',
    abierta: '2026-10-20T19:00:00Z',
    liberada: '2026-10-20T19:30:00Z',
    platos: [{ nombre: 'Arroz', cantidad: 1, precio: 2200, salio: '2026-10-20T19:24:00Z' }],
  });
  await cobrarLaMesaEscrita(base, local, recogido, '2026-10-20T19:30:00Z');
  await unaCuenta({
    tipo: 'para_llevar',
    nombre: 'Óscar',
    abierta: '2026-10-20T19:50:00Z',
    platos: [{ nombre: 'Paella', cantidad: 2, precio: 1850 }],
  });
}, 60_000);

afterAll(async () => {
  await base.cerrar();
});

interface ElDelivery {
  canales: {
    canal: string;
    conectado: boolean;
    pedidos: number;
    vendido: number;
    seLlevan: number;
    teLlega: number;
    minutos: number | null;
    cancelados: number;
  }[];
  pedidos: {
    codigo: string;
    canal: string;
    hora: string;
    platos: { nombre: string; cantidad: number }[];
    total: number;
    estado: string;
    aLas: string | null;
  }[];
  quedan: number;
}

describe('Servicio › Delivery (0240)', () => {
  it('cada canal, con lo que vende y lo que llega: lo cancelado no es una venta', async () => {
    const rosa = await api.entrar(ROSA);
    const d = losDatos<ElDelivery>(await api.consultar(rosa, 'el_delivery', { periodo: 'dia' }));
    // 33,00 € son 30,00 sin IVA; se quedan 9,90 de comisión y 0,50 de envase.
    expect(d.canales[0]).toMatchObject({
      canal: 'uber_eats',
      pedidos: 1,
      vendido: 3000,
      seLlevan: 1040,
      teLlega: 1960,
      minutos: 20,
      cancelados: 1,
    });
    expect(d.canales[1]).toMatchObject({
      canal: 'glovo',
      conectado: false,
      pedidos: 0,
      vendido: 0,
    });
    // 22,00 € con IVA: 20,00 sin él, y llegan enteros. El que sigue en cocina no se ha cobrado.
    expect(d.canales[2]).toMatchObject({
      canal: 'para_llevar',
      pedidos: 1,
      vendido: 2000,
      seLlevan: 0,
      teLlega: 2000,
      minutos: 24,
    });
  });

  it('los pedidos, lo último primero, cada uno con sus platos y cómo va', async () => {
    const rosa = await api.entrar(ROSA);
    const d = losDatos<ElDelivery>(await api.consultar(rosa, 'el_delivery', { periodo: 'dia' }));
    expect(d.pedidos.map((p) => [p.codigo, p.hora, p.total, p.estado, p.aLas])).toEqual([
      // Entró a las 21:50 y se prepara en quince minutos.
      ['Óscar', '21:50', 3700, 'en_curso', '22:05'],
      ['Carmen', '21:00', 2200, 'entregado', '21:30'],
      ['4E71A', '20:30', 3300, 'cancelado', '20:35'],
      ['4F284', '20:00', 3300, 'entregado', '20:25'],
    ]);
    expect(d.pedidos[3]?.platos).toEqual([{ nombre: 'Hamburguesa', cantidad: 2 }]);
  });

  it('con un canal elegido, solo los suyos; y de los que no caben se dice cuántos quedan', async () => {
    const rosa = await api.entrar(ROSA);
    const d = losDatos<ElDelivery>(
      await api.consultar(rosa, 'el_delivery', {
        periodo: 'semana',
        canal: 'para_llevar',
        cuantos: '1',
      }),
    );
    expect(d.pedidos.map((p) => p.codigo)).toEqual(['Óscar']);
    expect(d.quedan).toBe(1);
    // Las tarjetas de arriba siguen siendo de todos.
    expect(d.canales[0]?.vendido).toBe(3000);
  });

  it('ni el cocinero ni otra empresa', async () => {
    expect(
      elFallo(await api.consultar(await api.entrar(MARCOS), 'el_delivery', { periodo: 'dia' })),
    ).toBe('sin_permiso');
    const deOtra = losDatos<ElDelivery>(
      await api.consultar(await api.entrar(PABLO), 'el_delivery', { periodo: 'mes' }),
    );
    expect(deOtra.pedidos).toEqual([]);
    expect(deOtra.canales.every((c) => c.vendido === 0 && c.cancelados === 0)).toBe(true);
  });
});
