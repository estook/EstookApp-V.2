import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CORTE_POR_DEFECTO, jornadaDe, masDias } from '@estook/dominio';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * Compras · Precios (0199, apartado 26), con el despachador y la base de verdad.
 *
 * El aceite sube de 6,90 a 8,20 €/l en Frutas Vega, a quien se le compran 30 litros al mes, y otro
 * lo deja a 7,80: son 39 € más al mes, y 12 € que se pueden ahorrar. Los números de la maqueta.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;
let marcos: string;
let luis: string;
let vega: string;
let sur: string;
let aceite: string;

// La jornada, y no el día del calendario: entre las doce y la hora de corte no son lo mismo (0205).
const hoy = jornadaDe(new Date(Date.now()), 'Europe/Madrid', CORTE_POR_DEFECTO);

const comoDuena = async <T>(consulta: string, parametros: unknown[] = []): Promise<T[]> =>
  (await base.bd.query<T>(consulta, parametros)).rows;

interface Lista {
  resumen: { subidoAlMesCentimos: number; ahorroAlMesCentimos: number };
  suben: { producto: string; proveedor: string; alMesCentimos: number | null }[];
  bajan: { producto: string }[];
  ahorrar: { producto: string; mejor: string; ahorroAlMesCentimos: number | null }[];
  pactados: { producto: string; comoVa: string }[];
  subidas: { frase: string }[];
}
const laLista = async () => losDatos<Lista>(await api.consultar(rosa, 'comparar_precios'));

interface Ficha {
  actual: { proveedor: string; costePorUnidad: string; variacion: string | null } | null;
  grafica: { unidad: string; meses: string[]; lineas: { proveedor: string; euros: unknown[] }[] };
  masBaratos: { proveedor: string; proveedorId: string; ahorroAlMesCentimos: number | null }[];
  paraPedir: number;
  platos: { nombre: string; antes: number | null; ahora: number | null }[] | null;
  historia: unknown[];
}
const laFicha = async (quien = rosa) =>
  losDatos<Ficha>(await api.consultar(quien, 'un_precio_de_compra', { producto_id: aceite }));

/** Un precio con la fecha que haga falta: por la API siempre valen desde hoy. */
async function conHistoria(
  proveedorId: string,
  precios: readonly (readonly [centimosPorGarrafa: number, desde: number, hasta: number | null])[],
) {
  await comoDuena(
    'delete from estook.precio_de_producto where producto_id = $1 and proveedor_id = $2',
    [aceite, proveedorId],
  );
  for (const [precio, desde, hasta] of precios) {
    await comoDuena(
      `insert into estook.precio_de_producto
         (producto_id, proveedor_id, precio_centimos, formato, factor, unidad_de_uso, rendimiento,
          coste_milesimas, desde, hasta)
       values ($1, $2, $3, 'Garrafa 5 l', 5000, 'ml', 1, $4, $5, $6)`,
      [
        aceite,
        proveedorId,
        precio,
        precio / 5,
        masDias(hoy, desde),
        hasta === null ? null : masDias(hoy, hasta),
      ],
    );
  }
}

/** Una compra de otro día, sin mover el almacén: solo cuánto se compró, y a quién. */
async function comprado(proveedorId: string, litros: number, dia: number, tipo = 'entrega') {
  const [suyo] = await comoDuena<{ id: string }>(
    `insert into estook.albaran (local_id, proveedor_id, fecha, tipo)
     select local_id, id, $2, $3::estook.tipo_de_albaran from estook.proveedor where id = $1
     returning id`,
    [proveedorId, masDias(hoy, dia), tipo],
  );
  await comoDuena(
    'insert into estook.linea_de_albaran (albaran_id, producto_id, cantidad) values ($1, $2, $3)',
    [suyo?.id, aceite, litros * 1000],
  );
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
  rosa = await api.entrar('rosa@ejemplo.estook.com');
  marcos = await api.entrar('marcos@ejemplo.estook.com');
  luis = await api.entrar('luis@ejemplo.estook.com');
  const unProveedor = async (nombre: string) =>
    losDatos<{ proveedorId: string }>(await api.ejecutar(rosa, 'crear_proveedor', { nombre }))
      .proveedorId;
  vega = await unProveedor('Frutas Vega P');
  sur = await unProveedor('Aceites del Sur P');
  aceite = losDatos<{ productoId: string }>(
    await api.ejecutar(rosa, 'crear_producto', {
      nombre: 'Aceite de oliva P',
      unidad_de_uso: 'ml',
      formato: 'Garrafa 5 l',
      factor: 5000,
      proveedor_id: vega,
    }),
  ).productoId;
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('qué sube y dónde ahorrar', () => {
  it('sin compras ni historia, no se inventa nada', async () => {
    const { suben, bajan, ahorrar } = await laLista();
    for (const lista of [suben, bajan, ahorrar]) {
      expect(lista.filter((x) => x.producto === 'Aceite de oliva P')).toEqual([]);
    }
  });

  it('en euros al mes, con lo que se compra de verdad en tres meses', async () => {
    await conHistoria(vega, [
      [3_450, -150, -11],
      [4_100, -10, null],
    ]);
    await conHistoria(sur, [[3_900, -40, null]]);
    // 90 litros en tres meses: 95 que llegaron y 5 que se devolvieron.
    await comprado(vega, 50, -80);
    await comprado(vega, 45, -20);
    await comprado(vega, 5, -19, 'devolucion');
    // Lo de hace más de tres meses no cuenta, y dice desde cuándo se compra.
    await comprado(vega, 500, -120);

    const lista = await laLista();
    expect(lista.suben.find((s) => s.producto === 'Aceite de oliva P')).toMatchObject({
      proveedor: 'Frutas Vega P',
      dePrecioAPrecio: '6,90 → 8,20 €/l',
      variacion: '+19 %',
      alMesCentimos: 3_900,
    });
    expect(lista.ahorrar.find((s) => s.producto === 'Aceite de oliva P')).toMatchObject({
      mejor: 'Aceites del Sur P',
      mejorPorUnidad: '7,80 €/l',
      actual: 'Frutas Vega P',
      ahorroAlMesCentimos: 1_200,
    });
    expect(lista.resumen).toEqual({ subidoAlMesCentimos: 3_900, ahorroAlMesCentimos: 1_200 });
    // La app de quien no la ha vuelto a abrir sigue leyendo lo suyo.
    expect(lista.subidas[0]?.frase).toBe('Ha subido un 18,8 %.');
  });

  it('un proveedor desactivado, o un precio que no se ve desde hace medio año, no ahorra', async () => {
    await comoDuena('update estook.proveedor set activo = false where id = $1', [sur]);
    expect((await laLista()).ahorrar).toEqual([]);
    await comoDuena('update estook.proveedor set activo = true where id = $1', [sur]);
    await conHistoria(sur, [[3_900, -200, null]]);
    expect((await laLista()).ahorrar).toEqual([]);
    // Si se le compró hace poco a ese precio, sí: el precio es viejo, pero es el que cobra.
    await comprado(sur, 1, -30);
    expect((await laLista()).ahorrar).toHaveLength(1);
  });

  it('lo pactado: por encima, lo primero; y lo que ya se acabó no se reclama', async () => {
    const pactar = async (hasta: string | null) =>
      losDatos<{ pactadoId: string }>(
        await api.ejecutar(rosa, 'pactar_precio', {
          producto_id: aceite,
          proveedor_id: vega,
          precio_centimos: 3_750,
          hasta,
        }),
      );
    const { pactadoId } = await pactar(null);
    expect((await laLista()).pactados[0]).toMatchObject({
      comoVa: 'por_encima',
      pactadoPorUnidad: '7,50 €/l',
      cobradoPorUnidad: '8,20 €/l',
    });
    await comoDuena('update estook.precio_pactado set desde = $2, hasta = $3 where id = $1', [
      pactadoId,
      masDias(hoy, -60),
      masDias(hoy, -1),
    ]);
    expect((await laLista()).pactados[0]).toMatchObject({ comoVa: 'acabado', porEncima: false });
  });
});

describe('la página de un producto', () => {
  it('seis meses, a quién se le compra, y quién lo deja más barato', async () => {
    const ficha = await laFicha();
    expect(ficha.actual).toMatchObject({
      proveedor: 'Frutas Vega P',
      costePorUnidad: '8,20 €/l',
      variacion: '+19 %',
    });
    expect(ficha.grafica.unidad).toBe('l');
    expect(ficha.grafica.meses).toHaveLength(6);
    expect(ficha.grafica.lineas.map((l) => l.proveedor)).toEqual([
      'Frutas Vega P',
      'Aceites del Sur P',
    ]);
    expect(ficha.grafica.lineas[0]?.euros.at(-1)).toBe(8.2);
    expect(ficha.masBaratos).toHaveLength(1);
    expect(ficha.masBaratos[0]?.ahorroAlMesCentimos).toBeGreaterThan(0);
    expect(ficha.historia).toHaveLength(3);
  });

  it('los platos que lo llevan: lo que cuestan de cada venta, antes y ahora', async () => {
    const plato = losDatos<{ creados: { platoId: string }[] }>(
      await api.ejecutar(rosa, 'crear_platos', {
        seccion_id: null,
        platos: [{ nombre: 'Ensalada P', precio_centimos: 1_100 }],
      }),
    ).creados[0]?.platoId;
    losDatos(
      await api.ejecutar(rosa, 'guardar_ficha', {
        plato_id: plato,
        version: 0,
        lineas: [{ producto_id: aceite, cantidad: 100, unidad: 'ml' }],
        pasos: [],
      }),
    );
    const suyo = (await laFicha()).platos?.find((p) => p.nombre === 'Ensalada P');
    expect(suyo?.antes).not.toBeNull();
    expect(suyo?.ahora ?? 0).toBeGreaterThan(suyo?.antes ?? 0);
  });

  it('«Pedirle» abre un pedido con él; y si hay uno a medias, lo añade a ese sin repetirlo', async () => {
    const pedirle = async () =>
      losDatos<{ pedidoId: string; yaEstaba: boolean; lineas: number }>(
        await api.ejecutar(rosa, 'crear_pedido', {
          proveedor_id: sur,
          con_la_sugerencia: true,
          lineas: [{ producto_id: aceite, cantidad: 2 }],
        }),
      );
    // Uno a medias, sin él y ya con su versión leída.
    const aMedias = losDatos<{ pedidoId: string }>(
      await api.ejecutar(rosa, 'crear_pedido', { proveedor_id: sur, con_la_sugerencia: true }),
    );
    const version = async () =>
      losDatos<{ pedido: { version: string }; lineas: { cantidad: number }[] }>(
        await api.consultar(rosa, 'un_pedido', { pedido_id: aMedias.pedidoId }),
      );
    const antes = await version();
    expect(antes.lineas).toEqual([]);

    expect(await pedirle()).toMatchObject({
      pedidoId: aMedias.pedidoId,
      yaEstaba: true,
      lineas: 1,
    });
    const despues = await version();
    expect(despues.lineas).toMatchObject([{ cantidad: 2, precioCentimos: 3_900 }]);
    // Quien lo tuviera abierto no guarda encima de lo añadido.
    expect(despues.pedido.version).not.toBe(antes.pedido.version);

    // Otra vez: ya lo lleva, y la cantidad la manda quien la puso.
    expect(await pedirle()).toMatchObject({ lineas: 1 });
    expect((await version()).lineas).toHaveLength(1);
  });
});

describe('lo que se registra con días de retraso', () => {
  it('el precio que queda es el del papel más nuevo, se registren en el orden que se registren', async () => {
    const harina = losDatos<{ productoId: string }>(
      await api.ejecutar(rosa, 'crear_producto', {
        nombre: 'Harina P',
        unidad_de_uso: 'kg',
        formato: 'Saco 10 kg',
        factor: 10,
        proveedor_id: vega,
      }),
    ).productoId;
    const llego = async (numero: string, dia: number, precio: number) =>
      losDatos(
        await api.ejecutar(rosa, 'recibir_albaran', {
          proveedor_id: vega,
          numero,
          fecha: masDias(hoy, dia),
          lineas: [{ producto_id: harina, formatos: 3, precio_centimos: precio }],
        }),
      );
    // El domingo se pone al día: primero el de hace 40 días, luego el de hace 5 y luego el de hace 12.
    await llego('H-1', -40, 1_000);
    await llego('H-2', -5, 1_200);
    await llego('H-3', -12, 1_100);

    const ficha = losDatos<Ficha>(
      await api.consultar(rosa, 'un_precio_de_compra', { producto_id: harina }),
    );
    expect(ficha.actual).toMatchObject({ costePorUnidad: '1,20 €/kg', variacion: '+20 %' });
    expect(ficha.historia).toMatchObject([
      { desde: masDias(hoy, -5), precioCentimos: 1_200 },
      { desde: masDias(hoy, -40), precioCentimos: 1_000 },
    ]);
  });
});

describe('quién lo ve', () => {
  it('un cocinero, nada; y desde otro negocio, ese producto no existe', async () => {
    for (const [consulta, entrada] of [
      ['comparar_precios', {}],
      ['un_precio_de_compra', { producto_id: aceite }],
    ] as const) {
      expect(elFallo(await api.consultar(marcos, consulta, entrada)), consulta).toBe('sin_permiso');
    }
    const deLuis = await api.consultar(luis, 'un_precio_de_compra', { producto_id: aceite });
    expect(['no_existe', 'sin_permiso']).toContain(elFallo(deLuis));
  });
});
