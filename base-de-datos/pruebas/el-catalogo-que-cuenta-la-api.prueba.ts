import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * **El catálogo de referencia que cuenta `bd:comprobar-api`** (lección 333, como la 318).
 *
 * La 0165 repartió las dos categorías de bebidas del catálogo en seis (Aguas, Refrescos, Zumos,
 * Cervezas, Vinos y cava, Licores): pasaron de 22 a 26, y `bd:comprobar-api` siguió esperando 22. El
 * 15-dic dio en rojo una base que estaba bien. Aquí se leen los números que espera la comprobación y se
 * comparan con la base de las pruebas: si una migración cambia lo sembrado, esta prueba lo dice en el
 * mismo pull request.
 */
let base: BaseDePrueba;

beforeAll(async () => {
  base = await levantarBase();
}, 60_000);

afterAll(async () => {
  await base.cerrar();
});

/** Lo que espera `comprobar-api.mjs` para cada número del catálogo (`catalogo.<dato> === N`). */
function loQueEspera(dato: string): number {
  const comprobacion = readFileSync(
    fileURLToPath(new URL('../herramientas/comprobar-api.mjs', import.meta.url)),
    'utf8',
  );
  const numero = new RegExp(`catalogo\\.${dato} === (\\d+)`).exec(comprobacion)?.[1];
  if (numero === undefined) throw new Error(`comprobar-api.mjs ya no mira catalogo.${dato}`);
  return Number(numero);
}

describe('el catálogo de referencia', () => {
  it('son los números que espera bd:comprobar-api', async () => {
    const { rows } = await base.bd.query<Record<string, number>>(`
      select (select count(*) from estook.alergeno)::int                                 as alergenos,
             (select count(*) from estook.producto_de_referencia)::int                   as productos,
             (select count(distinct categoria) from estook.producto_de_referencia)::int  as categorias,
             (select count(*) from estook.receta_de_referencia)::int                     as recetas,
             (select count(*) from estook.linea_de_receta_de_referencia)::int            as lineas,
             (select count(*) from estook.objetivo_de_partida)::int                      as objetivos
    `);
    const enLaBase = rows[0] ?? {};
    const datos = ['alergenos', 'productos', 'categorias', 'recetas', 'lineas', 'objetivos'];
    expect(Object.fromEntries(datos.map((d) => [d, loQueEspera(d)]))).toEqual(
      Object.fromEntries(datos.map((d) => [d, enLaBase[d]])),
    );
  });
});
