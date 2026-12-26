import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { losDatos, montarLaApi } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { montarUnServicio } from './un-servicio-de-verdad.ts';

/**
 * **Que un año de ventas no pese** (0203, la migración 0179): las reglas de quién ve cada documento
 * preguntaban por todos los de todas las empresas, y «lo que hay» leía el libro entero. Ahora van por su
 * índice, y aquí se comprueba lo que importa: **contestan lo mismo que antes, a cada persona**.
 */
let base: BaseDePrueba;

const q = async <T = Record<string, unknown>>(t: string, p: unknown[] = []) =>
  (await base.bd.query<T>(t, p)).rows;

beforeAll(async () => {
  base = await levantarBase();
  const api = montarLaApi(base.bd, {
    facturacion: verifactiDeMentira(),
    almacen: almacenEnMemoria(),
  });
  // Tres productos con varias líneas cada uno, y en un orden que no es el de su nombre.
  const rosa = await api.entrar('rosa@ejemplo.estook.com');
  const productos: string[] = [];
  for (const [nombre, cantidad] of [
    ['Zanahoria', 9],
    ['Ajo', 4],
    ['Menta', 2],
  ] as const) {
    productos.push(
      losDatos<{ productoId: string }>(
        await api.ejecutar(rosa, 'crear_producto', {
          nombre,
          unidad_de_uso: 'kg',
          factor: 1,
          cantidad_inicial: cantidad,
          precio_centimos: 200,
        }),
      ).productoId,
    );
  }
  for (const producto_id of [...productos, ...productos.slice(0, 2)].reverse()) {
    losDatos(await api.ejecutar(rosa, 'apuntar_salida', { producto_id, cuanto: 1 }));
  }
  // Un local con su ticket, su devolución y sus cobros.
  await montarUnServicio(api, base, {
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

/** Lo que cuelga de un documento, y por qué columna. */
const LO_DE_CADA_DOCUMENTO = [
  ['facturacion.registro', 'documento_id'],
  ['facturacion.envio', 'documento_id'],
  ['facturacion.rectificacion', 'documento_id'],
  ['facturacion.codigo_de_ticket', 'documento_id'],
  ['facturacion.canje', 'factura_id'],
  ['facturacion.anulacion', 'documento_id'],
] as const;

describe('quién ve cada documento (0179)', () => {
  it('cada persona ve los mismos que con la regla de antes, y lo de cada uno', async () => {
    const [cuantos] = await q<{ n: number }>(
      `select count(*)::int as n from facturacion.documento`,
    );
    expect(cuantos?.n).toBeGreaterThan(1);
    const personas = await q<{ id: string; nombre: string }>(
      `select id::text as id, nombre from estook.persona`,
    );
    const ven = new Set<number>();
    for (const persona of [...personas, { id: null, nombre: 'nadie' }]) {
      // La regla de antes, preguntada como la dueña de la base (sin políticas) con esa persona puesta.
      await q(`select set_config('estook.persona_id', $1, false)`, [persona.id ?? '']);
      const antes = await q<{ id: string }>(
        `select id::text as id from facturacion.documento
          where facturacion.lo_puede_ver(local_id) order by 1`,
      );
      const suyos = antes.map((d) => d.id);
      const deCadaTabla: number[] = [];
      for (const [tabla, columna] of LO_DE_CADA_DOCUMENTO) {
        const [n] = await q<{ n: number }>(
          `select count(*)::int as n from ${tabla} where ${columna} = any ($1::uuid[])`,
          [suyos],
        );
        deCadaTabla.push(n?.n ?? -1);
      }
      await base.comoPersona(persona.id, async () => {
        const ahora = await q<{ id: string }>(
          `select id::text as id from facturacion.documento order by 1`,
        );
        expect(
          ahora.map((d) => d.id),
          persona.nombre,
        ).toEqual(suyos);
        for (const [i, [tabla]] of LO_DE_CADA_DOCUMENTO.entries()) {
          const [n] = await q<{ n: number }>(`select count(*)::int as n from ${tabla}`);
          expect(n?.n, `${persona.nombre}, ${tabla}`).toBe(deCadaTabla[i]);
        }
      });
      ven.add(suyos.length);
    }
    // Para que la prueba diga algo: hay quien los ve y quien no ve ninguno.
    expect(ven.has(0)).toBe(true);
    expect(ven.size).toBeGreaterThan(1);
  });

  it('y los platos de cada cobro, quien ve ese cobro', async () => {
    const personas = await q<{ id: string; nombre: string }>(
      `select id::text as id, nombre from estook.persona`,
    );
    for (const persona of personas) {
      await base.comoPersona(persona.id, async () => {
        const [suma] = await q<{ con_su_cobro: number; todos: number }>(
          `select count(c.id)::int as con_su_cobro, count(*)::int as todos
             from estook.cobro_de_linea l left join estook.cobro c on c.id = l.cobro_id`,
        );
        expect(suma?.todos, persona.nombre).toBe(suma?.con_su_cobro);
        const [cobros] = await q<{ n: number }>(`select count(*)::int as n from estook.cobro`);
        expect((suma?.todos ?? 0) > 0, persona.nombre).toBe((cobros?.n ?? 0) > 0);
      });
    }
  });

  it('ninguna regla vuelve a hacer la lista de todos los documentos ni de todos los cobros', async () => {
    const lasQueSi = await q<{ cual: string }>(
      // Las de leer **y las de escribir** (0205): la de apuntar los platos de un cobro hacía la lista de
      // todos los cobros de todas las empresas, y cobrar tardaba tres segundos con un año.
      `select tablename || ' · ' || policyname as cual from pg_policies
        where coalesce(qual, '') || ' ' || coalesce(with_check, '')
              ~* 'in \\( *select +[a-z_]+\\.id\\s+from +(estook|facturacion)\\.(documento|cobro|cuenta|linea_de_cuenta|anulacion|peticion_a_la_caja|pedido_de_compra)'`,
    );
    expect(lasQueSi).toEqual([]);
  });
});

/** Lo de la caja y lo de la sala: la regla de antes, por fila, y la función que la pregunta de una vez. */
const DE_UNA_VEZ = [
  ['ve_la_caja', 'locales_de_la_caja', ['cobro', 'pago', 'turno_de_caja', 'movimiento_de_caja']],
  ['lleva_el_servicio', 'locales_del_servicio', ['cuenta', 'linea_de_cuenta', 'pase']],
] as const;

describe('la caja y la sala: el permiso, una vez y no por fila (0181)', () => {
  it('cada persona, y una pantalla de cocina sin nadie, ven lo mismo que con la regla de antes', async () => {
    const personas = await q<{ id: string; nombre: string }>(
      `select id::text as id, nombre from estook.persona`,
    );
    const [local] = await q<{ id: string }>(
      `select l.id::text as id from estook.local l
        where exists (select 1 from estook.cuenta c where c.local_id = l.id) limit 1`,
    );
    const [pantalla] = await q<{ id: string }>(
      `insert into estook.terminal (local_id, nombre, funcion, huella)
       values ($1::uuid, 'Pantalla de cocina', 'cocina', repeat('d', 64))
       returning id::text as id`,
      [local?.id],
    );
    const quienes = [
      ...personas.map((p) => ({ ...p, pantalla: '' })),
      { id: null, nombre: 'nadie', pantalla: '' },
      { id: null, nombre: 'la pantalla', pantalla: pantalla?.id ?? '' },
    ];
    const ven = new Map<string, Set<boolean>>();
    for (const quien of quienes) {
      await q(
        `select set_config('estook.persona_id', $1, false),
                      set_config('estook.pantalla_id', $2, false)`,
        [quien.id ?? '', quien.pantalla],
      );
      const antes = new Map<string, number>();
      for (const [regla, , tablas] of DE_UNA_VEZ) {
        for (const tabla of tablas) {
          const [n] = await q<{ n: number }>(
            `select count(*)::int as n from estook.${tabla} t where estook.${regla}(t.local_id)`,
          );
          antes.set(tabla, n?.n ?? -1);
        }
      }
      await base.comoPersona(quien.id, async () => {
        for (const [, , tablas] of DE_UNA_VEZ) {
          for (const tabla of tablas) {
            const [n] = await q<{ n: number }>(`select count(*)::int as n from estook.${tabla}`);
            expect(n?.n, `${quien.nombre}, ${tabla}`).toBe(antes.get(tabla));
            const visto = ven.get(tabla) ?? new Set<boolean>();
            ven.set(tabla, visto.add((n?.n ?? 0) > 0));
          }
        }
      });
      if (quien.nombre === 'la pantalla') expect(antes.get('cuenta')).toBeGreaterThan(0);
    }
    await q(`select set_config('estook.pantalla_id', '', false)`);
    // Para que la prueba diga algo: de cada tabla hay quien ve y quien no ve nada.
    for (const [tabla, visto] of ven) expect([tabla, visto.size]).toEqual([tabla, 2]);
  });

  it('ninguna regla de lo que crece cada día vuelve a preguntar el permiso en cada fila', async () => {
    const tablas = DE_UNA_VEZ.flatMap(([, , t]) => [...t]);
    const lasQueSi = await q<{ cual: string }>(
      `select tablename || ' · ' || policyname as cual from pg_policies
        where schemaname = 'estook' and cmd = 'SELECT' and tablename = any ($1::text[])
          and qual ~* '(ve_la_caja|lleva_el_servicio|puede_ver|puede_editar) *\\('`,
      [tablas],
    );
    expect(lasQueSi).toEqual([]);
  });
});

describe('las preguntas de permiso (0181)', () => {
  it('las que usan las reglas se recuerdan: ninguna se prepara entera cada vez', async () => {
    // Una función `security definer` en `language sql` se prepara desde cero en cada llamada, y las de las
    // reglas se llaman en todas las consultas: era casi la mitad del trabajo de la base (lección 364).
    const lasQueNo = await q<{ cual: string }>(
      `select distinct n.nspname || '.' || p.proname as cual
         from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
         join pg_language l on l.oid = p.prolang
         join pg_policies r on concat(r.qual, ' ', r.with_check) ~ ('\\m' || p.proname || '\\M *\\(')
        where n.nspname in ('estook', 'facturacion') and p.prosecdef and l.lanname = 'sql'`,
    );
    expect(lasQueNo).toEqual([]);
  });
});

describe('lo vendido, entre dos fechas (0181)', () => {
  it('se busca con las fechas de cada vez, también a la sexta: si no, vuelve a leer el año entero', async () => {
    // Desde la sexta llamada en la misma conexión, la base puede quedarse con un camino para «cualquier
    // fecha». Con doce restaurantes de un año, el Panel pasaba de 0,4 a 10 segundos (lección 365).
    const plan = await q<{ cual: string; plan: string | null }>(
      `select p.proname as cual,
              (select x from unnest(p.proconfig) x where x like 'plan_cache_mode=%') as plan
         from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'estook' and p.proname in ('las_lineas_vendidas', 'las_mesas_del_servicio')
        order by 1`,
    );
    expect(plan).toEqual([
      { cual: 'las_lineas_vendidas', plan: 'plan_cache_mode=force_custom_plan' },
      { cual: 'las_mesas_del_servicio', plan: 'plan_cache_mode=force_custom_plan' },
    ]);
  });
});

describe('con muchos restaurantes, cada uno lee solo lo suyo (0181)', () => {
  const aplicacion = fileURLToPath(new URL('../../servidor/aplicacion', import.meta.url));
  const ficheros = readdirSync(aplicacion, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.prueba.ts'))
    .map((f) => ({ f, texto: readFileSync(join(aplicacion, f), 'utf8') }));

  it('nadie busca una fila por un número que saca allí mismo de un texto', () => {
    // Con las reglas de cada fila puestas, la base no puede usar su índice así, y lee la tabla de todos
    // los restaurantes: el food cost real tardaba dos segundos con doce (lección 366).
    const mal = ficheros.flatMap(({ f, texto }) =>
      [...texto.matchAll(/ on \w+\.\w+ = \(+[\w.]+ ->> '\w+'\)::\w+/g)].map((m) => `${f}:${m[0]}`),
    );
    expect(mal).toEqual([]);
  });

  it('y para saber si algo está anulado se mira en su producto, no en las anulaciones de todos', async () => {
    const mal = ficheros.flatMap(({ f, texto }) =>
      [...texto.matchAll(/where ([\w.]*referencia) \? 'anula'/g)].map((m) => `${f}:${m[0]}`),
    );
    expect(mal).toEqual([]);
    const [vista] = await q<{ como: string }>(
      "select pg_get_viewdef('estook.movimiento_que_cuenta'::regclass) as como",
    );
    expect(vista?.como).toMatch(/a\.producto_id = m\.producto_id/);
  });

  it('y la base sabe lo que cuesta preguntar un permiso, para no hacerlo por los de los demás', async () => {
    const [cuesta] = await q<{ cuanto: number }>(
      `select procost::float8 as cuanto from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'estook' and p.proname = 'nivel_de_permiso'`,
    );
    expect(cuesta?.cuanto).toBe(10000);
  });
});

describe('lo que hay (0179)', () => {
  it('es la última línea del libro de cada producto, como siempre', async () => {
    const vista = await q(`select * from estook.existencias order by producto_id`);
    const delLibro = await q(
      `select distinct on (producto_id) producto_id, local_id, cantidad_despues as cantidad,
              coste_medio_despues as coste_milesimas, id as ultimo_movimiento_id,
              ocurrido_en as ultimo_movimiento_en
         from estook.movimiento_de_stock order by producto_id, id desc`,
    );
    expect(delLibro.length).toBeGreaterThan(3);
    expect(vista).toEqual(delLibro);
  });

  it('y a cada persona le enseña lo mismo que su libro', async () => {
    const personas = await q<{ id: string; nombre: string }>(
      `select id::text as id, nombre from estook.persona`,
    );
    const ven = new Set<number>();
    for (const persona of personas) {
      await base.comoPersona(persona.id, async () => {
        const vista = await q(
          `select producto_id, cantidad from estook.existencias order by producto_id`,
        );
        const delLibro = await q(
          `select distinct on (producto_id) producto_id, cantidad_despues as cantidad
             from estook.movimiento_de_stock order by producto_id, id desc`,
        );
        expect(vista, persona.nombre).toEqual(delLibro);
        ven.add(vista.length);
      });
    }
    expect(ven.has(0)).toBe(true);
    expect(ven.size).toBeGreaterThan(1);
  });
});

describe('los permisos, una vez y no fila a fila (0193)', () => {
  it('a cada persona le salen los mismos locales que preguntando uno a uno, en cada permiso', async () => {
    const permisos = await q<{ codigo: string }>(`select codigo from estook.permiso`);
    const personas = await q<{ id: string; nombre: string }>(
      `select id::text as id, nombre from estook.persona`,
    );
    const locales = await q<{ id: string }>(`select id::text as id from estook.local order by id`);
    const cuantos = new Set<number>();
    for (const persona of personas) {
      await base.comoPersona(persona.id, async () => {
        const filas = await q<{
          codigo: string;
          ve: string[];
          edita: string[];
          ve_de_una: string[];
          edita_de_una: string[];
        }>(
          `select p.codigo,
                  array(select l from unnest($2::text[]) l where estook.puede_ver(p.codigo, l::uuid)) as ve,
                  array(select l from unnest($2::text[]) l
                         where estook.puede_editar(p.codigo, l::uuid)) as edita,
                  array(select v::text from estook.locales_donde_ve(p.codigo) v order by 1) as ve_de_una,
                  array(select v::text from estook.locales_donde_edita(p.codigo) v order by 1)
                    as edita_de_una
             from unnest($1::text[]) p(codigo)`,
          [permisos.map((p) => p.codigo), locales.map((l) => l.id)],
        );
        for (const f of filas) {
          expect([...f.ve_de_una].sort(), `${persona.nombre} · ${f.codigo}`).toEqual(
            [...f.ve].sort(),
          );
          expect([...f.edita_de_una].sort(), `${persona.nombre} · ${f.codigo}`).toEqual(
            [...f.edita].sort(),
          );
          cuantos.add(f.ve.length);
        }
      });
    }
    // Que la prueba mira algo: hay quien no ve ninguno, quien ve uno y quien ve varios.
    expect(cuantos.has(0)).toBe(true);
    expect(cuantos.size).toBeGreaterThan(2);
  }, 120_000);
});

describe('un local con muchos productos, que la base aún no ha contado (0205)', () => {
  it('el food cost real y Movimientos contestan igual de rápido', async () => {
    // Mientras no cuenta las filas de una tabla que acaba de crecer, la base cree que hay una. Con el local
    // puesto en el apunte **y** en el producto, miraba cada apunte contra cada producto: minutos (lección 367).
    const [local] = await q<{ id: string }>(
      "select id from estook.local where nombre = 'Bar Centro'",
    );
    await q(
      `insert into estook.producto (local_id, nombre, unidad_de_uso, zona, formato, factor)
         select $1, 'De los muchos ' || g, 'ud', 'sala', 'Unidad', 1 from generate_series(1, 250) g`,
      [local?.id],
    );
    await q(
      `insert into estook.movimiento_de_stock (local_id, producto_id, tipo, cantidad, cantidad_despues,
                                                coste_medio_despues, fecha_operativa, ocurrido_en, origen)
         select $1, p.id, 'entrada', 5, 5 * g, 600, current_date - 1, now(), 'a_mano'
           from estook.producto p, generate_series(1, 8) g
          where p.local_id = $1 and p.nombre like 'De los muchos %'`,
      [local?.id],
    );
    const api = montarLaApi(base.bd);
    const rosa = await api.entrar('rosa@ejemplo.estook.com');
    for (const [consulta, con] of [
      ['el_food_cost_real', {}],
      ['mis_movimientos', { texto: 'no existe' }],
    ] as const) {
      const empezo = performance.now();
      losDatos(await api.consultar(rosa, consulta, con));
      // Tarda menos de 100 ms: el margen es para un ordenador cargado.
      expect(performance.now() - empezo, consulta).toBeLessThan(2_500);
    }
  }, 60_000);
});
