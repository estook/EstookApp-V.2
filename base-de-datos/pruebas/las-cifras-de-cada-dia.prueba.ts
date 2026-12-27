import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { jornadaDe, masDias, type FechaOperativa } from '@estook/dominio';
import { guardarLasCifrasDeCadaDia } from '../../servidor/aplicacion/cifras-de-noche.ts';
import { enTramos, loDeCadaDia } from '../../servidor/aplicacion/cifras-del-dia.ts';
import { elRelojYElFisco } from '../../servidor/aplicacion/desviacion.ts';
import { enNombreDelSistema } from '../../servidor/aplicacion/pago.ts';
import { lasGuardadasCuadran } from './las-cifras-guardadas.ts';
import { losDatos } from './despachador.ts';
import { MARCOS, levantarUnBar, type UnBar } from './un-bar-que-cobra.ts';

// Con todas las pruebas a la vez, un servicio entero tarda más que los cinco segundos de fábrica.
vi.setConfig({ testTimeout: 60_000 });

/**
 * **Las cifras de cada día, ya hechas** (0225, migración 0192). Lo del mismo día está en
 * `las-cifras-cuadran.prueba.ts`, que las compara después de cada venta, devolución y anulación. Aquí, lo
 * que cambia **un día ya cerrado y guardado**:
 *
 *   · un cobro sin internet que sube al día siguiente
 *   · devolver hoy lo que se vendió ayer: el dinero resta hoy, y el plato, ayer
 *   · anular hoy un ticket de ayer
 *   · cambiar la hora a la que empieza el día
 *
 * Y que el reloj las deja hechas, que solo las ve quien ve las ventas, y que sin la migración da lo mismo.
 */
let bar: UnBar;
let hoy: FechaOperativa;
const DIA = 24 * 60;

const laJornada = async () =>
  bar.api.porDentro(await bar.enEstook(), async (c) => {
    const reloj = await elRelojYElFisco(c, bar.local);
    return jornadaDe(c.ahora, reloj.zonaHoraria, reloj.corte);
  });
const cuadra = async (donde: string) =>
  lasGuardadasCuadran(bar.api, await bar.enEstook(), bar.local, donde);
const loDe = async (dia: FechaOperativa) =>
  bar.api.porDentro(
    await bar.enEstook(),
    async (c) => (await loDeCadaDia(c, [bar.local], dia, dia)).get(bar.local)?.[0],
  );
const cambiados = async (dia: FechaOperativa) =>
  (
    await bar.comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.dia_cambiado where local_id = $1 and dia = $2`,
      [bar.local, dia],
    )
  )[0]?.n ?? 0;
const guardadas = async () =>
  (
    await bar.comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.cifra_del_dia where local_id = $1`,
      [bar.local],
    )
  )[0]?.n ?? 0;
const unaVenta = async () => {
  const cuenta = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
  return bar.cobrar(cuenta, { importe: 2200 });
};

beforeAll(async () => {
  bar = await levantarUnBar();
  hoy = await laJornada();
}, 240_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('un día ya guardado que cambia después', () => {
  it('lo de ayer se devuelve hoy: el dinero resta hoy y el plato, ayer', async () => {
    const venta = await unaVenta();
    await cuadra('recién cobrado');
    expect(await loDe(hoy)).toMatchObject({ cobrado: 2200, devuelto: 0, platos: 2, mesas: 1 });
    expect(await cambiados(hoy)).toBe(0);

    bar.adelantar(DIA);
    const ayer = hoy;
    hoy = await laJornada();
    expect(hoy).toBe(masDias(ayer, 1));
    await cuadra('al día siguiente');
    await bar.devolver(venta.documentoId, 'Hamburguesa', 1, 'mal_hecho');
    expect(await cambiados(ayer)).toBeGreaterThan(0);
    expect(await cambiados(hoy)).toBeGreaterThan(0);
    expect(await loDe(ayer)).toMatchObject({ cobrado: 2200, devuelto: 0, platos: 1 });
    expect(await loDe(hoy)).toMatchObject({ cobrado: 0, devuelto: 1100, platos: 0 });
    await cuadra('devuelto al día siguiente');
  });

  it('un cobro sin internet de ayer, que sube hoy, cuenta ayer', async () => {
    const cuenta = await bar.pedir('barra', [{ plato: 'Caña', cantidad: 2 }]);
    const deAntes = await loDe(hoy);
    await cuadra('pedido y sin cobrar');
    const elDia = hoy;
    bar.adelantar(DIA);
    hoy = await laJornada();
    await cuadra('sin subir todavía');
    const cobroId = crypto.randomUUID();
    losDatos(
      await bar.api.ejecutar(
        await bar.enLaCaja(),
        'cobrar',
        {
          cobro_id: cobroId,
          cuenta_id: cuenta,
          que: 'toda',
          importe: 440,
          pagos: [{ forma: 'tarjeta', importe: 440 }],
          justificante: 'J-0000AB12CD',
        },
        cobroId,
        { hechoHaceMs: DIA * 60_000 },
      ),
    );
    expect(await cambiados(elDia)).toBeGreaterThan(0);
    expect((await loDe(elDia))?.cobrado).toBe((deAntes?.cobrado ?? 0) + 440);
    await cuadra('subido al día siguiente');
  });

  it('anular hoy un ticket de ayer quita ayer su venta', async () => {
    const venta = await unaVenta();
    await bar.haciendaDiceQueSi(venta.documentoId);
    await cuadra('antes de anular');
    const elDia = hoy;
    const antes = await loDe(elDia);
    bar.adelantar(DIA);
    hoy = await laJornada();
    await cuadra('al día siguiente de vender');
    await bar.hacer('anular_el_documento', {
      documento_id: venta.documentoId,
      motivo: 'duplicado',
    });
    await bar.api.despachador.repasarDocumentos(
      { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
      'el-reloj-de-las-pruebas',
    );
    await cuadra('anulado');
    // Hacienda aún no ha dicho que sí: hasta entonces, el ticket cuenta, aquí y en Negocio.
    expect((await loDe(elDia))?.cobrado).toBeLessThanOrEqual(antes?.cobrado ?? 0);
  });

  it('si el día empieza a otra hora, se hacen todos de nuevo', async () => {
    expect(await guardadas()).toBeGreaterThan(0);
    await bar.comoDuena(`update estook.local set hora_de_corte = '06:30' where id = $1`, [
      bar.local,
    ]);
    expect(await guardadas()).toBe(0);
    await cuadra('con otra hora de corte');
  });
});

describe('quién las ve y quién las hace', () => {
  it('quien no ve las ventas no ve ninguna; la dueña de otro negocio, tampoco', async () => {
    expect(await guardadas()).toBeGreaterThan(0);
    await bar.base.comoPersona(await bar.base.personaPorCorreo(MARCOS), async () => {
      for (const tabla of ['cifra_del_dia', 'dia_cambiado']) {
        const { rows } = await bar.base.bd.query(`select * from estook.${tabla}`);
        expect(rows, tabla).toEqual([]);
      }
    });
    const [otra] = await bar.comoDuena<{ id: string }>(
      `select m.persona_id::text as id from estook.membresia m
        where m.organizacion_id <> (select organizacion_id from estook.local where id = $1)
          and m.persona_id not in (select persona_id from estook.membresia x
                 where x.organizacion_id = (select organizacion_id from estook.local where id = $1))
        limit 1`,
      [bar.local],
    );
    if (otra !== undefined) {
      await bar.base.comoPersona(otra.id, async () => {
        const { rows } = await bar.base.bd.query(
          `select * from estook.cifra_del_dia where local_id = $1`,
          [bar.local],
        );
        expect(rows).toEqual([]);
      });
    }
  });

  it('el reloj deja hechos los días cerrados de cada local, y la segunda vez no tiene nada que hacer', async () => {
    await bar.comoDuena(`delete from estook.cifra_del_dia`);
    // Los de ejemplo no se guardan: este, para la prueba, es un cliente.
    await bar.comoDuena(`update estook.local set es_ejemplo = false where id = $1`, [bar.local]);
    const pasar = () =>
      bar.api.porDentro(null, (c) => enNombreDelSistema(c, () => guardarLasCifrasDeCadaDia(c, 60)));
    expect(await pasar()).toBeGreaterThan(0);
    // Con la hora de corte de ahora: de madrugada, a las 06:30 todavía es el día de antes.
    const ayer = masDias(await laJornada(), -1);
    const [hechas] = await bar.comoDuena<{ hasta: string }>(
      `select max(dia)::text as hasta from estook.cifra_del_dia where local_id = $1`,
      [bar.local],
    );
    // El reloj de la base va en el día de verdad, y el del bar, unos días por delante.
    expect(hechas?.hasta).toBe(ayer);
    expect(await cambiados(ayer)).toBe(0);
    expect(await pasar()).toBe(0);
    await cuadra('hechas por el reloj');
  });

  it('sin la migración, contar da lo mismo y no se rompe nada', async () => {
    const sql = (cual: string) =>
      readFile(new URL(`../migraciones/${cual}.sql`, import.meta.url), 'utf8');
    // La 0196 va encima de esta: se quita antes y se pone después.
    await bar.base.bd.exec(await sql('0196_el_centro_de_control.revertir'));
    await bar.base.bd.exec(await sql('0192_las_cifras_de_cada_dia.revertir'));
    losDatos(
      await bar.api.consultar(await bar.enEstook(), 'lo_que_se_vende', { periodo: 'semana' }),
    );
    await unaVenta();
    await bar.base.bd.exec(await sql('0192_las_cifras_de_cada_dia'));
    await bar.base.bd.exec(await sql('0196_el_centro_de_control'));
    await cuadra('con la migración puesta otra vez');
  });
});

describe('los días seguidos, de una vez', () => {
  it('junta los que van seguidos', () => {
    expect(enTramos(['2026-12-31', '2026-12-28', '2027-01-01', '2026-12-29'])).toEqual([
      ['2026-12-28', '2026-12-29'],
      ['2026-12-31', '2027-01-01'],
    ]);
    expect(enTramos([])).toEqual([]);
  });
});
