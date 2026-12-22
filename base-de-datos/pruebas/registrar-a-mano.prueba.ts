import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fechaOperativa, masDias, type FechaOperativa } from '@estook/dominio';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * Registrar una compra a mano (0199, apartado 20): el papel con el que viene, de qué día es, que
 * un tique no espere factura, que lo mismo no entre dos veces y lo de siempre de cada proveedor.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;
let marcos: string;
let luis: string;
let mercacentro: string;
let leche: string;
let pan: string;

/**
 * La jornada del local, no el día del calendario: pasada la medianoche y antes de la hora de corte,
 * el bar sigue en la jornada de ayer, y la prueba fallaba a esas horas (lección 356).
 */
let hoy: FechaOperativa;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
  rosa = await api.entrar('rosa@ejemplo.estook.com'); // gerente de Bar Centro
  marcos = await api.entrar('marcos@ejemplo.estook.com'); // cocinero de Bar Centro
  luis = await api.entrar('luis@ejemplo.estook.com'); // otra organización
  mercacentro = losDatos<{ proveedorId: string }>(
    await api.ejecutar(rosa, 'crear_proveedor', { nombre: 'Mercacentro' }),
  ).proveedorId;
  const producto = async (nombre: string, formato: string) =>
    losDatos<{ productoId: string }>(
      await api.ejecutar(rosa, 'crear_producto', {
        nombre,
        formato,
        factor: 1,
        unidad_de_uso: 'ud',
        cantidad_inicial: 4,
      }),
    ).productoId;
  hoy = fechaOperativa(
    losDatos<{ hoy: string }>(await api.consultar(rosa, 'a_quien_se_compra', {})).hoy,
  );
  leche = await producto('Leche de Mercacentro', 'Brik de 1 l');
  pan = await producto('Pan rallado de Mercacentro', 'Bolsa de 1 kg');
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

const comprar = (quien: string, mas: Record<string, unknown> = {}, cuantas = 12) =>
  api.ejecutar(quien, 'recibir_albaran', {
    proveedor_id: mercacentro,
    lineas: [{ producto_id: leche, formatos: cuantas }],
    ...mas,
  });

const cuantoHay = async (productoId: string) => {
  const { rows } = await base.bd.query<{ cantidad: string }>(
    'select cantidad::text as cantidad from estook.existencias where producto_id = $1',
    [productoId],
  );
  return Number(rows[0]?.cantidad ?? 0);
};

describe('registrar una compra a mano', () => {
  it('un tique entra en el almacén y no se queda esperando factura', async () => {
    const antes = losDatos<{ cuantos: { sinFactura: number } }>(
      await api.consultar(rosa, 'mis_albaranes', {}),
    ).cuantos.sinFactura;
    losDatos(
      await comprar(rosa, {
        papel: 'tique',
        lineas: [{ producto_id: leche, formatos: 12, importe_centimos: 1096 }],
      }),
    );
    expect(await cuantoHay(leche)).toBe(16);
    const lista = losDatos<{
      albaranes: { papel: string; proveedor: string }[];
      cuantos: { sinFactura: number };
    }>(await api.consultar(rosa, 'mis_albaranes', {}));
    expect(lista.albaranes[0]).toMatchObject({ papel: 'tique', proveedor: 'Mercacentro' });
    expect(lista.cuantos.sinFactura).toBe(antes);
    const pendientes = losDatos<{ albaranes: { proveedor: string }[] }>(
      await api.consultar(rosa, 'mis_albaranes', { vista: 'sin_factura' }),
    );
    expect(pendientes.albaranes.some((a) => a.proveedor === 'Mercacentro')).toBe(false);
  });

  it('el papel no se cambia después, como el resto del albarán', async () => {
    await expect(
      base.bd.query(`update estook.albaran set papel = 'factura' where proveedor_id = $1`, [
        mercacentro,
      ]),
    ).rejects.toThrow(/no se cambia/);
  });

  it('lo mismo, del mismo día y sin número, se pregunta antes de entrar otra vez', async () => {
    const fallo = elFallo(await comprar(rosa, { papel: 'tique' }));
    expect(fallo).toBe('ya_registrado');
    expect(await cuantoHay(leche)).toBe(16);
    // Con otra cantidad ya no es la misma.
    losDatos(await comprar(rosa, { papel: 'tique' }, 3));
    expect(await cuantoHay(leche)).toBe(19);
    // Y si una persona dice que es otra, entra.
    losDatos(await comprar(rosa, { papel: 'tique', repetido: true }, 3));
    expect(await cuantoHay(leche)).toBe(22);
  });

  it('se apunta con la fecha del papel, y ni el futuro ni hace dos años valen', async () => {
    const ayer = masDias(hoy, -2);
    const { albaranId } = losDatos<{ albaranId: string }>(
      await comprar(rosa, { fecha: ayer, numero: 'A-1' }, 1),
    );
    const uno = losDatos<{ albaran: { fecha: string; papel: string } }>(
      await api.consultar(rosa, 'un_albaran', { albaran_id: albaranId }),
    );
    expect(uno.albaran).toMatchObject({ fecha: ayer, papel: 'albaran' });
    expect(elFallo(await comprar(rosa, { fecha: masDias(hoy, 3) }))).toBe('faltan_datos');
    expect(elFallo(await comprar(rosa, { fecha: masDias(hoy, -800) }))).toBe('faltan_datos');
  });

  it('un papel de hace días no pisa un precio más nuevo', async () => {
    const conPrecio = (fecha: string, importe: number, numero: string) =>
      comprar(rosa, {
        fecha,
        numero,
        lineas: [{ producto_id: pan, formatos: 1, importe_centimos: importe }],
      });
    losDatos(await conPrecio(hoy, 160, 'P-2'));
    losDatos(await conPrecio(masDias(hoy, -5), 120, 'P-1'));
    const { productos } = losDatos<{ productos: { id: string; precioCentimos: number }[] }>(
      await api.consultar(rosa, 'lo_de_siempre', { proveedor_id: mercacentro }),
    );
    expect(productos.find((p) => p.id === pan)?.precioCentimos).toBe(160);
  });

  it('a quién se le compra, por lo último; y nada de esto a la cocina (0199, 23)', async () => {
    const quienes = losDatos<{
      proveedores: { nombre: string; ultima: { fecha: string; papel: string } | null }[];
      hoy: string;
    }>(await api.consultar(rosa, 'a_quien_se_compra', {}));
    expect(quienes.proveedores[0]).toMatchObject({ nombre: 'Mercacentro' });
    expect(quienes.proveedores[0]?.ultima?.fecha).toBe(quienes.hoy);

    const suyo = losDatos<{ productos: Record<string, unknown>[] }>(
      await api.consultar(rosa, 'lo_de_siempre', { proveedor_id: mercacentro }),
    );
    expect(suyo.productos[0]).toMatchObject({ nombre: 'Leche de Mercacentro', hay: 23 });

    expect(elFallo(await api.consultar(marcos, 'a_quien_se_compra', {}))).toBe('sin_permiso');
    expect(
      elFallo(await api.consultar(marcos, 'lo_de_siempre', { proveedor_id: mercacentro })),
    ).toBe('sin_permiso');
  });

  it('otra empresa no ve nada de esto', async () => {
    const quienes = losDatos<{ proveedores: { nombre: string }[] }>(
      await api.consultar(luis, 'a_quien_se_compra', {}),
    );
    expect(quienes.proveedores.some((p) => p.nombre === 'Mercacentro')).toBe(false);
    expect(elFallo(await api.consultar(luis, 'lo_de_siempre', { proveedor_id: mercacentro }))).toBe(
      'no_existe',
    );
    expect(elFallo(await comprar(luis))).toBe('no_existe');
  });
});

it('de madrugada, la jornada es la de ayer y el día del calendario, el de hoy', async () => {
  // A las 01:30 el bar sigue en la jornada de ayer, pero una factura con la fecha de hoy es de hoy.
  const deNoche = montarLaApi(base.bd, { ahora: () => new Date('2026-12-22T00:30:00Z') });
  const quien = await deNoche.entrar('rosa@ejemplo.estook.com');
  const dias = losDatos<{ hoy: string; hoyDelCalendario: string }>(
    await deNoche.consultar(quien, 'a_quien_se_compra', {}),
  );
  expect(dias.hoy).toBe('2026-12-21');
  expect(dias.hoyDelCalendario).toBe('2026-12-22');
});
