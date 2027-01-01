import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { losDatos } from './despachador.ts';
import { levantarUnBar, type UnBar } from './un-bar-que-cobra.ts';
import type { Resultado } from '../../servidor/aplicacion/despachador.ts';

vi.setConfig({ testTimeout: 180_000 });

/**
 * **Los pedidos online de un local que lleva años con ellos** (0265): 60.000 pedidos guardados, una carta de
 * 180 platos y muchos clientes a la vez.
 *
 *   · leer la tienda, mirar cómo va un pedido y el tablero de la caja no se hacen más lentos con el historial:
 *     se mira que la base vaya por sus índices, que es lo que no depende del ordenador
 *   · cien clientes en el mismo momento: entran los que caben, ni uno repetido ni uno perdido
 *   · dos cajas que aceptan lo mismo a la vez hacen una sola cuenta
 */
const DIRECCION = 'bar-con-mucho-trabajo';
const GUARDADOS = 60_000;
/** Los que caben sin contestar en un local: `PEDIDOS_SIN_CONTESTAR_POR_LOCAL`. */
const CABEN = 60;

let bar: UnBar;
const mirar = async <T>(nombre: string) =>
  losDatos<T>(await bar.api.consultar(null, nombre, { direccion: DIRECCION }));

const llaves: { id: string; clave: string }[] = [];
let vez = 0;
function pide(platoId: string, total: number): Promise<Resultado> {
  vez += 1;
  const llave = {
    id: crypto.randomUUID(),
    clave: `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, '').slice(0, 40),
  };
  llaves.push(llave);
  return bar.api.ejecutarDesde(
    `10.${String(Math.floor(vez / 250))}.1.${String(vez % 250)}`,
    null,
    'pedir_en_la_tienda',
    {
      direccion: DIRECCION,
      ...llave,
      como: 'recoge',
      platos: [{ plato_id: platoId, cantidad: 1 }],
      total_centimos: total,
      nombre: 'Marta',
      telefono: `6${String(10_000_000 + vez)}`,
    },
  );
}

async function loQueTarda<T>(que: string, hacer: () => Promise<T>): Promise<T> {
  const desde = performance.now();
  const r = await hacer();
  if (process.env['MEDIR'] !== undefined) {
    // eslint-disable-next-line no-console
    console.log(`${que}: ${(performance.now() - desde).toFixed(0)} ms`);
  }
  return r;
}

beforeAll(async () => {
  bar = await levantarUnBar();
  await bar.comoDuena(
    'update estook.local set direccion_de_la_carta = $1, google_tramos = null where id = $2',
    [DIRECCION, bar.local],
  );
  const { seccionId } = await bar.hacer<{ seccionId: string }>('crear_seccion', {
    nombre: 'La carta larga',
  });
  for (let i = 0; i < 6; i += 1) {
    await bar.hacer('crear_platos', {
      seccion_id: seccionId,
      platos: Array.from({ length: 30 }, (_, j) => ({
        nombre: `Plato ${String(i * 30 + j)}`,
        precio_centimos: 1000,
      })),
    });
  }
  // Sin sus alérgenos dichos no se vende ninguno (0275).
  await bar.comoDuena('update estook.plato set sin_alergenos = true where seccion_id = $1', [
    seccionId,
  ]);
  await bar.hacer('empezar_la_tienda_online', { con: 'todo' });
  await bar.api.ejecutar(null, 'latir_el_aparato', { llave: bar.llaveDeLaCaja });
  // Dos años de pedidos, casi todos acabados: los que nadie aceptó.
  await bar.comoDuena(
    `insert into estook.pedido_online
       (id, local_id, clave, estado, como, nombre, telefono, platos, platos_centimos, total_centimos,
        llego_en, caduca_en, caducado_en)
     select gen_random_uuid(), $1, replace(gen_random_uuid()::text, '-', ''), 'caducado', 'recoge', 'Marta',
            '600111222', '[{"platoId":"x","nombre":"Plato","cantidad":1}]'::jsonb, 1000, 1000,
            now() - (n || ' minutes')::interval * 17 - interval '2 hours',
            now() - (n || ' minutes')::interval * 17 - interval '110 minutes',
            now() - (n || ' minutes')::interval * 17 - interval '110 minutes'
       from generate_series(1, ${String(GUARDADOS)}) as n`,
    [bar.local],
  );
  await bar.comoDuena('analyze estook.pedido_online', []);
}, 240_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('con años de pedidos guardados', () => {
  it('se leen por sus índices: ninguna lectura recorre la tabla entera', async () => {
    const planes = await Promise.all(
      [
        `select 1 from estook.pedido_online where local_id = $1 and estado = 'nuevo' and caduca_en > now()`,
        `select 1 from estook.pedido_online where local_id = $1 and estado = 'aceptado'
           and llego_en >= now() - interval '31 days'`,
        `select 1 from estook.pedido_online where id = $1
            or (local_id = $1 and estado = 'nuevo' and caduca_en > now())
            or (local_id = $1 and estado in ('cancelado', 'caducado') and llego_en > now() - interval '1 hour'
                and coalesce(cancelado_en, caducado_en) > now() - interval '20 minutes')`,
        `select 1 from estook.pedido_online where cuenta_id = $1`,
      ].map(async (sql) =>
        (await bar.comoDuena(`explain ${sql}`, [bar.local]))
          .map((f) => String((f as Record<string, unknown>)['QUERY PLAN']))
          .join('\n'),
      ),
    );
    for (const plan of planes) expect(plan).not.toMatch(/Seq Scan/);
  });

  it('cien clientes a la vez: entran los que caben, y ninguno dos veces', async () => {
    const tienda = await loQueTarda('la tienda entera', () =>
      mirar<{ secciones: { platos: { id: string; precioCentimos: number }[] }[] }>(
        'la_tienda_online',
      ),
    );
    const platos = tienda.secciones
      .flatMap((s) => s.platos)
      .filter((p) => p.precioCentimos === 1000);
    expect(platos).toHaveLength(180);
    await loQueTarda('cincuenta miran si sigue abierta', () =>
      Promise.all(Array.from({ length: 50 }, () => mirar('la_tienda_online_ahora'))),
    );
    const respuestas = await loQueTarda('cien piden', () =>
      Promise.all(Array.from({ length: 100 }, (_, i) => pide(platos[i]?.id ?? '', 1000))),
    );
    expect(respuestas.filter((r) => r.estado === 'ok')).toHaveLength(CABEN);
    const losDemas = respuestas.filter((r) => r.estado === 'fallo');
    expect(losDemas).toHaveLength(100 - CABEN);
    expect(
      losDemas.every((r) => (r.detalle as { que?: string } | undefined)?.que === 'demasiados'),
    ).toBe(true);
    const tablero = await loQueTarda('el tablero de la caja', () =>
      bar.leerEnLaCaja<{ online: { nuevos: { id: string }[] } }>('lo_de_llevar'),
    );
    expect(new Set(tablero.online.nuevos.map((n) => n.id)).size).toBe(CABEN);
  });

  it('dos cajas aceptan lo mismo a la vez: una sola cuenta', async () => {
    const { online } = await bar.leerEnLaCaja<{ online: { nuevos: { id: string }[] } }>(
      'lo_de_llevar',
    );
    const [uno] = online.nuevos;
    const caja = await bar.enLaCaja();
    const aceptar = async () =>
      losDatos<{ cuentaId: string; yaEstaba: boolean }>(
        await bar.api.ejecutar(caja, 'aceptar_pedido_online', { id: uno?.id }),
      );
    const [a, b] = await loQueTarda('aceptar dos veces', () => Promise.all([aceptar(), aceptar()]));
    expect(a.cuentaId).toBe(b.cuentaId);
    expect([a.yaEstaba, b.yaEstaba].sort()).toEqual([false, true]);
    const llave = llaves.find((l) => l.id === uno?.id);
    const [suyo] = await loQueTarda('cincuenta miran cómo va', () =>
      Promise.all(
        Array.from({ length: 50 }, async () =>
          losDatos<{ paso: string }>(await bar.api.ejecutar(null, 'mi_pedido_online', llave)),
        ),
      ),
    );
    expect(suyo?.paso).toBe('en_la_cocina');
  });
});
