import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { levantarUnBar, type UnBar } from './un-bar-que-cobra.ts';

// Con todas las pruebas a la vez, un servicio entero tarda más que los cinco segundos de fábrica.
vi.setConfig({ testTimeout: 60_000 });

/**
 * **Cada aviso de la base, por separado, apunta el día que ha cambiado** (0225, migración 0192). En un cobro
 * de verdad saltan varios a la vez, y si uno se perdiera, los otros lo taparían. Aquí se apagan todos menos
 * uno, se hace lo que le toca, y se mira que el día queda apuntado. Todo se deshace al acabar.
 */
let bar: UnBar;
let cobroId: string;
let cuentaId: string;
let documentoId: string;
let devolucionId: string;

const LOS_AVISOS = `
  select t.tgname as aviso, t.tgrelid::regclass::text as tabla
    from pg_trigger t
   where not t.tgisinternal and t.tgname ~ '_cambian?_sus?_dias?$'`;

beforeAll(async () => {
  bar = await levantarUnBar();
  cuentaId = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
  ({ cobroId, documentoId } = await bar.cobrar(cuentaId, { importe: 2200 }));
  await bar.haciendaDiceQueSi(documentoId);
  devolucionId = await bar.devolver(documentoId, 'Hamburguesa', 1, 'mal_hecho');
  await bar.comoDuena(
    `insert into estook.cierre_de_caja (local_id, fecha_operativa, total_centimos)
     values ($1, current_date - 3, 50000)`,
    [bar.local],
  );
}, 240_000);

afterAll(async () => {
  await bar.base.cerrar();
});

/** Una fila igual que otra, con lo que se le cambie. */
const otraComo = (tabla: string, donde: string, cambios: Record<string, unknown>) =>
  `insert into ${tabla}
   select n.* from ${tabla} x,
          jsonb_populate_record(null::${tabla}, to_jsonb(x) || '${JSON.stringify(cambios)}'::jsonb) n
    where x.${donde} limit 1`;

/** Los días que quedan apuntados al hacer eso, con solo ese aviso encendido. */
async function apunta(aviso: string, ...hacer: string[]): Promise<number> {
  await bar.base.bd.exec('begin');
  try {
    const todos = await bar.comoDuena<{ aviso: string; tabla: string }>(LOS_AVISOS);
    expect(todos.map((t) => t.aviso)).toContain(aviso);
    // Y lo que protege esas tablas (un día cerrado no se cambia), que aquí no es lo que se mira.
    for (const t of todos) {
      await bar.base.bd.exec(`alter table ${t.tabla} disable trigger user`);
    }
    const suya = todos.find((t) => t.aviso === aviso)?.tabla ?? '';
    await bar.base.bd.exec(`alter table ${suya} enable trigger ${aviso}`);
    for (const sql of hacer.slice(0, -1)) await bar.base.bd.exec(sql);
    await bar.base.bd.exec('delete from estook.dia_cambiado');
    await bar.base.bd.exec(hacer.at(-1) ?? '');
    const [n] = await bar.comoDuena<{ n: number }>(
      'select count(*)::int as n from estook.dia_cambiado where local_id = $1',
      [bar.local],
    );
    return n?.n ?? 0;
  } finally {
    await bar.base.bd.exec('rollback');
  }
}

const id = () => crypto.randomUUID();

describe('cada aviso apunta su día', () => {
  const CASOS: Readonly<Record<string, () => readonly string[]>> = {
    cuenta_cambia_su_dia: () => [
      `update estook.cuenta set personas = coalesce(personas, 1) + 1 where id = '${cuentaId}'`,
    ],
    cuenta_de_reparto_cambia_su_dia: () => [
      otraComo('estook.cuenta', `id = '${cuentaId}'`, { id: id(), tipo: 'reparto', mesa_id: null }),
    ],
    cobro_cambia_su_dia: () => [
      otraComo('estook.cobro', `id = '${cobroId}'`, {
        id: id(),
        documento_id: devolucionId,
      }),
    ],
    linea_de_cuenta_cambia_su_dia: () => [
      `update estook.linea_de_cuenta set precio_centimos = precio_centimos + 1 where cuenta_id = '${cuentaId}'`,
    ],
    cierre_cambia_su_dia: () => [
      `update estook.cierre_de_caja set total_centimos = 60000 where local_id = '${bar.local}'`,
    ],
    linea_de_cierre_nueva_cambia_su_dia: () => [UNA_LINEA()],
    linea_de_cierre_cambia_su_dia: () => [
      UNA_LINEA(),
      `update estook.linea_de_cierre set unidades = 9`,
    ],
    linea_de_cierre_quitada_cambia_su_dia: () => [
      UNA_LINEA(),
      `delete from estook.linea_de_cierre`,
    ],
    documento_cambia_su_dia: () => [
      otraComo('facturacion.documento', `id = '${documentoId}'`, { id: id(), numero: 90001 }),
    ],
    rectificacion_cambia_su_dia: () => [
      `insert into facturacion.rectificacion (rectificativa_id, documento_id, clase, motivo, en)
       values ('${documentoId}', '${devolucionId}', 'devolucion', 'prueba', now())`,
    ],
    rehecho_cambia_su_dia: () => [
      `insert into facturacion.rehecho (nuevo_id, original_id, en)
       values ('${devolucionId}', '${documentoId}', now())`,
    ],
    anulacion_cambia_su_dia: () => [
      `insert into facturacion.anulacion (documento_id, motivo, en)
       values ('${documentoId}', 'prueba', now())`,
    ],
    registro_cambia_su_dia: () => [
      `insert into facturacion.registro (documento_id, uuid, estado, por)
       values ('${documentoId}', '${id()}', 'Incorrecto', 'consulta')`,
    ],
    envio_cambia_su_dia: () => [
      `insert into facturacion.envio (documento_id, fecha_expedicion, idempotencia, resultado)
       values ('${documentoId}', current_date, '${id()}', 'rechazado_por_datos')`,
    ],
  };
  const UNA_LINEA = () =>
    `insert into estook.linea_de_cierre (cierre_id, concepto, concepto_normalizado, unidades)
     select c.id, 'Caña', 'cana', 4
       from estook.cierre_de_caja c where c.local_id = '${bar.local}'`;

  it.each(Object.keys(CASOS))('%s', async (aviso) => {
    expect(await apunta(aviso, ...(CASOS[aviso]?.() ?? []))).toBeGreaterThan(0);
  });

  it('y no hay ninguno sin su caso', async () => {
    const todos = (await bar.comoDuena<{ aviso: string }>(LOS_AVISOS)).map((t) => t.aviso);
    // El del reloj del local borra las cifras, no apunta días: está en `las-cifras-de-cada-dia.prueba.ts`.
    expect(todos.filter((t) => t !== 'local_cambia_sus_dias').sort()).toEqual(
      Object.keys(CASOS).sort(),
    );
  });
});
