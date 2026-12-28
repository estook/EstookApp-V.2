import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { cobrarLaMesaEscrita } from './un-cobro-escrito.ts';

/**
 * **Negocio › Personal y los objetivos de Equipo › Personas** (0142, 0143, 0240 y 0241), contra la base:
 *
 *   · quien lleva el local ve a todo el equipo, con lo que vende cada uno de sus mesas y lo que cuesta
 *   · los objetivos: el de todos, uno distinto para quien haga falta, y de platos
 *   · la camarera ve **solo lo suyo**, y nada si el gerente lo oculta, a todos o solo a ella
 *   · quien no pone objetivos ni los ve ni los cambia; y a otra persona, ni se la nombra
 *   · de cada 100 € vendidos, lo que se va en personal en las comidas y en las cenas
 */
let base: BaseDePrueba;
let api: ApiDePrueba;

/** Martes 20-oct-2026, a las 22:00 en Madrid. */
const AHORA = new Date('2026-10-20T20:00:00Z');
const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro
const SARA = 'sara@ejemplo.estook.com'; // camarera de Bar Centro
const MARCOS = 'marcos@ejemplo.estook.com'; // cocinero de Bar Centro
const PABLO = 'pablo@ejemplo.estook.com'; // gerente de Casa Lola, otra empresa

let local: string;
let sara: string;
let rosa: string;
let marcos: string;
let postres: string;
let tarta: string;

/** Una mesa liberada hoy, de quien se diga, con un plato. */
async function unaMesaDe(
  camarero: string,
  plato: { nombre: string; id?: string; cantidad: number; precio: number },
  { pedida = '2026-10-20T19:05:00Z', donde = local } = {},
) {
  const { rows } = await base.bd.query<{ id: string }>(
    `insert into estook.cuenta (local_id, tipo, nombre, personas, camarero_id, abierta_en, liberada_en)
     values ($1, 'para_llevar', 'Prueba', 2, $2, $3, '2026-10-20T19:50:00Z')
     returning id`,
    [donde, camarero, pedida],
  );
  await base.bd.query(
    `insert into estook.linea_de_cuenta
       (id, cuenta_id, local_id, plato_id, nombre, cantidad, precio_centimos, destino, pase, pedida_en)
     values (gen_random_uuid(), $1, $2, $3, $4, $5, $6, 'cocina', 1, $7)`,
    [rows[0]?.id, donde, plato.id ?? null, plato.nombre, plato.cantidad, plato.precio, pedida],
  );
  // Lo vendido es lo cobrado (M20C · 1, 0156).
  await cobrarLaMesaEscrita(base, donde, rows[0]?.id ?? '', '2026-10-20T19:50:00Z');
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { ahora: () => AHORA });
  local = await base.localPorCodigo('bar-centro');
  sara = await base.personaPorCorreo(SARA);
  rosa = await base.personaPorCorreo(ROSA);
  marcos = await base.personaPorCorreo(MARCOS);
  postres =
    (
      await base.bd.query<{ id: string }>(
        `insert into estook.seccion_de_carta (local_id, nombre) values ($1, 'Dulces de la casa') returning id`,
        [local],
      )
    ).rows[0]?.id ?? '';
  tarta =
    (
      await base.bd.query<{ id: string }>(
        `insert into estook.plato (local_id, seccion_id, nombre, precio_centimos)
         values ($1, $2, 'Tarta de la abuela', 990) returning id`,
        [local, postres],
      )
    ).rows[0]?.id ?? '';
  // Sara, dos mesas: una en las comidas; Rosa, una.
  await unaMesaDe(sara, { nombre: 'Tarta de la abuela', id: tarta, cantidad: 2, precio: 990 });
  await unaMesaDe(
    sara,
    { nombre: 'Entrecot', cantidad: 1, precio: 2200 },
    { pedida: '2026-10-20T12:30:00Z' },
  );
  await unaMesaDe(rosa, { nombre: 'Tarta de la abuela', id: tarta, cantidad: 1, precio: 990 });
}, 60_000);

afterAll(async () => {
  await base.cerrar();
});

interface ElPersonal {
  coste: {
    importe: { ahora: number };
    deLoVendido: { ahora: number | null };
    sinSueldo: number;
  } | null;
  minutos: number;
  personas: {
    personaId: string;
    ventas: number;
    mesas: number;
    objetivo: { periodo: string; centimos: number } | null;
    objetivoSuyo: boolean;
    meta: number | null;
    metaHastaHoy: number | null;
    platos: { nombre: string; uds: number }[];
  }[];
  servicios: { dia: number; cual: string; veces: number; vendido: number; coste: number }[] | null;
}
interface MiObjetivo {
  hay: boolean;
  objetivo: { periodo: string; centimos: number } | null;
  lleva: number;
  tocaLlevar: number | null;
  platos: { nombre: string; unidades: number; lleva: number } | null;
}
interface LaVentana {
  suyo: { centimos: number } | null;
  loVe: boolean;
  mes: { lleva: number; antes: number | null };
  platos: { nombre: string; lleva: number } | null;
}

const semana = { periodo: 'semana', del: '2026-10-20' };
const elPersonal = async (quien: string, entrada: Record<string, string> = semana) =>
  api.consultar(await api.entrar(quien), 'el_personal', entrada);
const poner = async (quien: string, que: 'todos' | 'alguien', entrada: unknown) =>
  api.ejecutar(await api.entrar(quien), `poner_el_objetivo_de_${que}`, entrada as never);
const elMio = async (quien: string) =>
  losDatos<MiObjetivo>(await api.consultar(await api.entrar(quien), 'mi_objetivo', {}));

describe('lo que vende cada uno', () => {
  it('quien lleva el local ve a todo el equipo, de mayor a menor', async () => {
    const lo = losDatos<ElPersonal>(await elPersonal(ROSA));
    expect(lo.personas.map((p) => p.personaId)).toEqual([sara, rosa]);
    // 2 × 9,90 + 22,00 = 41,80 € con IVA; al 10 %, 38,00 € sin él.
    expect(lo.personas[0]).toMatchObject({ ventas: 3800, mesas: 2, objetivo: null });
    expect(lo.personas[0]?.platos).toEqual([
      expect.objectContaining({ nombre: 'Tarta de la abuela', uds: 2 }),
      expect.objectContaining({ nombre: 'Entrecot', uds: 1 }),
    ]);
  });

  it('ver las ventas no basta: ni el jefe de cocina, ni la camarera, ni otra empresa', async () => {
    // Luis lleva la cocina del Bar Puerto y ve sus ventas (0041), pero no lleva el local.
    expect(elFallo(await elPersonal('luis@ejemplo.estook.com'))).toBe('sin_permiso');
    expect(elFallo(await elPersonal(SARA))).toBe('sin_permiso');
    const deOtra = losDatos<ElPersonal>(await elPersonal(PABLO));
    expect(deOtra.personas.map((p) => p.personaId)).not.toContain(sara);
  });

  it('las comidas y las cenas, cada una con lo vendido y lo que costó su gente', async () => {
    // Sara, de 14:00 a 20:00 a 10 € la hora: tres horas antes de las cinco y tres después.
    await base.bd.query(
      `insert into estook.fichaje (persona_id, local_id, entro_en, entro_sin_donde, salio_en, salio_sin_donde, fecha_operativa)
       values ($1, $2, '2026-10-20T12:00:00Z', 'aparato', '2026-10-20T18:00:00Z', 'aparato', '2026-10-20')`,
      [sara, local],
    );
    await base.bd.query(`delete from estook.retribucion where persona_id = $1`, [sara]);
    await base.bd.query(
      `insert into estook.retribucion (persona_id, organizacion_id, local_id, forma, importe_centimos, desde)
       select $1, l.organizacion_id, l.id, 'por_hora', 1000, '2026-01-01' from estook.local l where l.id = $2`,
      [sara, local],
    );
    const lo = losDatos<ElPersonal>(await elPersonal(ROSA, { periodo: 'dia', del: '2026-10-20' }));
    const martes = lo.servicios?.filter((s) => s.dia === 2);
    expect(martes).toEqual([
      expect.objectContaining({ cual: 'comidas', veces: 1, vendido: 2000, coste: 3000 }),
      // 2 tartas de Sara y 1 de Rosa: 29,70 € con IVA.
      expect.objectContaining({ cual: 'cenas', veces: 1, vendido: 2700, coste: 3000 }),
    ]);
    expect(lo.coste?.importe.ahora).toBe(6000);
    expect(lo.minutos).toBe(360);
  });
});

describe('los objetivos', () => {
  it('el de todos, al mes; mirando la semana, repartido por días (0143)', async () => {
    losDatos(
      await poner(ROSA, 'todos', { periodo: 'mes', centimos: 400_000, cada_uno_lo_ve: true }),
    );
    losDatos(
      await poner(ROSA, 'alguien', {
        persona_id: rosa,
        suyo: { periodo: 'mes', centimos: 200_000 },
        lo_ve: true,
        platos: null,
      }),
    );
    const lo = losDatos<ElPersonal>(await elPersonal(ROSA));
    // 4.000 € × 7 / 31 (octubre), y a estas alturas, martes, el segundo día de siete.
    expect(lo.personas.find((p) => p.personaId === sara)).toMatchObject({
      objetivo: { periodo: 'mes', centimos: 400_000 },
      objetivoSuyo: false,
      meta: 90_323,
      metaHastaHoy: 25_807,
    });
    expect(lo.personas.find((p) => p.personaId === rosa)).toMatchObject({
      objetivoSuyo: true,
      meta: 45_161,
    });
  });

  it('la camarera ve en su Panel solo lo suyo', async () => {
    expect(await elMio(SARA)).toMatchObject({
      hay: true,
      objetivo: { periodo: 'mes', centimos: 400_000 },
      lleva: 3800,
      platos: null,
    });
    const token = await api.entrar(SARA);
    expect(elFallo(await api.consultar(token, 'los_objetivos_del_equipo', {}))).toBe('sin_permiso');
    expect(
      elFallo(await api.consultar(token, 'el_objetivo_de_alguien', { persona_id: rosa })),
    ).toBe('sin_permiso');
    expect(
      elFallo(await poner(SARA, 'todos', { periodo: 'mes', centimos: 100, cada_uno_lo_ve: true })),
    ).toBe('sin_permiso');
  });

  it('unos platos: de una sección o de uno, con los que lleva', async () => {
    const conPostres = {
      persona_id: sara,
      suyo: null,
      lo_ve: true,
      platos: { plato_id: null, seccion_id: postres, unidades: 40, periodo: 'mes' },
    };
    losDatos(await poner(ROSA, 'alguien', conPostres));
    expect((await elMio(SARA)).platos).toMatchObject({
      nombre: 'Dulces de la casa',
      unidades: 40,
      lleva: 2,
    });
    losDatos(
      await poner(ROSA, 'alguien', {
        ...conPostres,
        platos: { plato_id: tarta, seccion_id: null, unidades: 10, periodo: 'semana' },
      }),
    );
    const ventana = losDatos<LaVentana>(
      await api.consultar(await api.entrar(ROSA), 'el_objetivo_de_alguien', { persona_id: sara }),
    );
    expect(ventana).toMatchObject({
      suyo: null,
      loVe: true,
      mes: { lleva: 3800, antes: null },
      platos: { nombre: 'Tarta de la abuela', lleva: 2 },
    });
    // Las dos cosas a la vez, no.
    expect(
      elFallo(
        await poner(ROSA, 'alguien', {
          ...conPostres,
          platos: { plato_id: tarta, seccion_id: postres, unidades: 1, periodo: 'mes' },
        }),
      ),
    ).toBe('faltan_datos');
  });

  it('ocultárselo a una persona no se lo oculta a las demás, y al revés', async () => {
    const deSara = (lo_ve: boolean) =>
      poner(ROSA, 'alguien', { persona_id: sara, suyo: null, lo_ve, platos: null });
    losDatos(await deSara(false));
    expect(await elMio(SARA)).toMatchObject({ hay: false, objetivo: null, lleva: 0, platos: null });
    expect((await elMio(ROSA)).hay).toBe(true);
    // A nadie, menos a Sara.
    losDatos(
      await poner(ROSA, 'todos', { periodo: 'mes', centimos: 400_000, cada_uno_lo_ve: false }),
    );
    expect((await elMio(ROSA)).hay).toBe(false);
    losDatos(await deSara(true));
    expect((await elMio(SARA)).hay).toBe(true);
    // Y como dice lo mismo que el de todos, no queda guardado: seguirá lo que diga ese.
    losDatos(await deSara(false));
    const { rows } = await base.bd.query(
      `select 1 from estook.objetivo_de_venta where local_id = $1 and persona_id = $2`,
      [local, sara],
    );
    expect(rows).toHaveLength(0);
  });

  it('ni a la cocina, ni a alguien de otra empresa, ni con la carta de otro', async () => {
    const equipo = losDatos<{ personas: string[] }>(
      await api.consultar(await api.entrar(ROSA), 'los_objetivos_del_equipo', {}),
    );
    expect(equipo.personas).toContain(sara);
    expect(equipo.personas).not.toContain(marcos);
    const pablo = await base.personaPorCorreo(PABLO);
    for (const persona_id of [marcos, pablo]) {
      expect(
        elFallo(
          await poner(ROSA, 'alguien', {
            persona_id,
            suyo: { periodo: 'mes', centimos: 100_000 },
            lo_ve: true,
            platos: null,
          }),
        ),
      ).toBe('no_existe');
    }
    // Pablo, con una persona suya no: ni ve la de Bar Centro ni su carta.
    expect(
      elFallo(
        await poner(PABLO, 'alguien', {
          persona_id: pablo,
          suyo: null,
          lo_ve: true,
          platos: { plato_id: tarta, seccion_id: null, unidades: 5, periodo: 'mes' },
        }),
      ),
    ).toBe('no_existe');
  });

  it('un pedido de una plataforma no es de quien lo aceptó, ni para el gerente ni en su Panel', async () => {
    const deSara = async () =>
      losDatos<ElPersonal>(await elPersonal(ROSA)).personas.find((p) => p.personaId === sara);
    const antes = await deSara();
    const { rows } = await base.bd.query<{ id: string }>(
      `insert into estook.cuenta (local_id, tipo, nombre, camarero_id, abierta_en, liberada_en)
       values ($1, 'reparto', 'Uber 7K2QF', $2, '2026-10-20T19:05:00Z', '2026-10-20T19:50:00Z')
       returning id`,
      [local, sara],
    );
    await base.bd.query(
      `insert into estook.linea_de_cuenta
         (id, cuenta_id, local_id, nombre, cantidad, precio_centimos, destino, pedida_en)
       values (gen_random_uuid(), $1, $2, 'Pedido de Uber Eats 7K2QF', 1, 5500, 'ninguno',
               '2026-10-20T19:05:00Z')`,
      [rows[0]?.id, local],
    );
    await base.bd.query(
      `insert into estook.pedido_de_uber
         (id, local_id, cuenta_id, codigo, estado, llego_en, aceptado_en, total_centimos,
          sin_iva_centimos, comision_porcentaje, comision_centimos, envase_centimos)
       values ('uno-de-prueba', $1, $2, '7K2QF', 'aceptado', '2026-10-20T19:05:00Z',
               '2026-10-20T19:05:00Z', 5500, 5000, 30, 1650, 0)`,
      [local, rows[0]?.id],
    );
    const ahora = await deSara();
    expect(ahora).toMatchObject({ ventas: antes?.ventas, mesas: antes?.mesas });
    losDatos(
      await poner(ROSA, 'alguien', { persona_id: sara, suyo: null, lo_ve: true, platos: null }),
    );
    losDatos(
      await poner(ROSA, 'todos', { periodo: 'mes', centimos: 400_000, cada_uno_lo_ve: true }),
    );
    expect((await elMio(SARA)).lleva).toBe(ahora?.ventas);
  });
});
