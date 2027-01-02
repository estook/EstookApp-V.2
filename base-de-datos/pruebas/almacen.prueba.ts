import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  TIPOS_DE_MOVIMIENTO,
  cantidad,
  esTipoDeMovimiento,
  milesimas,
  reconstruir,
  siguienteEstado,
  type Movimiento,
} from '@estook/dominio';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * M6 · Almacén, contra Postgres de verdad.
 *
 * «Toda regla de acceso se prueba **llamando a la API a pelo**» (regla 4). Aquí
 * se llama incluso más abajo: contra el SQL, con `set role estook_api` y las
 * políticas aplicando, que es exactamente lo que hace la capa de aplicación.
 *
 * Lo que se comprueba aquí y no se puede comprobar en ningún otro sitio:
 *
 *   · que el libro de movimientos **no se puede modificar**, ni con permisos
 *   · que el stock que se lee es siempre la última línea del libro
 *   · que reconstruir da **exactamente** los mismos números
 *   · que un cocinero ve el género de su local y **no ve un solo precio**
 *   · que un local jamás ve el género de otro
 *   · y que las categorías nacen sembradas por tipo de local
 */
let base: BaseDePrueba;

const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro
const MARCOS = 'marcos@ejemplo.estook.com'; // cocinero de Bar Centro
const SARA = 'sara@ejemplo.estook.com'; // camarera de Bar Centro
const LUIS = 'luis@ejemplo.estook.com'; // jefe de cocina de Bar Puerto

beforeAll(async () => {
  base = await levantarBase();
}, 60_000);

afterAll(async () => {
  await base.cerrar();
});

async function comoDuena<T>(consulta: string, parametros: unknown[] = []): Promise<T[]> {
  const { rows } = await base.bd.query<T>(consulta, parametros);
  return rows;
}

// ── Las categorías, sembradas por tipo de local ──────────────────────────────

describe('las categorías vienen de serie', () => {
  it('ningún local con tipo se queda sin categorías', async () => {
    // «Categoría de producto · **Nunca vacío: vienen de serie**» (Auditoría,
    // parte 3). Es la promesa que la migración tiene que cumplir sobre los
    // locales que ya existían.
    const huerfanos = await comoDuena<{ codigo: string }>(
      `select l.codigo from estook.local l
        where l.tipo is not null
          and not exists (
            select 1 from estook.categoria_de_producto c where c.local_id = l.id
          )`,
    );
    expect(huerfanos).toEqual([]);
  });

  it('Casa Lola, que no ha dicho de qué tipo es, todavía no tiene ninguna', async () => {
    // Y eso es correcto: no se le inventa un tipo, así que no se le inventan
    // sus categorías. Las recibe al responder el paso 2 del alta.
    const [lola] = await comoDuena<{ cuantas: number }>(
      `select count(c.id)::int as cuantas
         from estook.local l
         left join estook.categoria_de_producto c on c.local_id = l.id
        where l.codigo = 'casa-lola'
        group by l.id`,
    );
    expect(lola?.cuantas).toBe(0);
  });

  it('un obrador no trae barra, y un bar de tapas sí', async () => {
    // Desde la 0165 (0185, 1 · 3) la barra son Cervezas, Vinos y cava, y Licores y destilados.
    const barra = await comoDuena<{ tipo: string }>(
      `select tipo::text as tipo from estook.categoria_de_partida
        where nombre = 'Cervezas' order by tipo`,
    );
    const tipos = barra.map((f) => f.tipo);
    expect(tipos).toContain('bar_de_tapas');
    expect(tipos).not.toContain('obrador');
  });

  it('todas las categorías de serie existen en el catálogo de referencia', async () => {
    // Si no cuadraran, al copiar un producto del catálogo su categoría no
    // existiría en el local y el producto nacería sin ella. Es la razón de que
    // los nombres sean los mismos veintidós.
    const sueltas = await comoDuena<{ nombre: string }>(
      `select distinct cp.nombre
         from estook.categoria_de_partida cp
        where not exists (
          select 1 from estook.producto_de_referencia pr where pr.categoria = cp.nombre
        )`,
    );
    expect(sueltas).toEqual([]);
  });

  it('sembrar dos veces no duplica ni una', async () => {
    const local = await base.localPorCodigo('bar-centro');
    const antes = await cuantasCategorias(local);

    await comoDuena(`select estook.sembrar_categorias($1::uuid)`, [local]);

    expect(await cuantasCategorias(local)).toBe(antes);
  });

  it('y no devuelve una que se había desactivado', async () => {
    const local = await base.localPorCodigo('bar-centro');
    await comoDuena(
      `update estook.categoria_de_producto set activa = false
        where local_id = $1 and nombre = 'Conservas'`,
      [local],
    );

    await comoDuena(`select estook.sembrar_categorias($1::uuid)`, [local]);

    const [conservas] = await comoDuena<{ activa: boolean; cuantas: number }>(
      `select bool_or(activa) as activa, count(*)::int as cuantas
         from estook.categoria_de_producto
        where local_id = $1 and nombre = 'Conservas'`,
      [local],
    );
    // Sigue habiendo una sola, y sigue desactivada: quien la quitó tenía sus
    // motivos y sembrar no es rehacer.
    expect(conservas?.cuantas).toBe(1);
    expect(conservas?.activa).toBe(false);

    await comoDuena(
      `update estook.categoria_de_producto set activa = true
        where local_id = $1 and nombre = 'Conservas'`,
      [local],
    );
  });

  it('sembrar un local ajeno levanta un 42501, aunque la función lleve privilegio', async () => {
    // `sembrar_categorias` es `security definer`, así que las políticas no la
    // paran solas: la comprobación la hace ella. Sin esto, la única puerta de
    // atrás de M6 dejaría escribir en cualquier local del mundo.
    const rosa = await base.personaPorCorreo(ROSA);
    const ajeno = await base.localPorCodigo('bar-puerto');

    await expect(
      base.comoPersona(rosa, () =>
        base.bd.query(`select estook.sembrar_categorias($1::uuid)`, [ajeno]),
      ),
    ).rejects.toThrow();
  });
});

async function cuantasCategorias(local: string): Promise<number> {
  const [fila] = await comoDuena<{ cuantas: number }>(
    `select count(*)::int as cuantas from estook.categoria_de_producto where local_id = $1`,
    [local],
  );
  return fila?.cuantas ?? 0;
}

// ── El libro de movimientos ──────────────────────────────────────────────────

describe('el libro solo se añade', () => {
  it('el tipo de movimiento de la base y el del dominio dicen lo mismo', async () => {
    // Dos catálogos cerrados que describen la misma cosa. Si se separan, un
    // comando podría intentar apuntar un tipo que la base no conoce y el fallo
    // saldría en la cara de quien esté en la cocina.
    const enLaBase = await comoDuena<{ valor: string }>(
      `select unnest(enum_range(null::estook.tipo_de_movimiento))::text as valor`,
    );
    expect(enLaBase.map((f) => f.valor)).toEqual([...TIPOS_DE_MOVIMIENTO]);
  });

  it('estook_api no tiene concedido update sobre el libro', async () => {
    const [permiso] = await comoDuena<{ puede: boolean }>(
      `select has_table_privilege('estook_api', 'estook.movimiento_de_stock', 'UPDATE') as puede`,
    );
    expect(permiso?.puede).toBe(false);
  });

  it('y aunque lo tuviera, un disparador lo impide', async () => {
    // Segunda barrera, como la auditoría de M1: los permisos no aplican al dueño
    // de la tabla, y esto sí. Es lo que protege de un `update` lanzado desde una
    // migración distraída.
    const { productoId } = await unProductoDePrueba();
    await apunteDirecto(productoId, 'entrada', 1000, 200);

    await expect(
      base.bd.query(`update estook.movimiento_de_stock set cantidad = 1 where producto_id = $1`, [
        productoId,
      ]),
    ).rejects.toThrow(/solo se anade/i);
  });

  it('un movimiento de cero no se puede apuntar', async () => {
    const { productoId, localId } = await unProductoDePrueba();
    await expect(
      base.bd.query(
        `insert into estook.movimiento_de_stock
           (local_id, producto_id, tipo, cantidad, cantidad_despues, coste_medio_despues, fecha_operativa)
         values ($1, $2, 'entrada', 0, 0, 0, current_date)`,
        [localId, productoId],
      ),
    ).rejects.toThrow();
  });

  it('un ajuste sin motivo tampoco', async () => {
    // «Los ajustes a mano también son movimientos, **con autor y motivo**»
    // (principio 5). Un descuadre sin explicar no se puede investigar después.
    const { productoId, localId } = await unProductoDePrueba();
    await expect(
      base.bd.query(
        `insert into estook.movimiento_de_stock
           (local_id, producto_id, tipo, cantidad, cantidad_despues, coste_medio_despues, fecha_operativa)
         values ($1, $2, 'ajuste', -5, -5, 0, current_date)`,
        [localId, productoId],
      ),
    ).rejects.toThrow();
  });

  it('una línea de verdad no se puede borrar ni con permiso de inventario', async () => {
    const rosa = await base.personaPorCorreo(ROSA);
    const { productoId } = await unProductoDePrueba();
    await apunteDirecto(productoId, 'entrada', 500, 100);

    const borradas = await base.comoPersona(rosa, async () => {
      const { rows } = await base.bd.query<{ id: string }>(
        `delete from estook.movimiento_de_stock where producto_id = $1 returning id::text as id`,
        [productoId],
      );
      return rows;
    });

    // Cero borradas, y sin error: la política simplemente no ve ninguna fila
    // borrable. Lo que sale del libro es solo lo que nunca fue de verdad.
    expect(borradas).toEqual([]);
  });
});

// ── El stock es la última línea del libro ────────────────────────────────────

describe('el stock sale de los movimientos y de ningún otro sitio', () => {
  it('la vista de existencias devuelve la última línea, no una suma aparte', async () => {
    const { productoId } = await unProductoDePrueba();

    await apunteDirecto(productoId, 'entrada', 5000, 392);
    await apunteDirecto(productoId, 'salida', -1200, null);
    await apunteDirecto(productoId, 'entrada', 5000, 450);

    const [existencias] = await comoDuena<{ cantidad: string; coste: string; ultimo: string }>(
      `select cantidad::text as cantidad, coste_milesimas::text as coste,
              ultimo_movimiento_id::text as ultimo
         from estook.existencias where producto_id = $1`,
      [productoId],
    );

    const [ultima] = await comoDuena<{ id: string; cantidad_despues: string }>(
      `select id::text as id, cantidad_despues::text as cantidad_despues
         from estook.movimiento_de_stock
        where producto_id = $1 order by id desc limit 1`,
      [productoId],
    );

    expect(existencias?.ultimo).toBe(ultima?.id);
    expect(existencias?.cantidad).toBe(ultima?.cantidad_despues);
  });

  it('reconstruir el libro con el motor del dominio da exactamente lo mismo', async () => {
    // **El tercer criterio de terminado de M6**, comprobado de la única forma
    // que vale: contra las líneas que de verdad quedaron guardadas.
    const { productoId } = await unProductoDePrueba();

    await apunteDirecto(productoId, 'entrada', 5000, 392);
    await apunteDirecto(productoId, 'salida', -1200, null);
    await apunteDirecto(productoId, 'entrada', 5000, 450);
    await apunteDirecto(productoId, 'ajuste', -140, null, 'Cuadrando la cámara');
    await apunteDirecto(productoId, 'salida', -900, null);
    await apunteDirecto(productoId, 'entrada', 10000, 410);

    const guardados = await comoDuena<{
      tipo: string;
      cantidad: string;
      coste_milesimas: string | null;
      cantidad_despues: string;
      coste_medio_despues: string;
    }>(
      `select tipo::text as tipo, cantidad::text as cantidad,
              coste_milesimas::text as coste_milesimas,
              cantidad_despues::text as cantidad_despues,
              coste_medio_despues::text as coste_medio_despues
         from estook.movimiento_de_stock where producto_id = $1 order by id`,
      [productoId],
    );

    expect(guardados.length).toBe(6);

    const replicados = reconstruir(
      guardados.map((m): Movimiento => ({
        tipo: 'entrada',
        cantidad: cantidad(Number(m.cantidad)),
        coste: m.coste_milesimas === null ? null : milesimas(Number(m.coste_milesimas)),
      })),
    );

    for (const [i, guardado] of guardados.entries()) {
      expect(Number(guardado.cantidad_despues), `línea ${i + 1}`).toBe(replicados[i]?.cantidad);
      expect(Number(guardado.coste_medio_despues), `línea ${i + 1}`).toBe(replicados[i]?.coste);
    }
  });

  it('el stock negativo se permite y se apunta tal cual', async () => {
    // «El stock negativo se permite. Si el sistema dice que no queda género,
    //  deja de creerse el sistema» (Manifiesto 28).
    const { productoId } = await unProductoDePrueba();
    await apunteDirecto(productoId, 'entrada', 2, 500);
    await apunteDirecto(productoId, 'salida', -5, null);

    const [ahora] = await comoDuena<{ cantidad: string }>(
      `select cantidad::text as cantidad from estook.existencias where producto_id = $1`,
      [productoId],
    );
    expect(Number(ahora?.cantidad)).toBe(-3);
  });
});

// ── El precio, con su vigencia ───────────────────────────────────────────────

describe('los precios', () => {
  it('solo puede haber uno vigente por proveedor', async () => {
    const { productoId, localId } = await unProductoDePrueba();

    const [proveedor] = await comoDuena<{ id: string }>(
      `insert into estook.proveedor (local_id, nombre) values ($1, 'Makro de prueba')
       returning id`,
      [localId],
    );

    await ponPrecio(productoId, 6000, proveedor?.id ?? null);

    await expect(ponPrecio(productoId, 7000, proveedor?.id ?? null)).rejects.toThrow();
  });

  it('pero sí dos vigentes de dos proveedores distintos, que es lo que permite comparar', async () => {
    const { productoId, localId } = await unProductoDePrueba();

    const [uno] = await comoDuena<{ id: string }>(
      `insert into estook.proveedor (local_id, nombre) values ($1, 'Proveedor uno') returning id`,
      [localId],
    );
    const [otro] = await comoDuena<{ id: string }>(
      `insert into estook.proveedor (local_id, nombre) values ($1, 'Proveedor dos') returning id`,
      [localId],
    );

    await ponPrecio(productoId, 6000, uno?.id ?? null);
    await ponPrecio(productoId, 5400, otro?.id ?? null);

    const vivos = await comoDuena<{ cuantos: number }>(
      `select count(*)::int as cuantos from estook.precio_de_producto
        where producto_id = $1 and hasta is null`,
      [productoId],
    );
    expect(vivos[0]?.cuantos).toBe(2);
  });

  it('y solo uno vigente sin proveedor, que es lo que los nulos dejarían colar', async () => {
    // En Postgres los nulos son distintos entre sí, así que un único índice
    // sobre (producto, proveedor) no impediría dos precios vigentes sin
    // proveedor. Por eso hay dos índices y no uno.
    const { productoId } = await unProductoDePrueba();
    await ponPrecio(productoId, 6000, null);
    await expect(ponPrecio(productoId, 6500, null)).rejects.toThrow();
  });

  it('el precio vigente que se enseña es el del proveedor principal', async () => {
    const { productoId, localId } = await unProductoDePrueba();

    const [caro] = await comoDuena<{ id: string }>(
      `insert into estook.proveedor (local_id, nombre) values ($1, 'El caro') returning id`,
      [localId],
    );
    const [barato] = await comoDuena<{ id: string }>(
      `insert into estook.proveedor (local_id, nombre) values ($1, 'El barato') returning id`,
      [localId],
    );

    await ponPrecio(productoId, 9000, caro?.id ?? null);
    await ponPrecio(productoId, 4000, barato?.id ?? null);

    await comoDuena(`update estook.producto set proveedor_id = $1 where id = $2`, [
      caro?.id,
      productoId,
    ]);

    const [vigente] = await comoDuena<{ precio_centimos: string }>(
      `select precio_centimos::text as precio_centimos from estook.precio_vigente($1::uuid)`,
      [productoId],
    );

    // **No el más barato, a propósito**: se enseña lo que te cuesta, no lo que
    // te podría costar. Lo barato se ve en la comparativa, que es otra pregunta.
    expect(Number(vigente?.precio_centimos)).toBe(9000);
  });

  it('el de muchos a la vez da lo mismo que el de uno, en cada caso (0044)', async () => {
    // La regla vive en `precios_vigentes`, y `precio_vigente` la llama con uno. Aquí
    // se mira que las dos respuestas son la misma con los tres casos que hay: con
    // proveedor principal, sin él (gana el último que se puso) y sin ningún precio.
    const conPrincipal = await unProductoDePrueba();
    const sinPrincipal = await unProductoDePrueba();
    const sinPrecio = await unProductoDePrueba();

    const proveedor = async (nombre: string) =>
      (
        await comoDuena<{ id: string }>(
          `insert into estook.proveedor (local_id, nombre) values ($1, $2) returning id`,
          [conPrincipal.localId, nombre],
        )
      )[0]?.id ?? null;
    const uno = await proveedor(`Uno ${Date.now()}`);
    const otro = await proveedor(`Otro ${Date.now()}`);

    await ponPrecio(conPrincipal.productoId, 9000, uno);
    await ponPrecio(conPrincipal.productoId, 4000, otro);
    await comoDuena(`update estook.producto set proveedor_id = $1 where id = $2`, [
      uno,
      conPrincipal.productoId,
    ]);
    await ponPrecio(sinPrincipal.productoId, 3000, uno);
    await ponPrecio(sinPrincipal.productoId, 3500, otro);

    const ids = [conPrincipal.productoId, sinPrincipal.productoId, sinPrecio.productoId];
    const deUnaVez = await comoDuena<{ producto_id: string; precio: string }>(
      `select producto_id::text as producto_id, precio_centimos::text as precio
         from estook.precios_vigentes($1::uuid[])`,
      [ids],
    );
    for (const id of ids) {
      const [deUno] = await comoDuena<{ precio: string | null }>(
        `select precio_centimos::text as precio from estook.precio_vigente($1::uuid)`,
        [id],
      );
      const deMuchos = deUnaVez.find((f) => f.producto_id === id);
      expect(deMuchos?.precio ?? null, id).toBe(deUno?.precio ?? null);
    }
    // Y lo esperado, para que las dos no puedan estar mal a la vez.
    expect(deUnaVez.find((f) => f.producto_id === conPrincipal.productoId)?.precio).toBe('9000');
    expect(deUnaVez.find((f) => f.producto_id === sinPrecio.productoId)).toBeUndefined();
  });
});

// ── Permisos: quién ve qué ───────────────────────────────────────────────────

describe('quién ve el género y quién ve lo que cuesta', () => {
  it('el cocinero ve los productos de su local', async () => {
    const marcos = await base.personaPorCorreo(MARCOS);
    const { productoId } = await unProductoDePrueba();

    const vistos = await base.comoPersona(marcos, async () => {
      const { rows } = await base.bd.query<{ id: string }>(
        `select id from estook.producto where id = $1`,
        [productoId],
      );
      return rows;
    });

    expect(vistos).toHaveLength(1);
  });

  it('y NO ve ni una fila de precios', async () => {
    // «Un rol sin costes no recibe ni un campo de coste en ninguna respuesta»
    // (Auditoría, parte 8). Un cocinero lleva Almacén entera y no tiene
    // `dato.precio_de_compra`: aquí se cierra por filas, en la propia tabla.
    const marcos = await base.personaPorCorreo(MARCOS);
    const { productoId } = await unProductoDePrueba();
    await ponPrecio(productoId, 6000, null);

    const vistos = await base.comoPersona(marcos, async () => {
      const { rows } = await base.bd.query(
        `select id from estook.precio_de_producto where producto_id = $1`,
        [productoId],
      );
      return rows;
    });

    expect(vistos).toEqual([]);
  });

  it('pero sí ve el libro de movimientos: tiene que saber qué entró ayer', async () => {
    const marcos = await base.personaPorCorreo(MARCOS);
    const { productoId } = await unProductoDePrueba();
    await apunteDirecto(productoId, 'entrada', 1000, 300);

    const vistos = await base.comoPersona(marcos, async () => {
      const { rows } = await base.bd.query(
        `select id from estook.movimiento_de_stock where producto_id = $1`,
        [productoId],
      );
      return rows;
    });

    expect(vistos.length).toBeGreaterThan(0);
  });

  it('la camarera no puede crear un producto', async () => {
    // Sara es camarera: no tiene `app.almacen` de ninguna manera.
    const sara = await base.personaPorCorreo(SARA);
    const local = await base.localPorCodigo('bar-centro');

    await expect(
      base.comoPersona(sara, () =>
        base.bd.query(`insert into estook.producto (local_id, nombre) values ($1, 'Lo que sea')`, [
          local,
        ]),
      ),
    ).rejects.toThrow();
  });

  it('un local jamás ve el género de otro', async () => {
    // Principio 8, sobre las tablas nuevas de M6.
    const luis = await base.personaPorCorreo(LUIS);
    const { productoId } = await unProductoDePrueba(); // de Bar Centro

    const vistos = await base.comoPersona(luis, async () => {
      const { rows } = await base.bd.query(`select id from estook.producto where id = $1`, [
        productoId,
      ]);
      return rows;
    });

    expect(vistos).toEqual([]);
  });

  it('ni sus movimientos, ni por la vista de existencias', async () => {
    // La vista es el sitio donde esto se podría escapar: sin
    // `security_invoker` se ejecutaría con los permisos de su dueño y **se
    // saltaría la seguridad por filas entera**. Se comprueba aquí a propósito.
    const luis = await base.personaPorCorreo(LUIS);
    const { productoId } = await unProductoDePrueba();
    await apunteDirecto(productoId, 'entrada', 1000, 300);

    const vistos = await base.comoPersona(luis, async () => {
      const { rows } = await base.bd.query(
        `select * from estook.existencias where producto_id = $1`,
        [productoId],
      );
      return rows;
    });

    expect(vistos).toEqual([]);
  });

  it('y sin decir quién pregunta no se ve absolutamente nada', async () => {
    const { productoId } = await unProductoDePrueba();

    const vistos = await base.comoPersona(null, async () => {
      const { rows } = await base.bd.query(`select id from estook.producto where id = $1`, [
        productoId,
      ]);
      return rows;
    });

    expect(vistos).toEqual([]);
  });
});

// ── Seguridad por filas y funciones con privilegio ───────────────────────────

describe('las tablas nuevas y la única puerta de atrás', () => {
  it('las siete tablas de M6 tienen seguridad por filas', async () => {
    const filas = await comoDuena<{ relname: string; relrowsecurity: boolean }>(
      `select c.relname, c.relrowsecurity from pg_class c
        where c.relnamespace = 'estook'::regnamespace
          and c.relkind = 'r'
          and c.relname in (
            'proveedor','categoria_de_producto','categoria_de_partida','producto',
            'precio_de_producto','lote','movimiento_de_stock'
          )
        order by c.relname`,
    );

    expect(filas).toHaveLength(7);
    for (const fila of filas) {
      expect(fila.relrowsecurity, `${fila.relname} sin RLS`).toBe(true);
    }
  });

  it('la vista de existencias se ejecuta con los permisos de quien pregunta', async () => {
    const [vista] = await comoDuena<{ opciones: string[] | null }>(
      `select c.reloptions as opciones from pg_class c
        where c.relnamespace = 'estook'::regnamespace and c.relname = 'existencias'`,
    );
    expect(vista?.opciones ?? []).toContain('security_invoker=true');
  });

  it('M6 añade UNA función con privilegio, y ninguna más', async () => {
    // «Las once funciones `security definer` son la única puerta de atrás del
    //  sistema. Hay una prueba que las cuenta: **si un día son trece, que sea a
    //  propósito**» (ESTADO.md).
    //
    // Con M4 (once), la 0019 (una), M5 (tres) y M6 (una) son dieciséis. Esta
    // prueba las lista enteras: una que aparezca sin estar aquí la pone en rojo.
    //
    // **M6½ añade una, y es a propósito: `a_quien_lleva`.** Decide de quién ve las
    // horas cada uno —un jefe de cocina, a la cocina—, y para decidirlo tiene que
    // leer las membresías de toda la organización, igual que `locales_visibles`.
    // Sin privilegio, la política de `membresia` la llamaría a ella y volvería a
    // consultar `membresia`: la misma recursión que obligó a M1 a hacer lo mismo.
    //
    // **Y M7 añade la dieciocho: `zonas_que_ve`** (0035). Decide qué género ve
    // cada uno —un cocinero no ve la barra, un camarero no ve la cámara— y está
    // dentro de la política de `producto`, así que tiene que leer el rol de la
    // membresía sin volver a pasar por la seguridad de `membresia`. Es la misma
    // razón, la tercera vez. Son dieciocho.
    //
    // **Y la 0042 añade seis, a propósito: crear cuenta y entrar con Google.**
    // Quien las usa todavía no tiene sesión, así que no hay persona con la que
    // pasar la seguridad de las filas: pedir el código y anotar sus intentos,
    // leer el registro pendiente, crear la cuenta con su negocio, y buscar o unir
    // la identidad de Google. Las tablas que tocan no tienen ninguna política
    // para `estook_api`: solo se llega a ellas por aquí.
    //
    // **Y la migración 0042 (en línea de verdad, 23-sep-2026) añade dos:
    // `esta_en_linea` y `visto_por_ultima_vez`.** Un jefe de cocina no puede leer
    // las sesiones de su gente —las políticas de la 0018 solo se las enseñan a quien
    // puede cerrarlas—, y por eso veía a todos fuera de línea. Las dos leen la sesión
    // con privilegio, contestan solo de gente que quien pregunta puede ver, y no
    // devuelven nada más de la sesión que un sí o un no y una hora.
    //
    // **Y la 0046 (entrega O) añade dos, a propósito: la carta de cada local.**
    // `la_carta_publica` la lee quien escanea el QR, que no ha entrado en ningún
    // sitio, y solo devuelve lo que el local ya enseña al mundo. Y
    // `direccion_libre_para_la_carta` mira las direcciones de todo Estook para no
    // repetir una: sin privilegio, dos empresas podrían chocar. Son treinta y cuatro.
    //
    // **Y la 0047 (E2, el pago) añade dos, a propósito.** `cambiar_la_suscripcion` la
    // llaman el aviso de Stripe y el reloj, que no traen persona con la que pasar la
    // seguridad de las filas, y deja el historial. `las_cuentas` las lee todas, para
    // el reloj y para el admin, que tampoco son de una organización. Son treinta y seis.
    //
    // **Y la 0049 (A2, los clientes en el admin) añade ocho, a propósito.** El admin
    // no es de ninguna organización, así que la seguridad de las filas no le enseña
    // ningún cliente: `los_clientes`, `un_cliente`, `el_uso_de` y
    // `lo_que_hacen_los_clientes` leen **lo justo** —nada de dentro del restaurante—
    // y comprueban ellas mismas que quien pregunta es admin o el reloj
    // (`es_admin_o_el_sistema`). `anotar_desde_el_admin` deja en la auditoría del
    // cliente lo que el admin le hace; `renombrar_desde_el_admin` y
    // `poner_de_la_casa` son los dos únicos cambios que el admin hace dentro de un
    // cliente, y el segundo solo un admin total. Son cuarenta y cuatro.
    //
    // **Y la 0052 (H1) añade dos, a propósito: el aparato del local para fichar.**
    // Quien teclea su PIN allí todavía no es nadie, como al entrar (0018):
    // `terminal_por_llave` dice de qué local es una llave viva, sin un dato de
    // nadie, y `anotar_intento_en_terminal` cuenta los PIN fallados para parar el
    // aparato. Son cuarenta y seis.
    //
    // **Y la 0053 (H2) añade una: `horas_de_contrato`.** Quien monta el horario
    // tiene que saber quién se pasa de sus horas aunque no vea lo que cobra, y las
    // horas viven en la retribución, que está cerrada. Devuelve **solo las horas**,
    // y solo a quien puede publicar el horario de ese local.
    //
    // **Y la 0054 (I) añade tres, para el reloj del móvil**, que avisa sin nadie
    // delante: `como_le_suena` (si está fichado y si tiene horario), `turnos_de` (sus
    // tramos, publicados o de siempre) y `pedidos_por_llegar` (qué pedido mandado tiene
    // que llegar y a qué hora). Las tres **solo contestan al sistema**, como
    // `quien_recibe`. Son cincuenta y una.
    //
    // **Y la 0056 (C1) añade dos, para el chat**: `puede_ver_el_canal`, la única regla
    // de quién ve cada canal (mira las membresías de otros), y `quien_ve_el_canal`, que
    // contesta a quien ve ese canal y al sistema. Son cincuenta y tres.
    //
    // **Y la 0057 (C2) añade una**: `a_quien_escribir`, el nombre y el correo de unas
    // personas **solo al sistema**, para el correo del chat y el recordatorio de
    // confirmar: como sistema, la tabla de personas no enseña nada (lección 151). Son
    // cincuenta y cuatro.
    //
    // **Y la 0074 (Fogón 1 · 1) añade dos, a propósito.** `como_esta_fogon` dice si
    // Fogón habla en una organización y su plan: los interruptores viven en
    // `plataforma`, que la app no lee, y un camarero no lee la suscripción; contesta
    // solo a sus miembros. `lo_gastado_en_fogon` suma lo gastado **de todo el local**
    // para los topes, aunque un camarero solo lea sus llamadas; solo a quien tiene
    // Fogón allí, y solo cuatro números. Son cincuenta y seis.
    //
    // **Y la 0075 (Fogón 1 · 3) añade una.** `cuentas_con_fogon` le dice al reloj qué
    // cuentas tienen Fogón encendido para la revisión de noche: el reloj no es nadie y
    // no lee `plataforma`. Solo contesta al sistema, y solo identificadores. Son
    // cincuenta y siete.
    //
    // **Y la 0078 (M10 · 1) añade una: `quien_trabaja_ahora`.** El aviso de un agotado
    // suena solo a quien está fichado, y una camarera no lee los fichajes de los demás
    // (0027). Devuelve **solo identificadores**, que no salen del servidor, y solo de un
    // local que quien pregunta ve. Son cincuenta y ocho.
    //
    // **Y la 0080 (M16a) añade una: `como_esta_la_jornada`.** «En marcha» lo mira también
    // una camarera, que no lee la caja (0029): si el día está cerrado, cuándo y quién, y
    // **ni una cifra**, de un local que quien pregunta ve. Son cincuenta y nueve.
    //
    // **Y la 0081 (M20A · 1) añade una: `quien_lleva_el_servicio`.** Lo que cambia una
    // mesa se avisa al segundo a quien toma nota o cocina en ese local, y una camarera no
    // puede leer las membresías de la cocina. Como `quien_trabaja_ahora`: solo sus ids, que
    // no salen del servidor, de un local que quien pregunta ve. Son sesenta.
    //
    // **Y la 0083 (T1 · La puerta de Estook TPV) añade cuatro.** Quien teclea en un
    // aparato del local **todavía no es nadie**, como al entrar: `aparato_por_llave` dice
    // de qué local es una llave viva y su función; `codigo_vivo_por_huella`, qué código
    // vivo tiene esa huella; `turno_activo`, quién opera ahora en ese aparato (la API lo
    // mira en cada petición, como `sesion_activa`); y `fichados_en_el_aparato`, los
    // nombres de pila de quien está fichado, para la pantalla del PIN. Son sesenta y cuatro.
    //
    // **Y la 0085 (T2 · La sala) añade una: `han_fichado_la_salida`.** El plano dice «Ana
    // ha fichado la salida» en sus mesas, y una camarera no puede leer los fichajes de los
    // demás. Solo los ids, de un local que quien pregunta ve. Son sesenta y cinco.
    //
    // **Y la 0086 (T3 · 1 · La botonera) añade una: `el_plato_entra_en_la_botonera`.** Lo
    // nuevo de la carta entra solo en su página del TPV, y lo pone quien toca la carta: un
    // jefe de cocina, que no tiene los Ajustes del TPV. Es un disparador: no se llama a mano.
    // Son sesenta y seis.
    //
    // **Y la 0089 (T3 · 2 · 2 · Monta tus bebidas) añade una: `cambiar_lo_del_tpv_del_local`.**
    // Lo del TPV que vive en el local (el camino de la botonera, lo que entra solo y las
    // dosis de la casa) lo cambia quien tiene los Ajustes del TPV, y el local solo lo puede
    // escribir quien tiene los Ajustes de Estook: sin ella, el cambio no se guardaba y nadie
    // se enteraba. Mira el permiso dentro. Son sesenta y siete.
    //
    // **Y la 0090 (T4 · 1 · La cocina) añade cuatro.** La pantalla de cocina no tiene
    // operador: la API mira su llave y la declara, y la base la reconoce como **la pantalla
    // del local**, con el permiso de cocinar y ningún otro. `es_la_pantalla_del_local` mira el
    // aparato, que la pantalla no puede leer; `la_cocina_del_local`, cuándo empieza su día y
    // los minutos del semáforo; `los_nombres_de_la_sala`, el nombre de pila de quien lleva cada
    // mesa, para «Llamar a Lucía»; y `la_pantalla_apunta_en`, que lo que hace quede en el
    // rastro de su local.
    //
    // **Y la 0091 (el reloj del lunes) añade una.** `locales_revisados_de_noche` le dice al
    // reloj qué locales ya tienen su revisión de noche esa semana, sin abrirle la tabla: no
    // la veía y repetía cada hora los mismos (lección 225).
    //
    // **Y la 0093 (T5 · 1 · Imprimir) añade cinco.** La caja para Windows recoge su cola **con
    // su llave y sin nadie dentro**, como la pantalla de cocina: `es_una_caja_viva` mira el
    // aparato; `la_cola_de_la_caja` le da lo suyo con la dirección de sus impresoras (que la
    // pantalla no lee); `las_impresoras_de_la_caja`, las que imprime; y `apuntar_lo_impreso` y
    // `apuntar_como_esta_la_impresora`, cómo salió cada papel y cómo está cada impresora. Son
    // setenta y siete.
    //
    // **Y la 0097 (T5 · 2 · 2 · La caja de centro) añade una**: `las_impresoras_del_centro`, las
    // de la caja con su dirección, su ancho y lo que imprimen, para imprimir sin internet; la
    // dirección sigue sin llegar a la pantalla. Son setenta y ocho.
    //
    // **Y la 0098 (T5 · 2 · 2 · 2 · Los PIN y Aparatos) añade una**: `los_pin_del_centro`, las
    // huellas de los PIN del local, solo para una caja que ya hace de centro, para comprobarlos
    // sin internet. Son setenta y nueve.
    //
    // **Y la 0099 (T6 · 1 · El alta de facturación) añade ocho, a propósito**: un paso del alta
    // cada una —guardar la empresa, usarla, dónde tributa, el alta en Verifacti, la autorización,
    // «Pide tu factura»—, la que mira el permiso en ese local y `lleva_la_facturacion`, que dice
    // quién ve la empresa mirando todos los locales de su organización. **La empresa y las series
    // no se escriben de ninguna otra forma** (0126): la API no tiene escritura en ellas. Son
    // ochenta y siete. Y `elegir_la_modalidad` (0127), cómo factura: ochenta y ocho.
    //
    // **Y la 0100 (0128) añade tres: quién lleva la facturación.** `es_la_direccion_del_local`
    // mira las membresías de quien pregunta, `quien_lleva_la_facturacion` las de los demás (solo
    // para la dirección) y `dar_la_facturacion` escribe el recorte, que la API solo pone así.
    // Noventa y una. **Y la 0102 (0129) añade una**: `quitar_la_empresa`, que suelta la empresa
    // del local, solo en pruebas. Noventa y dos. **Y la 0112 (0142, la pausa del 8-nov) añade dos:**
    // `las_lineas_vendidas` y `las_mesas_del_servicio` dan las mesas a quien ve las ventas del local
    // —la dirección, un area manager— aunque no tome nota: solo leen, y solo de ese local. **Y la
    // 0113 añade una**: `lo_que_he_vendido`, lo vendido por quien pregunta, sumado, para su objetivo.
    //
    // **Y la 0159 (la caja 1.10.0, 0179) añade una**: `apuntar_la_direccion_nueva`, la caja que volvió
    // a encontrar una de sus impresoras por su huella dice dónde está ahora; solo una suya.
    //
    // **Y la 0160 (Para llevar del local, 0181) añade una**: `el_cliente_de_la_entrega`, la hermana de
    // `el_cliente_de_la_reserva`: al guardar la entrega de un pedido para llevar, crea o encuentra a su
    // cliente en ese local por su teléfono. Solo toca el cliente de ese local y ese teléfono.
    //
    // **Y la 0167 (la Carta en su sitio · 3, 0190) añade una**: `cambiar_las_dosis_de_la_casa`, las
    // dosis de la copa, de la copa de vino y del café, que ahora también se cambian en Carta ›
    // Bebidas. Las cambia quien monta la carta o los Ajustes del TPV, y solo esas tres columnas.
    //
    // **Y la 0172 (0197) añade una**: `el_tpv_sigue_a_la_seccion`, la hermana de
    // `el_plato_entra_en_la_botonera`: al cambiar el nombre de una sección, el de su página del TPV.
    // Lo dispara quien toca la carta, que puede no tener los Ajustes del TPV. No se llama a mano.
    //
    // **Y la 0181 (0205, que todo responda al momento) añade dos**: `locales_de_la_caja` y
    // `locales_del_servicio`, los locales cuya caja y cuyas mesas ve quien pregunta. Son `ve_la_caja` y
    // `lleva_el_servicio` preguntadas una vez por lectura y no una por fila: solo dicen identificadores
    // de locales que esa persona ya ve.
    //
    // **Y la 0191 añade dos (0225)**: los enlaces de las fotos que se dan otra vez mientras duran.
    // `los_enlaces_de_las_fotos` y `guardar_los_enlaces_de_las_fotos` trabajan con las claves que quien
    // pregunta ya ha visto en su propia lectura; la tabla no la lee nadie, y nunca lleva un papel.
    //
    // **Y la 0192, las que apuntan qué día ha cambiado (0225)**: las llaman los avisos de las tablas (un
    // cobro, una mesa, un documento, un cierre), también cuando cobra quien no ve las ventas. Solo apuntan
    // un local y un día, y la API no las llama.
    //
    // **Y la 0196 añade tres (0230)**: las dos que apuntan qué día ha cambiado su género, como las de la 0192,
    // y `lo_fichado_del_equipo`, las horas de la gente que lleva quien pregunta, con el permiso mirado una vez
    // por local y no por fichaje: lo comprueba `el-centro-de-control.prueba.ts` contra leer la tabla.
    // **Y la 0197 añade dos (0231)**: `lo_gastado_en_gestion`, como `lo_gastado_en_fogon` pero en fotos y
    // preguntas; y `gestion_no_lo_lleva`, el aviso de tabla que niega guardar lo que ese plan no lleva: lee
    // la suscripción, que quien toma nota no ve. No devuelve nada a nadie.
    // **Y la 0198 añade una (0232)**: `al_dejar_estook_tpv`, un aviso de tabla que apunta en la suscripción
    // hasta qué hora sigue el TPV al dejar Pro. Lee la hora de corte de sus locales y no devuelve nada.
    // **Y la 0199 añade siete (0234, cerrar un local)**. `cambiar_el_cierre` es la única forma de cerrarlo y
    // de volver a abrirlo: lo primero que mira es que lo pida quien lleva la cuenta. `los_locales_de_la_cuenta`
    // enseña también los cerrados, que la política no deja ver, y solo a quien la lleva. Las demás son del
    // sistema o cuentan sin decir de quién: `poner_los_cierres_al_dia` copia el día de la suscripción,
    // `hasta_cuando_sirve` y `lo_que_queda_abierto` dan una hora y unos números, y `los_que_toca_cerrar` y
    // `las_plataformas_de_los_cerrados` no contestan nada a quien no sea el reloj.
    // **Y la 0200 añade tres (0236, el APPCC)**: `tengo_appcc` dice sí o no de quien pregunta (la política de
    // cada tabla la usa, y sin privilegio se llamaría a sí misma); `appcc_llegadas`, los pedidos sin un precio, `appcc_las_caras`, los nombres de quien apunta, y
    // `appcc_dias_sin_abrir`, unas fechas sin sus ventas: las dos, solo a quien apunta en el APPCC de ese local.
    // **Y la 0203 añade dos (0241)**: `los_platos_de_alguien`, cuántos postres lleva alguien para su objetivo (la
    // suya, si la ve; la de otro, quien pone los objetivos), y `lo_fichado_por_servicio`, `lo_fichado_del_equipo`
    // partido a las 17:00, con la misma gente y los mismos permisos.
    // **Y la 0202 añade `locales_de_su_appcc`**, los locales donde quien pregunta lleva el APPCC o apunta en
    // él: lo mismo que preguntaba cada fila, de una vez.
    // **Y otras cinco (0239, el APPCC para Sanidad)**, todas solo a quien lo lleva en ese local: quién
    // trabaja y desde cuándo (`appcc_el_equipo`), los nombres de lo que se cocina (`appcc_lo_que_se_cocina`) y,
    // de los lotes, de dónde vinieron, en qué platos salieron y cuántos se sirvieron, sin un precio.
    // **Y la 0193 añade dos (0225)**: `locales_donde_ve` y `locales_donde_edita`, los locales donde quien
    // pregunta puede ver o cambiar algo. Son `puede_ver` y `puede_editar`, de una vez para toda la lectura y
    // no una por fila: solo dicen identificadores de locales de sus empresas.
    // **Y la 0205 añade una (0243)**: `lo_fichado_para_la_gestoria`, el nombre y las horas de cada mes, solo a
    // quien exporta la contabilidad de ese local. Su gestoría no lee los fichajes: llevan dónde se fichó.
    // **Y la 0224 añade ocho (0286, cada local con su plan)**. `poner_los_planes` es la única forma de cambiar el de un
    // local: lo primero que mira es que lo pida quien lleva la cuenta. `poner_los_planes_al_dia` y `caben_en_lo_pagado`
    // los comparan con lo que se paga en Stripe; `el_plan_del_local` lo dice de un local, como `el_plan_de` de su
    // empresa; el aviso de tabla pone cuándo acaba Estook TPV y cuándo empieza su Pausa; y las otras tres no contestan
    // nada a quien no sea el reloj o el admin.
    const nombres = (
      await comoDuena<{ proname: string }>(
        `select p.proname from pg_proc p
          where p.pronamespace = 'estook'::regnamespace and p.prosecdef
          order by p.proname`,
      )
    ).map((f) => f.proname);

    expect(nombres).toEqual([
      'a_quien_escribir',
      'a_quien_lleva',
      'abrir_demostracion',
      'abrir_sesion',
      // Las de invitar por correo (0222): desde el enlace, sin haber entrado, solo el sistema y con su huella.
      'aceptar_la_invitacion',
      'al_cambiar_el_plan_de_un_local',
      'al_dejar_estook_tpv',
      'anotar_desde_el_admin',
      'anotar_intento_de_contrasena',
      'anotar_intento_de_pin',
      'anotar_intento_de_registro',
      'anotar_intento_en_terminal',
      'aparato_por_llave',
      'appcc_buscar_lotes',
      'appcc_dias_sin_abrir',
      'appcc_el_equipo',
      'appcc_las_caras',
      'appcc_llegadas',
      'appcc_lo_que_se_cocina',
      'appcc_lotes_recibidos',
      'appcc_servido_de_los_lotes',
      'apuntar_como_esta_la_impresora',
      'apuntar_el_alta_en_verifacti',
      'apuntar_la_autorizacion',
      'apuntar_la_direccion_nueva',
      'apuntar_lo_impreso',
      'apuntar_que_cambia',
      'caben_en_lo_pagado',
      'cambiar_el_cierre',
      'cambiar_la_suscripcion',
      'cambiar_las_dosis_de_la_casa',
      'cambiar_lo_del_tpv_del_local',
      'cerrar_demostracion',
      'cerrar_sesiones_de',
      'codigo_vivo_por_huella',
      'como_esta_fogon',
      'como_esta_la_jornada',
      'como_le_suena',
      // Pedidos online (0265): cómo va un pedido, solo con su id y su llave. Lee la cuenta y si está listo.
      'como_va_el_pedido_online',
      'contestar_donde_tributa',
      'crear_cuenta_con_negocio',
      'credencial_para_entrar',
      'cuentas_con_fogon',
      'dar_de_alta_persona',
      'dar_la_facturacion',
      'dar_un_permiso_de_los_documentos',
      'direccion_libre_para_la_carta',
      // La Ampliación 5 · 3 (0135): al guardar una reserva, crea o encuentra a su cliente.
      // Para llevar del local (0181): al guardar la entrega, lo mismo con su teléfono.
      'el_cierre_cambia_su_dia',
      'el_cliente_de_la_entrega',
      'el_cliente_de_la_reserva',
      'el_cliente_por_su_numero',
      'el_ejemplo_cambia_su_genero',
      'el_movimiento_cambia_su_genero',
      'el_plan_de',
      'el_plan_del_local',
      'el_plato_entra_en_la_botonera',
      'el_reloj_del_local_cambia_sus_dias',
      'el_tpv_sigue_a_la_seccion',
      'el_uso_de',
      'elegir_la_modalidad',
      // Dar acceso a quien ya tenía cuenta (0190): mira y quita la contraseña que puso otra empresa.
      'entra_en_otra_empresa',
      'es_admin_o_el_sistema',
      // La Auditoría 3 (0137): lo de toda la organización, solo para quien es de toda ella.
      'es_de_toda_la_organizacion',
      'es_la_direccion_del_local',
      'es_la_pantalla_del_local',
      'es_una_caja_viva',
      'esta_en_linea',
      // `fichados_del_dia` (0124, para repartir las propinas) se fue con el reparto (0141).
      'fichados_en_el_aparato',
      'gestion_no_lo_lleva',
      'guardar_la_empresa',
      'guardar_los_enlaces_de_las_fotos',
      'han_fichado_la_salida',
      'hasta_cuando_sirve',
      'horas_de_contrato',
      'la_carta_publica',
      'la_cocina_del_local',
      'la_cola_de_la_caja',
      'la_cuenta_cambia_su_dia',
      'la_invitacion',
      'la_organizacion_del_alta',
      'la_pantalla_apunta_en',
      // Solo la suya, tras el enlace de su correo (0190).
      'la_puso_ella',
      'las_cuentas',
      'las_impresoras_de_la_caja',
      'las_impresoras_del_centro',
      'las_lineas_vendidas',
      'las_mesas_del_servicio',
      'las_pausas',
      'las_pausas_de_un_local',
      'las_plataformas_de_los_cerrados',
      // La Ampliación 5 · 3 (0135): las reservas de 12 o más, sin nombre, para el calendario.
      'las_reservas_grandes',
      'lleva_la_facturacion',
      // La mesa que paga y se queda (0167): los guardianes de lo cobrado. Son de disparo (no se
      // pueden llamar), no cambian nada y miran todo, también lo que no ve un camarero sin la caja.
      'lo_cobrado_no_pasa_de_lo_pedido',
      'lo_cobrado_no_se_toca',
      // Lo vendido por las plataformas (0193): a quien ve las ventas, como el cierre de caja; a los
      // demás, nada. Lee los pedidos y sus cuentas, que son del servicio.
      'lo_de_las_plataformas',
      'lo_de_una_cuenta_cambia_su_dia',
      'lo_fichado_del_equipo',
      'lo_fichado_para_la_gestoria',
      'lo_fichado_por_servicio',
      'lo_gastado_en_fogon',
      'lo_gastado_en_gestion',
      // La Ampliación 4 · 3 (0131): lo que avisa el calendario, para el reloj. Solo al sistema.
      'lo_pagado_sin_empezar',
      'lo_que_avisa_el_calendario',
      // El cambio de plan que un cliente ha pedido (0227): solo al admin y al sistema.
      'lo_que_ha_pedido',
      'lo_que_hacen_los_clientes',
      'lo_que_he_vendido',
      'lo_que_queda_abierto',
      'locales_de_la_caja',
      'locales_de_su_appcc',
      'locales_del_servicio',
      'locales_donde_edita',
      'locales_donde_ve',
      'locales_revisados_de_noche',
      'locales_visibles',
      'los_clientes',
      'los_cobros_pendientes_de_la_caja',
      'los_enlaces_de_las_fotos',
      'los_locales_de_la_cuenta',
      'los_nombres_de_la_sala',
      'los_pin_del_centro',
      'los_planes_de_cada_cuenta',
      // La Auditoría 3 (0137): la ficha privada, solo hacia abajo.
      'los_platos_de_alguien',
      'los_platos_del_cierre_cambian_su_dia',
      'los_que_toca_cerrar',
      'manda_mas_que',
      'nivel_de_permiso',
      'nivel_de_permiso_en_organizacion',
      'organizaciones_visibles',
      'pedidos_por_llegar',
      'pedir_codigo_de_registro',
      'persona_por_correo',
      'persona_por_identidad',
      'personas_visibles',
      'pin_del_quiosco',
      // Entrar con PIN (0200): un PIN nuevo, lo saque quien lo saque, borra los fallos del de
      // antes. Es de disparo (no se puede llamar) y solo toca los de esa persona.
      'pin_nuevo_desbloquea',
      'pines_para_entrar',
      'poner_credencial',
      'poner_de_la_casa',
      'poner_los_cierres_al_dia',
      'poner_los_planes',
      'poner_los_planes_al_dia',
      'poner_pide_tu_factura',
      // Mira sus puestos en otras empresas, que quien pregunta no ve: contesta sí o no (0190).
      'puede_cambiarle_la_foto',
      'puede_llevar_la_caja',
      'puede_ver_el_canal',
      // El rediseño del TPV, la entrada (0153): la hora y el nombre de pila de quien abrió la caja.
      // La 0218 (0275): la base también niega un pago sin su ticket y un pedido online sin quien vende.
      'que_el_pago_tenga_ticket',
      'que_haya_quien_venda_online',
      'quien_abrio_la_caja',
      // El pago de los pedidos online (0267): la cuenta y el plan de un local, para quien pide sin tener
      // cuenta. Solo contesta al sistema.
      'quien_cobra_por_internet',
      'quien_hace_que',
      'quien_lleva_el_servicio',
      'quien_lleva_la_facturacion',
      'quien_recibe',
      'quien_trabaja_ahora',
      'quien_ve_el_canal',
      // La Auditoría 3 (0138): al dejar de exigir el doble factor, a quien lo activó por obligación.
      'quitar_el_doble_factor_exigido',
      'quitar_la_empresa',
      // Una nómina a quien le toca, o quitada (0180): la fila cambia de dueño, y las políticas de la
      // 0127 no dejan verla después a quien la mueve. Comprueba ella que lleva las de los dos.
      'recolocar_la_nomina',
      'reconocer_dispositivo',
      'registro_pendiente_de',
      'renombrar_desde_el_admin',
      'sembrar_categorias',
      'sesion_activa',
      // Mudarse adonde no hay tickets mira las cajas abiertas, que quien lleva la facturación puede no ver (0281).
      'sin_cajas_abiertas_al_mudarse',
      // De quienes ya ves, quién no ha entrado en tu empresa (0190).
      'sin_entrar_aqui',
      // La Ampliación 5 · 1 (0132): al cobrar la mesa de una reserva, suelta sus mesas.
      'soltar_las_mesas_de_la_reserva',
      // La Auditoría 3 (0143): el rango de cada uno, la única regla de quién manda más que quién.
      'su_amplitud',
      // La cuenta es de la persona (0182): si tiene puesto en otra empresa. Solo dice sí o no.
      'su_cuenta_es_solo_de_aqui',
      'suscripcion_al_crear_organizacion',
      'tengo_appcc',
      'terminal_por_llave',
      'tiene_como_volver_a_entrar',
      'turno_activo',
      'turnos_de',
      'un_cliente',
      'una_unidad_se_cobra_una_vez',
      'unir_identidad',
      'usar_la_empresa',
      // La Ampliación 4 · 2 (0129): los días aprobados de un local, sin notas, para Turnos.
      'vacaciones_aprobadas',
      'visto_por_ultima_vez',
      'ya_ha_visto_lo_de_su_pin',
      'zonas_que_ve',
    ]);
  });

  it('y ninguna de ellas la puede ejecutar cualquiera: solo la API (0043)', async () => {
    // Siete nacieron antes de M4 abiertas a `public`, y así siguieron hasta que las
    // cazó la auditoría de producción del 23-sep-2026. Esto no nombra ninguna: mira
    // todas, así que una nueva que se olvide de cerrarse no pasa.
    const abiertas = await comoDuena<{ nombre: string }>(
      `select p.oid::regprocedure::text as nombre
         from pg_proc p
        where p.pronamespace = 'estook'::regnamespace
          and p.prosecdef
          and has_function_privilege('public', p.oid, 'execute')`,
    );
    expect(abiertas.map((f) => f.nombre)).toEqual([]);

    const sinLaApi = await comoDuena<{ nombre: string }>(
      `select p.oid::regprocedure::text as nombre
         from pg_proc p
        where p.pronamespace = 'estook'::regnamespace
          and p.prosecdef
          and not has_function_privilege('estook_api', p.oid, 'execute')`,
    );
    expect(sinLaApi.map((f) => f.nombre)).toEqual([]);
  });

  it('y `sembrar_categorias` no la puede ejecutar cualquiera', async () => {
    const [publico] = await comoDuena<{ puede: boolean }>(
      `select has_function_privilege('public', p.oid, 'execute') as puede
         from pg_proc p
        where p.pronamespace = 'estook'::regnamespace and p.proname = 'sembrar_categorias'`,
    );
    expect(publico?.puede).toBe(false);
  });

  it('el buscador universal ahora encuentra género, y sigue sin privilegio', async () => {
    const rosa = await base.personaPorCorreo(ROSA);
    const { productoId } = await unProductoDePrueba('Mantequilla de prueba');

    const encontrados = await base.comoPersona(rosa, async () => {
      const { rows } = await base.bd.query<{ tipo: string; id: string }>(
        `select tipo, id from estook.buscar('mantequilla', 20)`,
      );
      return rows;
    });

    expect(encontrados.some((f) => f.tipo === 'producto' && f.id === productoId)).toBe(true);

    const [buscar] = await comoDuena<{ prosecdef: boolean }>(
      `select p.prosecdef from pg_proc p
        where p.pronamespace = 'estook'::regnamespace and p.proname = 'buscar'`,
    );
    expect(buscar?.prosecdef).toBe(false);
  });

  it('y el buscador no enseña el género de otro local', async () => {
    const luis = await base.personaPorCorreo(LUIS);
    await unProductoDePrueba('Azafran del Centro');

    const encontrados = await base.comoPersona(luis, async () => {
      const { rows } = await base.bd.query<{ titulo: string }>(
        `select titulo from estook.buscar('azafran', 20)`,
      );
      return rows;
    });

    expect(encontrados.map((f) => f.titulo)).not.toContain('Azafran del Centro');
  });

  // ── Las bases firmes (0065, decisión 0084) ─────────────────────────────────
  //
  // «La búsqueda no funciona nunca» (Richi, 14-oct). Lo corto que se escribe al
  // buscar no pasaba el umbral contra un nombre largo: «sal» contra «Lomo de
  // salmón» daba 0,19 con el parecido del campo entero.
  it('encuentra por el principio de cualquier palabra, que es como se busca', async () => {
    const rosa = await base.personaPorCorreo(ROSA);
    const { productoId } = await unProductoDePrueba('Lomo de salmón noruego');

    for (const escrito of ['sal', 'salm', 'nor', 'lomo']) {
      const encontrados = await base.comoPersona(rosa, async () => {
        const { rows } = await base.bd.query<{ tipo: string; id: string }>(
          'select tipo, id from estook.buscar($1, 20)',
          [escrito],
        );
        return rows;
      });
      expect(
        encontrados.some((f) => f.tipo === 'producto' && f.id === productoId),
        `«${escrito}» no encuentra el salmón`,
      ).toBe(true);
    }
  });

  it('el género solo lo encuentra quien tiene Almacén: el camarero, no', async () => {
    const sara = await base.personaPorCorreo('sara@ejemplo.estook.com');
    await unProductoDePrueba('Vermut de la casa');

    const encontrados = await base.comoPersona(sara, async () => {
      const { rows } = await base.bd.query<{ tipo: string }>(
        `select tipo from estook.buscar('vermut', 20)`,
      );
      return rows;
    });

    expect(encontrados.filter((f) => f.tipo === 'producto')).toEqual([]);
  });

  it('y las personas, quien tiene Equipo: el camarero no ve los correos de su equipo', async () => {
    const sara = await base.personaPorCorreo('sara@ejemplo.estook.com');
    const rosa = await base.personaPorCorreo(ROSA);

    const buscar = async (quien: string | null) =>
      base.comoPersona(quien, async () => {
        const { rows } = await base.bd.query<{ tipo: string }>(
          `select tipo from estook.buscar('marcos', 20)`,
        );
        return rows.filter((f) => f.tipo === 'persona');
      });

    expect(await buscar(sara)).toEqual([]);
    expect((await buscar(rosa)).length).toBeGreaterThan(0);
  });
});

// ── Ayudas ───────────────────────────────────────────────────────────────────

let cuantos = 0;

/** Un producto de Bar Centro, creado como dueña para no depender de permisos. */
async function unProductoDePrueba(
  nombre?: string,
): Promise<{ productoId: string; localId: string }> {
  cuantos += 1;
  const localId = await base.localPorCodigo('bar-centro');

  const [fila] = await comoDuena<{ id: string }>(
    `insert into estook.producto (local_id, nombre, formato, factor, unidad_de_uso)
     values ($1, $2, 'Caja de 5 kg', 5000, 'g')
     returning id`,
    [localId, nombre ?? `Producto de prueba ${cuantos}`],
  );

  const productoId = fila?.id;
  if (productoId === undefined) throw new Error('No se ha podido crear el producto de prueba');
  return { productoId, localId };
}

/**
 * Apunta una línea del libro replicando lo que hace la capa de aplicación.
 *
 * Se hace a mano y no llamando al comando porque estas pruebas son de base de
 * datos: lo que comprueban es que la tabla, sus restricciones y sus políticas
 * hacen su trabajo. Que el comando la use bien lo comprueban las pruebas de
 * extremo a extremo.
 */
async function apunteDirecto(
  productoId: string,
  tipo: string,
  cuanto: number,
  coste: number | null,
  motivo: string | null = null,
  esEjemplo = false,
): Promise<void> {
  const [anterior] = await comoDuena<{ cantidad: string; coste: string }>(
    `select cantidad_despues::text as cantidad, coste_medio_despues::text as coste
       from estook.movimiento_de_stock where producto_id = $1 order by id desc limit 1`,
    [productoId],
  );

  const antes = {
    cantidad: cantidad(Number(anterior?.cantidad ?? 0)),
    coste: milesimas(Number(anterior?.coste ?? 0)),
  };

  // El saldo lo calcula el motor del dominio, igual que hace la capa de
  // aplicación. Escribirlo aquí a mano haría que la prueba comprobara su propia
  // aritmética en vez de la de verdad, que es la trampa de E4.
  const nuevo = siguienteEstado(antes, {
    tipo: esTipoDeMovimiento(tipo) ? tipo : 'entrada',
    cantidad: cantidad(cuanto),
    coste: coste === null ? null : milesimas(coste),
  });

  await comoDuena(
    `insert into estook.movimiento_de_stock
       (local_id, producto_id, tipo, cantidad, coste_milesimas,
        cantidad_despues, coste_medio_despues, motivo, fecha_operativa, es_ejemplo)
     select p.local_id, p.id, $2::estook.tipo_de_movimiento, $3, $4, $5, $6, $7, current_date, $8
       from estook.producto p where p.id = $1`,
    [productoId, tipo, cuanto, coste, nuevo.cantidad, nuevo.coste, motivo, esEjemplo],
  );
}

async function ponPrecio(
  productoId: string,
  precio: number,
  proveedorId: string | null,
): Promise<void> {
  await comoDuena(
    `insert into estook.precio_de_producto
       (producto_id, proveedor_id, precio_centimos, formato, factor, unidad_de_uso,
        coste_milesimas, desde, origen)
     select p.id, $2::uuid, $3::bigint, p.formato, p.factor, p.unidad_de_uso,
            round($3::numeric * 1000 / p.factor), current_date, 'a_mano'
       from estook.producto p where p.id = $1`,
    [productoId, proveedorId, precio],
  );
}

// ── El botón de M5, con las tablas de M6 debajo ──────────────────────────────

describe('quitar los ejemplos se lleva el inventario de mentira', () => {
  /**
   * **Esta es la promesa de M5 que M6 tiene que cumplir sin tocar su código.**
   *
   * «Un solo botón, **Quitar los ejemplos**, los borra todos de golpe»
   * (Manifiesto 8). M5 construyó el registro, el botón y la regla de que no
   * cuentan, y dejó escrito que las filas las siembran M6, M9 y M10.
   *
   * Lo que aquí se comprueba es que el botón **se lleva también lo que cuelga**:
   * el precio, el lote y las líneas del libro. Y hay dos cosas que podrían
   * romperlo y por eso se mira:
   *
   *   · El libro de movimientos **no tiene política de borrado** para las líneas
   *     de verdad, a propósito. Si la de ejemplo tampoco funcionara, el botón se
   *     quedaría a medias sin decir nada.
   *   · `quitar_ejemplos` **no lleva privilegio**, así que borra con los permisos
   *     de quien pulsa. Si el gerente no pudiera, quedarían huérfanos.
   */
  it('se lleva el producto, su precio, su lote y sus movimientos', async () => {
    const rosa = await base.personaPorCorreo(ROSA);
    const { productoId, localId } = await unProductoDePrueba('Ejemplo que hay que borrar');

    const [org] = await comoDuena<{ organizacion_id: string }>(
      `select organizacion_id from estook.local where id = $1`,
      [localId],
    );

    // Se marca como ejemplo y se apunta en el registro de M5, que es exactamente
    // lo que hace `sembrarElAlmacen` en el servidor.
    await comoDuena(`update estook.producto set es_ejemplo = true where id = $1`, [productoId]);
    await comoDuena(
      `insert into estook.dato_de_ejemplo (organizacion_id, local_id, tabla, fila_id)
       values ($1, $2, 'producto', $3)`,
      [org?.organizacion_id, localId, productoId],
    );

    await ponPrecio(productoId, 4250, null);
    await comoDuena(
      `insert into estook.lote (local_id, producto_id, codigo, caduca_el, recibido_el, es_ejemplo)
       values ($1, $2, 'L-1', current_date + 5, current_date, true)`,
      [localId, productoId],
    );
    // La marca se pone **al apuntar**, no después: el libro no admite `update`,
    // y eso también vale para el dueño de la tabla.
    await apunteDirecto(productoId, 'entrada', 5000, 392, null, true);
    await apunteDirecto(productoId, 'salida', -1200, null, null, true);

    // Antes: está todo.
    expect(await cuantasHay('producto', productoId)).toBe(1);
    expect(await cuantasHay('precio_de_producto', productoId)).toBe(1);
    expect(await cuantasHay('lote', productoId)).toBe(1);
    expect(await cuantasHay('movimiento_de_stock', productoId)).toBe(2);

    // Y se pulsa el botón, **con los permisos de quien lo pulsa**.
    const borradas = await base.comoPersona(rosa, async () => {
      const { rows } = await base.bd.query<{ quitar_ejemplos: number }>(
        `select estook.quitar_ejemplos($1) as quitar_ejemplos`,
        [localId],
      );
      return rows[0]?.quitar_ejemplos ?? 0;
    });

    expect(borradas).toBeGreaterThan(0);

    // Después: no queda nada, **ni colgando**.
    expect(await cuantasHay('producto', productoId)).toBe(0);
    expect(await cuantasHay('precio_de_producto', productoId)).toBe(0);
    expect(await cuantasHay('lote', productoId)).toBe(0);
    expect(await cuantasHay('movimiento_de_stock', productoId)).toBe(0);

    // Y el apunte del registro se va con él: si se quedara, la tarjeta del Panel
    // seguiría ofreciendo borrar algo que ya no existe.
    const [apuntes] = await comoDuena<{ cuantos: number }>(
      `select count(*)::int as cuantos from estook.dato_de_ejemplo where fila_id = $1`,
      [productoId],
    );
    expect(apuntes?.cuantos).toBe(0);
  });

  it('y no se lleva por delante el género de verdad', async () => {
    // Lo contrario también importa: el botón borra lo apuntado, y **nada más**.
    const rosa = await base.personaPorCorreo(ROSA);
    const { productoId, localId } = await unProductoDePrueba('Genero de verdad que se queda');
    await apunteDirecto(productoId, 'entrada', 1000, 300);

    await base.comoPersona(rosa, () =>
      base.bd.query(`select estook.quitar_ejemplos($1)`, [localId]),
    );

    expect(await cuantasHay('producto', productoId)).toBe(1);
    expect(await cuantasHay('movimiento_de_stock', productoId)).toBe(1);
  });
});

/** Cuántas filas de una tabla apuntan a ese producto. Se lee como dueña. */
async function cuantasHay(tabla: string, productoId: string): Promise<number> {
  const columna = tabla === 'producto' ? 'id' : 'producto_id';
  const [fila] = await comoDuena<{ cuantas: number }>(
    `select count(*)::int as cuantas from estook.${tabla} where ${columna} = $1`,
    [productoId],
  );
  return fila?.cuantas ?? 0;
}
