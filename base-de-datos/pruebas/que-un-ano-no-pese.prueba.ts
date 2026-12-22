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
      `select tablename || ' · ' || policyname as cual from pg_policies
        where qual ~* 'in \\( *select +(documento|cobro)\\.id'`,
    );
    expect(lasQueSi).toEqual([]);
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
