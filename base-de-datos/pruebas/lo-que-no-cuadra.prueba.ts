import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fechaOperativa, masDias, type FechaOperativa } from '@estook/dominio';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * Lo que no cuadra (0199, 27), contra la base: cada producto en negativo con su causa, lo que ve quien
 * no la arregla, y **que nada cuente dos veces** al registrar una compra que ya se había contado.
 * El escandallo que resta de más y las mesas sin cobrar, en `lo-vendido-baja.prueba.ts`.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;
let marcos: string;
let proveedor: string;
let hoy: FechaOperativa;

const enLaBase = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

async function producto(nombre: string, cantidad?: number): Promise<string> {
  return losDatos<{ productoId: string }>(
    await api.ejecutar(rosa, 'crear_producto', {
      nombre,
      formato: 'Kilo',
      factor: 1,
      unidad_de_uso: 'kg',
      precio_centimos: 1000,
      ...(cantidad === undefined ? {} : { cantidad_inicial: cantidad }),
    }),
  ).productoId;
}

const sacar = async (id: string, cuanto: number) =>
  losDatos<{ movimientoId: string }>(
    await api.ejecutar(rosa, 'apuntar_salida', {
      producto_id: id,
      cuanto,
      aunque_no_conste: true,
    }),
  ).movimientoId;

const contar = async (id: string, hay: number) =>
  losDatos(await api.ejecutar(rosa, 'ajustar_stock', { producto_id: id, hay, motivo: 'Contado' }));

async function hayEn(id: string): Promise<number> {
  const [fila] = await enLaBase<{ cantidad: string }>(
    'select cantidad::text as cantidad from estook.existencias where producto_id = $1',
    [id],
  );
  return Number(fila?.cantidad ?? 0);
}

interface NoCuadran {
  productos: {
    id: string;
    hay: number;
    porQue: ({ que: string } & Record<string, unknown>) | null;
    cuenta: { que: string; cuanto: number }[];
  }[];
  sinContar: number;
  puedeRegistrarCompras: boolean;
}
const noCuadran = async (quien: string) =>
  losDatos<NoCuadran>(await api.consultar(quien, 'lo_que_no_cuadra', {}));
const suyo = async (quien: string, id: string) =>
  (await noCuadran(quien)).productos.find((p) => p.id === id);

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
  rosa = await api.entrar('rosa@ejemplo.estook.com'); // gerente de Bar Centro
  marcos = await api.entrar('marcos@ejemplo.estook.com'); // cocinero de Bar Centro
  proveedor = losDatos<{ proveedorId: string }>(
    await api.ejecutar(rosa, 'crear_proveedor', { nombre: 'Pescados Norte' }),
  ).proveedorId;
  // La jornada del local, no el día del calendario (lección 356).
  hoy = fechaOperativa(
    losDatos<{ hoy: string }>(await api.consultar(rosa, 'a_quien_se_compra', {})).hoy,
  );
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('cada producto en negativo dice por qué', () => {
  it('un pedido que tenía que haber llegado, y al recibirlo cuadra', async () => {
    const dorada = await producto('Dorada', 6);
    await sacar(dorada, 10);
    const { pedidoId } = losDatos<{ pedidoId: string }>(
      await api.ejecutar(rosa, 'crear_pedido', {
        proveedor_id: proveedor,
        lineas: [{ producto_id: dorada, cantidad: 12 }],
      }),
    );
    losDatos(
      await api.ejecutar(rosa, 'enviar_pedido', {
        pedido_id: pedidoId,
        canal: 'telefono',
        llega_el: hoy,
      }),
    );
    const antes = await suyo(rosa, dorada);
    expect(antes).toMatchObject({
      hay: -4,
      porQue: { que: 'pedido', pedidoId, proveedor: 'Pescados Norte', cuanto: 12 },
    });
    // La cuenta da lo que consta: lo que se dio de alta y lo que salió.
    expect(antes?.cuenta.reduce((s, l) => s + l.cuanto, 0)).toBe(-4);

    losDatos(await api.ejecutar(rosa, 'recibir_albaran', { pedido_id: pedidoId, entero: true }));
    expect(await hayEn(dorada)).toBe(8);
    expect(await suyo(rosa, dorada)).toBeUndefined();
  });

  it('una salida enorme se puede anular, y si se contó después ya no se propone', async () => {
    const arroz = await producto('Arroz', 12);
    const movimientoId = await sacar(arroz, 2000);
    expect(await suyo(rosa, arroz)).toMatchObject({
      hay: -1988,
      porQue: { que: 'salida', movimientoId, cuanto: 2000, habia: 12 },
    });
    losDatos(
      await api.ejecutar(rosa, 'anular_movimiento', {
        movimiento_id: movimientoId,
        motivo: 'Mal tecleada',
      }),
    );
    expect(await suyo(rosa, arroz)).toBeUndefined();

    const harina = await producto('Harina', 12);
    await sacar(harina, 2000);
    await contar(harina, 5);
    await sacar(harina, 6);
    // Lo de antes de contar ya lo corrigió quien contó: anularlo lo contaría dos veces.
    expect(await suyo(rosa, harina)).toMatchObject({ hay: -1, porQue: { que: 'contado' } });
  });

  it('lo que nunca se ha contado lo dice, y desde cinco van juntos', async () => {
    const aceitunas = await producto('Aceitunas');
    await sacar(aceitunas, 2.4);
    expect(await suyo(rosa, aceitunas)).toMatchObject({ porQue: { que: 'nunca' } });
    for (const nombre of ['Uno', 'Dos', 'Tres', 'Cuatro']) await sacar(await producto(nombre), 1);
    const junto = await noCuadran(rosa);
    expect(junto.sinContar).toBe(5);
    expect(junto.productos.some((p) => p.id === aceitunas)).toBe(false);
  });

  it('a un cocinero no se le cuenta lo de compras, y contar sí le sale', async () => {
    const merluza = await producto('Merluza', 3);
    await sacar(merluza, 5);
    const patatas = await producto('Patatas', 25);
    await sacar(patatas, 26);
    const { pedidoId } = losDatos<{ pedidoId: string }>(
      await api.ejecutar(rosa, 'crear_pedido', {
        proveedor_id: proveedor,
        lineas: [{ producto_id: merluza, cantidad: 6 }],
      }),
    );
    losDatos(
      await api.ejecutar(rosa, 'enviar_pedido', {
        pedido_id: pedidoId,
        canal: 'telefono',
        llega_el: hoy,
      }),
    );
    expect(await suyo(marcos, merluza)).toMatchObject({ hay: -2, porQue: null });
    expect(await suyo(marcos, patatas)).toMatchObject({ porQue: { que: 'contado' } });
    expect((await noCuadran(marcos)).puedeRegistrarCompras).toBe(false);
    expect(elFallo(await api.consultar(null, 'lo_que_no_cuadra', {}))).not.toBeNull();
  });

  it('en Hoy no sale como agotado: sale aparte, y solo a quien lo arregla', async () => {
    const almacen = losDatos<{
      atencion: { estado: string }[];
      noCuadran: { nombre: string }[];
    }>(await api.consultar(rosa, 'almacen_hoy', {}));
    expect(almacen.atencion.some((p) => p.estado === 'negativo')).toBe(false);
    expect(almacen.noCuadran.map((p) => p.nombre)).toContain('Patatas');

    const ids = async (quien: string) =>
      losDatos<{ cosas: { id: string }[] }>(await api.consultar(quien, 'lo_de_hoy', {})).cosas.map(
        (c) => c.id,
      );
    expect(await ids(rosa)).toContain('no-cuadran');
    expect(await ids(marcos)).not.toContain('no-cuadran');
  });
});

describe('que nada cuente dos veces', () => {
  const preguntar = async (productos: string[], fecha?: string) =>
    losDatos<{ productos: { productoId: string; hay: number; ya: boolean; contadoEl: string }[] }>(
      await api.consultar(rosa, 'lo_ya_contado', {
        productos: productos.join(','),
        ...(fecha === undefined ? {} : { fecha }),
      }),
    ).productos;
  const comprar = (id: string, cuanto: number, mas: Record<string, unknown>) =>
    api.ejecutar(rosa, 'recibir_albaran', {
      proveedor_id: proveedor,
      lineas: [{ producto_id: id, formatos: cuanto, importe_centimos: cuanto * 1000 }],
      ...mas,
    });

  it('una compra de hace días, de algo contado después: se propone que ya estaba', async () => {
    const jamon = await producto('Jamón', 3);
    const chuleton = await producto('Chuletón', 3);
    await contar(jamon, 10);
    expect(await preguntar([jamon, chuleton], masDias(hoy, -2))).toMatchObject([
      { productoId: jamon, hay: 10, ya: true, contadoEl: hoy },
    ]);
    // La de hoy se pregunta también, sin darlo por hecho.
    expect(await preguntar([jamon])).toMatchObject([{ productoId: jamon, ya: false }]);

    const { albaranId } = losDatos<{ albaranId: string }>(
      await comprar(jamon, 7, { fecha: masDias(hoy, -2), numero: 'YA-1', ya_estaban: [jamon] }),
    );
    // El almacén no sube, y la compra está entera, con su precio.
    expect(await hayEn(jamon)).toBe(10);
    const [linea] = await enLaBase<{ cantidad: string; importe: number }>(
      `select cantidad::text as cantidad, importe_centimos::int as importe
         from estook.linea_de_albaran where albaran_id = $1`,
      [albaranId],
    );
    expect(Number(linea?.cantidad)).toBe(7);
    expect(linea?.importe).toBe(7000);

    // Y lo que entra y sale no cuenta como gastado: el pedido sugerido se fía de eso.
    const ficha = losDatos<{ producto: { consumo: { porDia: number | null } } }>(
      await api.consultar(rosa, 'un_producto', { producto_id: jamon }),
    );
    expect(ficha.producto.consumo.porDia ?? 0).toBe(0);
  });

  it('si la persona dice que no estaba, entra como siempre', async () => {
    const lomo = await producto('Lomo', 3);
    await contar(lomo, 8);
    losDatos(await comprar(lomo, 6, { fecha: masDias(hoy, -2), numero: 'YA-2' }));
    expect(await hayEn(lomo)).toBe(14);
  });

  it('decir que ya estaba algo que no se ha contado no se lo cree: entra', async () => {
    const pavo = await producto('Pavo', 3);
    losDatos(await comprar(pavo, 6, { numero: 'YA-3', ya_estaban: [pavo] }));
    expect(await hayEn(pavo)).toBe(9);
  });

  it('entre dos inventarios, cuenta donde se contó: ni falta ni sobra', async () => {
    const queso = await producto('Queso', 10);
    const inventario = async (cuanto: number) =>
      losDatos(
        await api.ejecutar(rosa, 'cerrar_recuento', {
          lineas: [{ producto_id: queso, hay: cuanto }],
        }),
      );
    await inventario(10);
    await sacar(queso, 2);
    // Llegaron 7 y nadie los apuntó: al contar hay 15.
    await inventario(15);
    losDatos(
      await comprar(queso, 7, { fecha: masDias(hoy, -1), numero: 'YA-4', ya_estaban: [queso] }),
    );
    expect(await hayEn(queso)).toBe(15);
    const gastado = losDatos<{
      productos: { id: string; entro: number; gastado: number; apuntado: number }[];
    }>(await api.consultar(rosa, 'la_desviacion', {}));
    // 10 + 7 − 15: se gastaron 2, que son los que se apuntaron.
    expect(gastado.productos.find((p) => p.id === queso)).toMatchObject({
      entro: 7,
      gastado: 2,
      apuntado: 2,
    });
  });
});
