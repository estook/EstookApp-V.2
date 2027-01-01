import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CUPO_DE_GESTION,
  elLunesDe,
  fechaOperativa,
  masDias,
  type FechaOperativa,
} from '@estook/dominio';
import { modeloDeMentira } from '../../servidor/ia/modelo.ts';
import type { LasCuentas } from '../../servidor/aplicacion/consultas/las-cuentas.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarUnBar } from './un-bar-que-cobra.ts';

/**
 * **El plan de gestión, por dentro** (decisión 0231), contra la base:
 *
 *   · lo que no lleva lo niega la API, llamada a pelo, **y también la base**, sin la API delante
 *   · el total del día se pone, se corrige y queda quién lo puso; y nunca se suma con Estook TPV
 *   · Fogón cuenta fotos y preguntas; una foto que no se lee no se cuenta; y corta antes de gastar
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let loQueLee = '';
const modelo = modeloDeMentira(() => loQueLee);

const ROSA = 'rosa@ejemplo.estook.com'; // gerente
const SARA = 'sara@ejemplo.estook.com'; // camarera
const FOTO = {
  tipo: 'image/jpeg',
  base64: Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
    Buffer.alloc(200, 1),
    Buffer.from([0xff, 0xd9]),
  ]).toString('base64'),
};

let rosa: string;
let sara: string;
let local: string;
let organizacion: string;
let hoy: FechaOperativa;

async function sql<T>(consulta: string, parametros: unknown[] = []): Promise<T[]> {
  return (await base.bd.query<T>(consulta, parametros)).rows;
}

const conElPlan = async (plan: string) => {
  await sql(
    `update estook.suscripcion set plan = $1, estado = 'activa', de_la_casa = false
      where organizacion_id = $2`,
    [plan, organizacion],
  );
  // Ya acabado el servicio del día en que se dejó Pro: hasta entonces, el TPV sigue (0198).
  await sql('update estook.suscripcion set tpv_hasta = null where organizacion_id = $1', [
    organizacion,
  ]);
};

const lasCuentas = async (periodo = 'mes') =>
  losDatos<LasCuentas>(await api.consultar(rosa, 'las_cuentas', { periodo }));

const poner = (dias: Record<string, unknown>[], quien = rosa) =>
  api.ejecutar(quien, 'poner_los_totales', { dias });

/** Un día de estos. En año nuevo, ayer no es de este año, pero sí de esta semana o de la pasada. */
const elDia = async (fecha: string) => {
  for (const periodo of ['ano', 'semana', 'semana_pasada']) {
    const dia = (await lasCuentas(periodo)).dias.find((d) => d.fecha === fecha);
    if (dia !== undefined) return dia;
  }
  return undefined;
};

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { fogon: modelo });
  rosa = await api.entrar(ROSA);
  sara = await api.entrar(SARA);
  local = await base.localPorCodigo('bar-centro');
  const [fila] = await sql<{ organizacion_id: string }>(
    'select organizacion_id from estook.local where id = $1',
    [local],
  );
  organizacion = fila?.organizacion_id ?? '';
  await sql('update estook.organizacion set es_ejemplo = false where id = $1', [organizacion]);
  await sql('delete from estook.linea_de_cierre');
  await sql('delete from estook.cierre_de_caja where local_id = $1', [local]);
  await sql('delete from estook.cifra_del_dia where local_id = $1', [local]);
  await sql('update plataforma.fogon set encendido = true where unica');
  await sql(
    `insert into plataforma.fogon_del_cliente (organizacion_id, encendido) values ($1, true)
     on conflict (organizacion_id) do update set encendido = true`,
    [organizacion],
  );
  await conElPlan('gestion');
  hoy = fechaOperativa((await lasCuentas()).hoy);
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('lo que Gestión no lleva', () => {
  const NO: readonly [string, 'consultar' | 'ejecutar', Record<string, unknown>][] = [
    ['la_jornada', 'consultar', {}],
    ['el_resumen', 'consultar', { periodo: 'semana' }],
    ['los_platos', 'consultar', { periodo: 'semana' }],
    ['lo_que_se_vende', 'consultar', { periodo: 'mes' }],
    ['mi_zona', 'consultar', {}],
    ['analizar_mi_zona', 'ejecutar', {}],
    ['cerrar_la_caja', 'ejecutar', { total_centimos: 100 }],
  ];
  const llamar = async ([nombre, como, entrada]: (typeof NO)[number]) =>
    elFallo(
      como === 'consultar'
        ? await api.consultar(rosa, nombre, entrada as Record<string, string>)
        : await api.ejecutar(rosa, nombre, entrada),
    );

  it('la API lo niega, aunque se la llame a pelo', async () => {
    for (const op of NO) expect(await llamar(op), op[0]).toBe('gestion_no_lo_lleva');
    expect(elFallo(await api.consultar(rosa, 'la_cocina'))).toBe('estook_tpv_es_de_pro');
  });

  it('con Pro, esas mismas puertas no cierran nada', async () => {
    await conElPlan('pro');
    for (const op of NO.filter(([, como]) => como === 'consultar')) {
      const [nombre, , entrada] = op;
      const dicho = await api.consultar(rosa, nombre, entrada as Record<string, string>);
      expect(JSON.stringify(dicho), nombre).not.toContain('gestion_no_lo_lleva');
    }
    await conElPlan('gestion');
  });

  it('y la base no lo guarda, lo pida quien lo pida', async () => {
    const meter = (consulta: string) => sql(consulta, [local]);
    const CUENTA = `insert into estook.cuenta (local_id, tipo, nombre) values ($1, 'llevar', 'Laura')`;
    const ZONA = `insert into estook.analisis_de_zona (local_id) values ($1)`;
    for (const consulta of [CUENTA, ZONA]) {
      await expect(meter(consulta)).rejects.toThrow(/gestion_no_lo_lleva/);
    }
    const aparato = (funcion: string) =>
      sql(
        `insert into estook.terminal (local_id, nombre, funcion, huella)
         values ($1, 'Uno', $2, md5(random()::text) || md5(random()::text))`,
        [local, funcion],
      );
    await expect(aparato('caja')).rejects.toThrow(/gestion_no_lo_lleva/);
    // Fichar es de Horarios: sí lo lleva.
    await expect(aparato('fichar')).resolves.toBeDefined();
  });

  it('la casa y los locales de ejemplo lo tienen todo, también con este plan', async () => {
    await sql('update estook.suscripcion set de_la_casa = true where organizacion_id = $1', [
      organizacion,
    ]);
    const dicho = await api.consultar(rosa, 'la_jornada', {});
    expect(JSON.stringify(dicho)).not.toContain('gestion_no_lo_lleva');
    await conElPlan('gestion');
  });
});

describe('el total del día', () => {
  it('quien no ve las ventas no lo pone ni lo mira', async () => {
    expect(elFallo(await poner([{ fecha: hoy, total_centimos: 100 }], sara))).toBe('sin_permiso');
    expect(elFallo(await api.consultar(sara, 'las_cuentas', {}))).toBe('sin_permiso');
  });

  it('se pone, y sale sin IVA y con quién lo puso', async () => {
    const ayer = masDias(hoy, -1);
    losDatos(await poner([{ fecha: ayer, total_centimos: 254_100, tickets: 74, origen: 'foto' }]));
    const dia = await elDia(ayer);
    expect(dia).toMatchObject({
      como: 'con_total',
      origen: 'total',
      totalConIva: 254_100,
      vendido: 231_000,
      corregido: false,
    });
    expect(dia?.quien).toMatch(/Rosa/);
  });

  it('se corrige escribiéndolo otra vez, y queda lo que había', async () => {
    const ayer = masDias(hoy, -1);
    losDatos(await poner([{ fecha: ayer, total_centimos: 110_000 }]));
    expect(await elDia(ayer)).toMatchObject({ vendido: 100_000, corregido: true });
    const [reapertura] = await sql<{ motivo: string }>(
      'select motivo from estook.reapertura_de_jornada where local_id = $1',
      [local],
    );
    expect(reapertura?.motivo).toBe('Total corregido. Antes: 2541,00 €');
    // Guardar otra vez lo mismo no es corregir.
    const otra = losDatos<{ dias: { corregido: boolean }[] }>(
      await poner([{ fecha: ayer, total_centimos: 110_000 }]),
    );
    expect(otra.dias[0]?.corregido).toBe(false);
  });

  it('un día que no se abrió no es un día sin poner, y si luego se pone lo vendido, se abrió', async () => {
    const dia = masDias(hoy, -2);
    losDatos(await poner([{ fecha: dia, total_centimos: 0, no_se_abrio: true }]));
    expect(await elDia(dia)).toMatchObject({ como: 'no_se_abrio', vendido: 0 });
    losDatos(await poner([{ fecha: dia, total_centimos: 55_000 }]));
    expect(await elDia(dia)).toMatchObject({ como: 'con_total', vendido: 50_000 });
  });

  it('cero sin decir que no se abrió, mañana o hace dos años: no', async () => {
    expect(elFallo(await poner([{ fecha: hoy, total_centimos: 0 }]))).toBe('faltan_datos');
    for (const fecha of [masDias(hoy, 1), masDias(hoy, -800)]) {
      expect(elFallo(await poner([{ fecha, total_centimos: 100 }]))).toBe('faltan_datos');
    }
  });

  it('dice qué días faltan, y varios se ponen a la vez', async () => {
    const primero = masDias(hoy, -5);
    losDatos(await poner([{ fecha: primero, total_centimos: 22_000 }]));
    expect((await lasCuentas()).faltan).toEqual([masDias(hoy, -4), masDias(hoy, -3)]);
    losDatos(
      await poner([
        { fecha: masDias(hoy, -3), total_centimos: 33_000 },
        { fecha: masDias(hoy, -4), total_centimos: 0, no_se_abrio: true },
      ]),
    );
    expect((await lasCuentas()).faltan).toEqual([]);
  });

  it('en Pro no se usa: el día se cierra en Servicio', async () => {
    await conElPlan('pro');
    expect(elFallo(await poner([{ fecha: hoy, total_centimos: 100 }]))).toBe('ya_hecho');
    await conElPlan('gestion');
  });

  it('un día cerrado con Estook TPV no se pisa a mano', async () => {
    const dia = masDias(hoy, -6);
    await sql(
      `insert into estook.cierre_de_caja (local_id, fecha_operativa, total_centimos, origen)
       values ($1, $2::date, 5000, 'tpv')`,
      [local, dia],
    );
    expect(elFallo(await poner([{ fecha: dia, total_centimos: 100 }]))).toBe('ya_hecho');
  });
});

describe('Fogón, por fotos y preguntas', () => {
  const UN_Z = JSON.stringify({
    fecha: '',
    total: 2541,
    efectivo: 612,
    tarjeta: 1929,
    otros: 0,
    tickets: 74,
    comensales: 0,
    lineas: [],
  });
  const queda = async () =>
    losDatos<{ queda: { gestion: { fotos: { usadas: number }; preguntas: { usadas: number } } } }>(
      await api.consultar(rosa, 'fogon_y_yo'),
    ).queda.gestion;
  const leerElZ = () => api.ejecutar(rosa, 'leer_el_cierre_con_fogon', { foto: FOTO });
  const gastar = (fotos: number, preguntas: number, coste: number) =>
    sql(
      `insert into estook.llamada_a_fogon (organizacion_id, local_id, que, modelo, creditos, fotos, preguntas, coste_micro_euros)
       values ($1, $2, 'preguntar', 'de-mentira', 1, $3, $4, $5)`,
      [organizacion, local, fotos, preguntas, coste],
    );
  const vaciar = () => sql('truncate estook.llamada_a_fogon');

  it('una foto leída cuenta una; una que no se lee cuesta, pero no se cuenta', async () => {
    loQueLee = UN_Z;
    losDatos(await leerElZ());
    expect(await queda()).toMatchObject({ fotos: { usadas: 1 }, preguntas: { usadas: 0 } });
    loQueLee = JSON.stringify({ ...(JSON.parse(UN_Z) as object), total: 0 });
    expect(elFallo(await leerElZ())).toBe('faltan_datos');
    expect(await queda()).toMatchObject({ fotos: { usadas: 1 } });
    const [cuantas] = await sql<{ n: number }>(
      'select count(*)::int as n from estook.llamada_a_fogon where coste_micro_euros > 0',
    );
    expect(cuantas?.n).toBe(2);
  });

  it('una pregunta gasta de las preguntas', async () => {
    loQueLee = 'Todo bien.';
    losDatos(
      await api.ejecutar(rosa, 'preguntar_a_fogon', { pregunta: '¿Qué pido hoy?', donde: '' }),
    );
    expect(await queda()).toMatchObject({ fotos: { usadas: 1 }, preguntas: { usadas: 1 } });
  });

  it('acabadas las fotos, no se llama al modelo; las preguntas siguen', async () => {
    await vaciar();
    await gastar(CUPO_DE_GESTION.fotos, 0, 1);
    const antes = modelo.pedidas.length;
    const no = await leerElZ();
    expect(JSON.stringify(no)).toMatch(/120 fotos de este mes. Vuelven el 1 de/);
    expect(modelo.pedidas).toHaveLength(antes);
    loQueLee = 'Sí.';
    losDatos(
      await api.ejecutar(rosa, 'preguntar_a_fogon', { pregunta: '¿Sigues ahí?', donde: '' }),
    );
  });

  it('a los 50 céntimos corta, aunque queden fotos', async () => {
    await vaciar();
    await gastar(3, 0, CUPO_DE_GESTION.microEuros);
    expect(JSON.stringify(await leerElZ())).toMatch(/tope de este mes/);
  });

  it('al 80 % de las fotos avisa, aunque no haya preguntado nada', async () => {
    await vaciar();
    const casi = async () =>
      losDatos<{ casiSinCreditos: boolean }>(await api.consultar(rosa, 'fogon_y_yo'))
        .casiSinCreditos;
    await gastar(95, 0, 1);
    expect(await casi()).toBe(false);
    await gastar(1, 0, 1);
    expect(await casi()).toBe(true);
  });

  it('y al subir a Pro, lo gastado con Gestión no le quita créditos', async () => {
    await vaciar();
    await gastar(100, 20, 300_000);
    await conElPlan('pro');
    const { queda: enPro } = losDatos<{
      queda: { mes: number; delMes: number; gestion?: unknown };
    }>(await api.consultar(rosa, 'fogon_y_yo'));
    expect(enPro).toMatchObject({ mes: 500, delMes: 500 });
    expect(enPro.gestion).toBeUndefined();
    await conElPlan('gestion');
  });

  it('lo gastado con otro plan no le quita fotos', async () => {
    await vaciar();
    await sql(
      `insert into estook.llamada_a_fogon (organizacion_id, local_id, que, modelo, creditos, coste_micro_euros)
       values ($1, $2, 'leer_albaran', 'de-mentira', 3, 900000)`,
      [organizacion, local],
    );
    loQueLee = UN_Z;
    losDatos(await leerElZ());
    expect(await queda()).toMatchObject({ fotos: { usadas: 1 } });
  });
});

describe('nunca se suma dos veces', () => {
  it('un día con ventas de Estook TPV cuenta las suyas; los demás, su total', async () => {
    const bar = await levantarUnBar();
    try {
      const cuenta = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
      await bar.cobrar(cuenta, { importe: 2200 });
      const token = await bar.enEstook();
      const lee = async (periodo: string) =>
        losDatos<LasCuentas>(await bar.api.consultar(token, 'las_cuentas', { periodo }));
      const { hoy: elHoy } = await lee('semana');
      // Hoy, además de la mesa, alguien puso un total a mano; ayer solo hay total, de cuando iba sin TPV.
      const ayer = masDias(fechaOperativa(elHoy), -1);
      await bar.comoDuena('delete from estook.linea_de_cierre');
      await bar.comoDuena('delete from estook.cierre_de_caja where local_id = $1', [bar.local]);
      await bar.comoDuena(
        `insert into estook.cierre_de_caja (local_id, fecha_operativa, total_centimos, origen)
         values ($1, $2::date, 99900, 'a_mano'), ($1, $3::date, 11000, 'foto')`,
        [bar.local, elHoy, ayer],
      );
      const cuentas = await lee('ano');
      // Y las dos últimas semanas: en año nuevo, ayer ya no es de este año.
      const deLasSemanas = [...(await lee('semana_pasada')).dias, ...(await lee('semana')).dias];
      const de = (fecha: string) => deLasSemanas.find((d) => d.fecha === fecha);
      expect(de(elHoy)).toMatchObject({ origen: 'tpv', totalConIva: 2200, vendido: 2000 });
      expect(de(ayer)).toMatchObject({ origen: 'total', totalConIva: 11_000, vendido: 10_000 });
      expect(cuentas.vendido).toBe(cuentas.dias.reduce((s, d) => s + (d.vendido ?? 0), 0));
      // Y Negocio, que suma el mes de otra forma, dice lo mismo.
      const negocio = losDatos<{
        cifras: { ventas: { ahora: number | null } };
      }>(await bar.api.consultar(token, 'lo_que_se_vende', { periodo: 'mes', del: elHoy }));
      expect(negocio.cifras.ventas.ahora).toBe((await lee('mes')).vendido);
      // Y por semanas, también suman los dos: los días de esta semana y la del día de solo total.
      const deLaSemana = (del: string) =>
        deLasSemanas
          .filter((d) => d.fecha >= del && d.fecha < masDias(fechaOperativa(del), 7))
          .reduce((s, d) => s + (d.vendido ?? 0), 0);
      const { ahora } = losDatos<{ ahora: { vendido: number } }>(
        await bar.api.consultar(token, 'el_resumen', { periodo: 'semana', del: elHoy }),
      );
      expect(ahora.vendido).toBe(deLaSemana(elLunesDe(fechaOperativa(elHoy))));
    } finally {
      await bar.base.cerrar();
    }
  }, 60_000);
});
