import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **El almacén en tres grupos** (0185, 1 · 3; migración 0165): Comida, Bebida y Otro artículo, las
 * bebidas en siete categorías, y lo que es cada producto para Hacienda, que decide su IVA de compra.
 *
 * Se prueba con dos bases: una migrada, y otra sin la 0165, porque Richi despliega la API antes de
 * migrar (lección 225) y porque así se ve a la migración repartir lo que ya había.
 */

const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro

let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;

let antes: BaseDePrueba;
let apiAntes: ApiDePrueba;
let rosaAntes: string;

const leer = (nombre: string) =>
  readFile(new URL(`../migraciones/${nombre}`, import.meta.url), 'utf8');

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
  rosa = await api.entrar(ROSA);

  // Las semillas siembran los locales después de las migraciones, con las categorías de serie de
  // ahora: para tener un local como los de producción antes de la 0165, se deshace y se le vuelven a
  // sembrar las de antes.
  antes = await levantarBase();
  await antes.bd.exec(await leer('0165_el_almacen_en_tres_grupos.revertir.sql'));
  await antes.bd.exec(`
    delete from estook.categoria_de_producto c
     where c.nombre in ('Aguas', 'Refrescos', 'Zumos', 'Cervezas', 'Vinos y cava', 'Licores y destilados')
       and not exists (select 1 from estook.producto p where p.categoria_id = c.id);
    select estook.sembrar_categorias(l.id) from estook.local l where l.tipo is not null;
  `);
  apiAntes = montarLaApi(antes.bd);
  rosaAntes = await apiAntes.entrar(ROSA);
}, 240_000);

afterAll(async () => {
  await base.cerrar();
  await antes.cerrar();
});

async function enLaBase<T>(
  bd: BaseDePrueba,
  consulta: string,
  parametros: unknown[] = [],
): Promise<T[]> {
  const { rows } = await bd.bd.query<T>(consulta, parametros);
  return rows;
}

interface Categoria {
  readonly id: string;
  readonly nombre: string;
  readonly grupo: string | null;
}

async function lasCategorias(cual: ApiDePrueba, token: string): Promise<readonly Categoria[]> {
  return losDatos<{ categorias: Categoria[] }>(await cual.consultar(token, 'mis_productos', {}))
    .categorias;
}

async function loQueEs(bd: BaseDePrueba, productoId: string): Promise<string> {
  const [fila] = await enLaBase<{ c: string }>(
    bd,
    'select categoria_fiscal::text as c from estook.producto where id = $1',
    [productoId],
  );
  return fila?.c ?? '';
}

async function crear(
  cual: ApiDePrueba,
  token: string,
  entrada: Record<string, unknown>,
): Promise<string> {
  return losDatos<{ productoId: string }>(await cual.ejecutar(token, 'crear_producto', entrada))
    .productoId;
}

describe('las bebidas, en siete categorías', () => {
  it('un bar recibe Aguas, Refrescos, Zumos, Cervezas, Vinos y cava, y Licores y destilados', async () => {
    const nombres = (await lasCategorias(api, rosa)).map((c) => c.nombre);
    for (const nueva of [
      'Aguas',
      'Refrescos',
      'Zumos',
      'Cervezas',
      'Vinos y cava',
      'Licores y destilados',
      'Café e infusiones',
    ]) {
      expect(nombres, nueva).toContain(nueva);
    }
    // Las dos de antes, vacías, ya no se ofrecen.
    expect(nombres).not.toContain('Bebidas sin alcohol');
    expect(nombres).not.toContain('Bebidas con alcohol');
  });

  it('las de serie no dicen su grupo: lo dice su nombre', async () => {
    const categorias = await lasCategorias(api, rosa);
    expect(categorias.find((c) => c.nombre === 'Carnes')?.grupo).toBeNull();
  });

  it('el catálogo de referencia lleva sus bebidas a las categorías nuevas', async () => {
    const filas = await enLaBase<{ codigo: string; categoria: string }>(
      base,
      `select codigo, categoria from estook.producto_de_referencia
        where codigo in ('cerveza-tercio', 'agua-mineral-1l', 'ron-1l', 'vino-rosado', 'zumo-pina-1l')
        order by codigo`,
    );
    expect(Object.fromEntries(filas.map((f) => [f.codigo, f.categoria]))).toEqual({
      'agua-mineral-1l': 'Aguas',
      'cerveza-tercio': 'Cervezas',
      'ron-1l': 'Licores y destilados',
      'vino-rosado': 'Vinos y cava',
      'zumo-pina-1l': 'Zumos',
    });
  });
});

describe('«+ Otra» crea la categoría en su grupo', () => {
  it('una categoría creada en Bebida se queda en Bebida, aunque su nombre no lo diga', async () => {
    const { categoriaId } = losDatos<{ categoriaId: string }>(
      await api.ejecutar(rosa, 'crear_categoria', { nombre: 'Siropes', grupo: 'bebida' }),
    );
    const categorias = await lasCategorias(api, rosa);
    expect(categorias.find((c) => c.id === categoriaId)?.grupo).toBe('bebida');
  });
});

describe('lo dado de alta a mano ya no cuenta como comida sin más (el fallo 2)', () => {
  it('un ron sin decir qué es, es bebida con alcohol: 21 % de compra, no 10 %', async () => {
    const id = await crear(api, rosa, { nombre: 'Ron Brugal', zona: 'sala' });
    expect(await loQueEs(base, id)).toBe('bebida_alcoholica');
  });

  it('lo dice su categoría: lo de Cervezas, con alcohol', async () => {
    const cervezas = (await lasCategorias(api, rosa)).find((c) => c.nombre === 'Cervezas');
    const id = await crear(api, rosa, {
      nombre: 'Barril de la casa',
      zona: 'sala',
      categoria_id: cervezas?.id,
    });
    expect(await loQueEs(base, id)).toBe('bebida_alcoholica');
  });

  it('el aceite de oliva se compra al 4 % y el de girasol al 10 %', async () => {
    const aceites = (await lasCategorias(api, rosa)).find((c) => c.nombre === 'Aceites y grasas');
    const oliva = await crear(api, rosa, {
      nombre: 'Aceite de oliva de la almazara',
      categoria_id: aceites?.id,
    });
    const girasol = await crear(api, rosa, {
      nombre: 'Aceite de girasol de freír',
      categoria_id: aceites?.id,
    });
    expect(await loQueEs(base, oliva)).toBe('alimento_basico');
    expect(await loQueEs(base, girasol)).toBe('alimento');
  });

  it('lo de limpieza, otro artículo', async () => {
    const id = await crear(api, rosa, { nombre: 'Lejía de la buena', zona: 'limpieza' });
    expect(await loQueEs(base, id)).toBe('otros');
  });

  it('lo que elige la pantalla manda', async () => {
    const id = await crear(api, rosa, {
      nombre: 'Kombucha de la casa',
      zona: 'sala',
      categoria_fiscal: 'bebida_refrescante',
    });
    expect(await loQueEs(base, id)).toBe('bebida_refrescante');
  });
});

describe('la API desplegada antes de migrar (lección 225)', () => {
  it('la base no tiene la 0165', async () => {
    const [fila] = await enLaBase<{ hay: boolean }>(
      antes,
      `select exists (select 1 from information_schema.columns
                       where table_schema = 'estook' and table_name = 'categoria_de_producto'
                         and column_name = 'grupo') as hay`,
    );
    expect(fila?.hay).toBe(false);
  });

  it('el almacén se lee, con las categorías de siempre y sin grupo', async () => {
    const categorias = await lasCategorias(apiAntes, rosaAntes);
    expect(categorias.map((c) => c.nombre)).toContain('Bebidas con alcohol');
    expect(categorias.every((c) => c.grupo === null)).toBe(true);
  });

  it('«+ Otra» crea la categoría aunque todavía no se pueda guardar su grupo', async () => {
    const respuesta = await apiAntes.ejecutar(rosaAntes, 'crear_categoria', {
      nombre: 'Vermuts',
      grupo: 'bebida',
    });
    expect(respuesta.estado).toBe('ok');
  });

  it('dar de alta un producto a mano funciona, y ya no es comida sin más', async () => {
    const id = await crear(apiAntes, rosaAntes, { nombre: 'Ginebra de la casa', zona: 'sala' });
    expect(await loQueEs(antes, id)).toBe('bebida_alcoholica');
  });
});

describe('al migrar, lo que ya había se reparte', () => {
  it('cada bebida va a su categoría, lo que no se reconoce se queda, y el catálogo pasa al 4 %', async () => {
    const [local] = await enLaBase<{ id: string }>(
      antes,
      `select id from estook.local where codigo = 'bar-centro'`,
    );
    const localId = local?.id ?? '';
    const categoria = async (nombre: string) =>
      (
        await enLaBase<{ id: string }>(
          antes,
          `select id from estook.categoria_de_producto where local_id = $1 and nombre = $2`,
          [localId, nombre],
        )
      )[0]?.id ?? null;
    const conAlcohol = await categoria('Bebidas con alcohol');
    const sinAlcohol = await categoria('Bebidas sin alcohol');

    // Lo que había: una cerveza del catálogo, una ginebra y un agua a mano, una kombucha que no se
    // sabe qué es, y una leche del catálogo, copiada cuando el catálogo decía «alimento».
    const delCatalogo = async (codigo: string) =>
      (
        await enLaBase<{ id: string }>(
          antes,
          `select id from estook.producto_de_referencia where codigo = $1`,
          [codigo],
        )
      )[0]?.id ?? null;
    const nuevo = async (
      nombre: string,
      categoriaId: string | null,
      referencia: string | null,
      fiscal: string,
    ) =>
      (
        await enLaBase<{ id: string }>(
          antes,
          `insert into estook.producto
             (local_id, categoria_id, nombre, unidad_de_uso, categoria_fiscal, producto_de_referencia_id, zona)
           values ($1, $2, $3, 'ud', $4::estook.categoria_fiscal, $5, 'sala')
           returning id`,
          [localId, categoriaId, nombre, fiscal, referencia],
        )
      )[0]?.id ?? '';
    const cerveza = await nuevo(
      'Cerveza en botellín',
      conAlcohol,
      await delCatalogo('cerveza-tercio'),
      'bebida_alcoholica',
    );
    const ginebra = await nuevo('Ginebra Larios', conAlcohol, null, 'bebida_alcoholica');
    const agua = await nuevo('Agua de Solán', sinAlcohol, null, 'bebida_refrescante');
    const kombucha = await nuevo('Kombucha', sinAlcohol, null, 'bebida_refrescante');
    const leche = await nuevo(
      'Leche entera',
      null,
      await delCatalogo('leche-entera-6l'),
      'alimento',
    );
    const colaZero = await nuevo(
      'Cola zero',
      sinAlcohol,
      await delCatalogo('refresco-cola-zero-lata'),
      'bebida_refrescante',
    );

    await antes.bd.exec(await leer('0165_el_almacen_en_tres_grupos.sql'));

    const dondeEsta = async (productoId: string) =>
      (
        await enLaBase<{ nombre: string | null }>(
          antes,
          `select c.nombre from estook.producto p
             left join estook.categoria_de_producto c on c.id = p.categoria_id
            where p.id = $1`,
          [productoId],
        )
      )[0]?.nombre ?? null;
    expect(await dondeEsta(cerveza)).toBe('Cervezas');
    expect(await dondeEsta(ginebra)).toBe('Licores y destilados');
    expect(await dondeEsta(agua)).toBe('Aguas');
    expect(await dondeEsta(colaZero)).toBe('Refrescos');
    // No se adivina: la kombucha se queda, y por eso «Bebidas sin alcohol» sigue encendida.
    expect(await dondeEsta(kombucha)).toBe('Bebidas sin alcohol');
    const categorias = await lasCategorias(apiAntes, rosaAntes);
    const nombres = categorias.map((c) => c.nombre);
    expect(nombres).toContain('Bebidas sin alcohol');
    expect(nombres).not.toContain('Bebidas con alcohol');
    // Las que crea la migración dicen que son de Bebida.
    expect(categorias.find((c) => c.nombre === 'Cervezas')?.grupo).toBe('bebida');

    // La leche copiada del catálogo pasa al 4 % de compra; la cola zero, a lo que dijo la 0163.
    expect(await loQueEs(antes, leche)).toBe('alimento_basico');
    expect(await loQueEs(antes, colaZero)).toBe('bebida_refrescante_azucarada');
  });
});
