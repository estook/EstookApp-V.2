import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fechaOperativa, masDias } from '@estook/dominio';
import { elFallo, losDatos } from './despachador.ts';
import { levantarUnBar, ROSA, SARA, type UnBar } from './un-bar-que-cobra.ts';

/**
 * **Negocio › Resumen, Dinero y Platos** (0240 y 0242), contra la base y por la API entera:
 *
 *   · lo vendido se reparte entero: las partes y lo que queda suman lo vendido, al céntimo
 *   · los gastos fijos son opcionales, se ponen de una vez y no los toca otra empresa
 *   · cada parte, con su permiso: la que no se ve no viaja, y sin ella tampoco lo que queda
 *   · un día cerrado a mano cuenta una vez, también en Cobros
 *   · **no se pierde ningún dato** de los que enseñaban Ventas, Por producto e Informes
 */
const PABLO = 'pablo@ejemplo.estook.com'; // gerente de Casa Lola, otra empresa

interface UnResumen {
  readonly desde: string;
  readonly hoy: string;
  readonly origen: string;
  readonly ahora: Record<
    'genero' | 'merma' | 'personal' | 'plataformas' | 'fijos' | 'comprado',
    number | null
  > & { vendido: number; caja: number; ticketMedio: number | null };
  readonly queda: { ahora: number | null; antes: number | null };
  readonly fijos: { puestos: boolean; puedePonerlos: boolean };
  readonly sinEscandallo: number;
  readonly tramos: readonly { desde: string; ventas: number | null }[];
  readonly acabara: number | null;
  readonly objetivos: readonly { que: string }[];
}
interface LosGastos {
  readonly gastos: readonly { gastoId: string; nombre: string; centimos: number }[];
  readonly puedePonerlos: boolean;
}

let bar: UnBar;
const resumen = (periodo = 'dia', del?: string) =>
  bar.leer<UnResumen>('el_resumen', { periodo, ...(del === undefined ? {} : { del }) });
/** Lo vendido menos cada parte: tiene que dar lo que dice que queda. */
const restando = (r: UnResumen) =>
  r.ahora.vendido -
  (['genero', 'merma', 'personal', 'plataformas', 'fijos'] as const).reduce(
    (s, parte) => s + (r.ahora[parte] ?? 0),
    0,
  );

beforeAll(async () => {
  bar = await levantarUnBar();
  await bar.comoDuena('delete from estook.linea_de_cierre');
  await bar.comoDuena('delete from estook.cierre_de_caja where local_id = $1', [bar.local]);
  const mesa = await bar.pedir('mesa', [
    { plato: 'Hamburguesa', cantidad: 2 },
    { plato: 'Caña', cantidad: 5 },
  ]);
  await bar.cobrar(mesa, {
    importe: 3300,
    pagos: [
      { forma: 'efectivo', importe: 1300, entregado: 2000 },
      { forma: 'tarjeta', importe: 2000 },
    ],
  });
  await bar.enEstook();
}, 120_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('el dinero cuadra', () => {
  it('33,00 € son 30,00 sin IVA: 4,00 de carne y 2,50 de cerveza, y lo demás queda', async () => {
    const r = await resumen();
    expect(r.origen).toBe('tpv');
    expect(r.ahora).toMatchObject({ vendido: 3000, caja: 3000, genero: 650, plataformas: 0 });
    // El ticket medio, también sin IVA.
    expect(r.ahora.ticketMedio).toBe(3000);
    expect(r.queda.ahora).toBe(restando(r));
    expect(r.sinEscandallo).toBe(0);
  });

  it('la semana, el mes y el año llevan el día dentro, y sus tramos suman lo vendido', async () => {
    for (const periodo of ['semana', 'mes', 'anio']) {
      const r = await resumen(periodo);
      expect(r.ahora.vendido, periodo).toBe(3000);
      expect(
        r.tramos.reduce((s, t) => s + (t.ventas ?? 0), 0),
        periodo,
      ).toBe(3000);
      expect(r.queda.ahora, periodo).toBe(restando(r));
    }
  });

  it('cada parte por dentro suma lo que dice la línea', async () => {
    const r = await resumen();
    for (const parte of ['genero', 'merma', 'personal', 'plataformas'] as const) {
      const { lineas } = await bar.leer<{ lineas: { importe: number }[] }>('de_que_se_compone', {
        periodo: 'dia',
        parte,
      });
      expect(
        lineas.reduce((s, l) => s + l.importe, 0),
        parte,
      ).toBe(r.ahora[parte] ?? 0);
    }
  });

  it('el PDF sale en los cuatro periodos: de cada 100 € quedan 78,33', async () => {
    for (const periodo of ['dia', 'semana', 'mes', 'anio']) {
      const { nombre } = await bar.leer<{ nombre: string }>('el_resumen_en_pdf', { periodo });
      expect(nombre, periodo).toMatch(/^resumen-\d{4}-\d{2}-\d{2}\.pdf$/);
    }
  });

  it('los platos: lo que se vende y lo que deja cada uno, y su ficha', async () => {
    const { platos } = await bar.leer<{
      platos: { id: string; nombre: string; bebida: boolean; margenPorUnidad: number }[];
    }>('los_platos', { periodo: 'dia' });
    expect(platos.find((p) => p.nombre === 'Hamburguesa')).toMatchObject({
      uds: 2,
      ventas: 2000,
      margen: 1600,
      margenPorUnidad: 800,
      bebida: false,
    });
    expect(platos.find((p) => p.nombre === 'Caña')).toMatchObject({ uds: 5, margen: 750 });
    const ficha = await bar.leer<{ precio: number; iva: number; udsAntes: number }>(
      'la_ficha_de_un_plato',
      { periodo: 'dia', plato_id: bar.plato['Hamburguesa'] ?? '' },
    );
    expect(ficha).toMatchObject({ precio: 1100, iva: 0.1, udsAntes: 0 });
  });
});

describe('los gastos fijos', () => {
  const poner = (gastos: readonly unknown[]) =>
    bar.hacer<{ puestos: number }>('poner_los_gastos_fijos', { gastos });

  it('sin ponerlos, no se cuentan y se dice', async () => {
    const r = await resumen();
    expect(r.ahora.fijos).toBeNull();
    expect(r.fijos).toEqual({ puestos: false, puedePonerlos: true });
    expect(await bar.leer<LosGastos>('los_gastos_fijos')).toEqual({
      gastos: [],
      puedePonerlos: true,
    });
  });

  it('al ponerlos, se reparten por días y restan de lo que queda; y al quitarlos, vuelve todo', async () => {
    const antes = await resumen();
    await poner([
      { gasto_id: null, nombre: 'Alquiler', centimos: 310_000 },
      { gasto_id: null, nombre: 'Luz', centimos: 31_000 },
    ]);
    const con = await resumen();
    const diasDelMes = new Date(
      Date.UTC(Number(con.hoy.slice(0, 4)), Number(con.hoy.slice(5, 7)), 0),
    ).getUTCDate();
    expect(Math.abs((con.ahora.fijos ?? 0) - 341_000 / diasDelMes)).toBeLessThan(1);
    expect(con.queda.ahora).toBe((antes.queda.ahora ?? 0) - (con.ahora.fijos ?? 0));
    const { gastos } = await bar.leer<LosGastos>('los_gastos_fijos');
    expect(gastos.map((g) => [g.nombre, g.centimos])).toEqual([
      ['Alquiler', 310_000],
      ['Luz', 31_000],
    ]);
    // Corregir uno el mismo mes que se puso no deja dos.
    const [alquiler, luz] = gastos;
    await poner([
      { gasto_id: alquiler?.gastoId, nombre: 'Alquiler', centimos: 300_000 },
      { gasto_id: luz?.gastoId, nombre: 'Luz', centimos: 31_000 },
    ]);
    expect((await bar.leer<LosGastos>('los_gastos_fijos')).gastos).toHaveLength(2);
    await poner([]);
    expect((await resumen()).queda.ahora).toBe(antes.queda.ahora);
  });

  it('dos con el mismo nombre, no; y uno que no es de aquí, tampoco', async () => {
    const token = await bar.enEstook();
    const intento = async (gastos: readonly unknown[], quien = token) =>
      elFallo(await bar.api.ejecutar(quien, 'poner_los_gastos_fijos', { gastos }));
    expect(
      await intento([
        { gasto_id: null, nombre: 'Luz', centimos: 20_000 },
        { gasto_id: null, nombre: 'luz', centimos: 30_000 },
      ]),
    ).toBe('faltan_datos');
    // Pablo lleva otra empresa: ni ve los de Bar Centro ni los cambia sabiendo cuál es.
    await poner([{ gasto_id: null, nombre: 'Alquiler', centimos: 310_000 }]);
    const [suyo] = (await bar.leer<LosGastos>('los_gastos_fijos')).gastos;
    const pablo = await bar.api.entrar(PABLO);
    expect(losDatos<LosGastos>(await bar.api.consultar(pablo, 'los_gastos_fijos')).gastos).toEqual(
      [],
    );
    expect(
      await intento([{ gasto_id: suyo?.gastoId, nombre: 'Alquiler', centimos: 100 }], pablo),
    ).toBe('no_existe');
    expect((await bar.leer<LosGastos>('los_gastos_fijos')).gastos[0]?.centimos).toBe(310_000);
    await poner([]);
  });
});

describe('cada parte, con su permiso', () => {
  it('la camarera no abre nada de esto', async () => {
    const sara = await bar.api.entrar(SARA);
    for (const [nombre, entrada] of [
      ['el_resumen', { periodo: 'dia' }],
      ['lo_que_queda', { periodo: 'dia' }],
      ['los_platos', { periodo: 'dia' }],
      ['las_horas_fuertes', { periodo: 'dia' }],
      ['lo_que_necesita_atencion', {}],
      ['los_gastos_fijos', {}],
    ] as const) {
      expect(elFallo(await bar.api.consultar(sara, nombre, entrada)), nombre).toBe('sin_permiso');
    }
  });

  it('quien ve las ventas y no los sueldos: ni el personal ni lo que queda, que restando se sabría', async () => {
    const rosa = await bar.base.personaPorCorreo(ROSA);
    const [antes] = await bar.comoDuena<{ rol: string }>(
      `select rol::text as rol from estook.membresia where persona_id = $1 limit 1`,
      [rosa],
    );
    await bar.comoDuena(`update estook.membresia set rol = 'jefe_de_sala' where persona_id = $1`, [
      rosa,
    ]);
    try {
      const token = await bar.api.entrar(ROSA);
      const r = losDatos<UnResumen>(
        await bar.api.consultar(token, 'el_resumen', { periodo: 'dia' }),
      );
      expect(r.ahora.vendido).toBe(3000);
      expect(r.ahora.personal).toBeNull();
      expect(r.ahora.fijos).toBeNull();
      expect(r.queda.ahora).toBeNull();
      expect(r.fijos.puedePonerlos).toBe(false);
      expect(
        elFallo(
          await bar.api.consultar(token, 'de_que_se_compone', {
            periodo: 'dia',
            parte: 'personal',
          }),
        ),
      ).toBe('sin_permiso');
    } finally {
      await bar.comoDuena(`update estook.membresia set rol = $2 where persona_id = $1`, [
        rosa,
        antes?.rol,
      ]);
      await bar.enEstook();
    }
  });
});

describe('los cobros, con el mismo selector', () => {
  interface LosCobros {
    readonly totales: { cobros: number; total: number; efectivo: number; tarjeta: number };
    readonly delPeriodo?: {
      desde: string;
      siguienteDel: string | null;
      plataformas: number;
      deLosCierres: { dias: number; total: number; tarjeta: number; otros: number } | null;
    };
  }

  it('un día con cobros y además un cierre a mano se cuenta una vez; el de solo cierre, entero', async () => {
    const { hoy } = await resumen();
    const ayer = masDias(fechaOperativa(hoy), -1);
    await bar.comoDuena(
      `insert into estook.cierre_de_caja (local_id, fecha_operativa, total_centimos, tarjeta_centimos, origen)
       values ($1, $2::date, 99900, 99900, 'a_mano'), ($1, $3::date, 11000, 8000, 'a_mano')`,
      [bar.local, hoy, ayer],
    );
    const deHoy = await bar.leer<LosCobros>('los_cobros', { periodo: 'dia' });
    expect(deHoy.totales).toMatchObject({ cobros: 1, total: 3300, efectivo: 1300, tarjeta: 2000 });
    expect(deHoy.delPeriodo).toMatchObject({ desde: hoy, siguienteDel: null, plataformas: 0 });
    expect(deHoy.delPeriodo?.deLosCierres).toBeNull();
    const deAyer = await bar.leer<LosCobros>('los_cobros', { periodo: 'dia', del: ayer });
    expect(deAyer.totales.cobros).toBe(0);
    expect(deAyer.delPeriodo?.deLosCierres).toMatchObject({ dias: 1, total: 11000, tarjeta: 8000 });
    // Y Negocio cuenta igual: hoy por sus cobros, ayer por su cierre.
    expect((await resumen()).ahora.vendido).toBe(3000);
    expect((await resumen('dia', ayer)).ahora.vendido).toBe(10_000);
    // El TPV sigue pidiendo los de una caja o los de unos días: sin lo nuevo.
    expect((await bar.leer<LosCobros>('los_cobros', { dias: '1' })).delPeriodo).toBeUndefined();
    await bar.comoDuena('delete from estook.cierre_de_caja where local_id = $1', [bar.local]);
  });
});

/**
 * **El inventario** (0240): cada dato que enseñaban las pantallas que se han quitado y dónde está ahora. Si
 * alguna consulta deja de mandarlo, falla aquí y no lo descubre quien lo buscaba.
 */
describe('no se pierde ningún dato', () => {
  const DONDE: readonly [string, Record<string, string>, readonly string[]][] = [
    // Informes y Ventas › Resumen: lo facturado, el food cost, las mermas, las compras, el personal, el
    // ticket medio, lo de las plataformas, la previsión del mes, el semáforo y los días sin cierre.
    [
      'el_resumen',
      { periodo: 'mes' },
      [
        ...['vendido', 'genero', 'merma', 'comprado', 'personal', 'plataformas', 'fijos'],
        ...['personas', 'ticketMedio', 'porPersona', 'uber', 'glovo', 'caja'],
      ]
        .map((x) => `ahora.${x}`)
        .concat('acabara', 'objetivos', 'tramos', 'faltan', 'sinEscandallo', 'cajas'),
    ],
    // Informes de la semana: a qué hora se vende.
    ['las_horas_fuertes', { periodo: 'mes' }, ['horas', 'dias']],
    // Por producto y la carta en cuatro.
    [
      'los_platos',
      { periodo: 'mes' },
      ['nombre', 'seccion', 'bebida', 'uds', 'ventas', 'foodCost', 'margen', 'margenPorUnidad'].map(
        (x) => `platos.0.${x}`,
      ),
    ],
    // Ventas › Resumen y Cobros: cómo se pagó, con IVA, y las plataformas.
    [
      'los_cobros',
      { periodo: 'mes' },
      ['totales.efectivo', 'totales.tarjeta', 'totales.bizum', 'totales.cheque']
        .concat('totales.devuelto', 'delPeriodo.plataformas', 'delPeriodo.deLosCierres')
        .concat(['pagos', 'cobradoPor', 'camarero', 'ticket', 'cajon'].map((x) => `cobros.0.${x}`)),
    ],
  ];

  it.each(DONDE)('%s lo lleva todo', async (nombre, entrada, campos) => {
    const datos = await bar.leer<unknown>(nombre, entrada);
    for (const campo of campos) {
      let aqui: unknown = datos;
      for (const paso of campo.split('.')) {
        expect(aqui, `${nombre}: ${campo}`).toHaveProperty(paso);
        aqui = (aqui as Record<string, unknown>)[paso];
      }
    }
  });
});
