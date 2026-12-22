import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * **La API de las facturas antes de la 0177** (lección 225): Richi despliega la API y migra después.
 * En ese rato, registrar una compra, apuntar una factura, verlas y que lata el reloj siguen igual que
 * antes; y lo nuevo dice que se está poniendo al día, en vez de fallar.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;
const SECRETO = 'el-secreto-del-reloj-antes-de-migrar-las-facturas';

beforeAll(async () => {
  base = await levantarBase();
  await base.bd.exec(
    await readFile(
      new URL('../migraciones/0177_la_factura_de_compra.revertir.sql', import.meta.url),
      'utf8',
    ),
  );
  await base.bd.query(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO],
  );
  api = montarLaApi(base.bd, { almacen: almacenEnMemoria() });
  rosa = await api.entrar('rosa@ejemplo.estook.com');
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

describe('Las facturas con la API desplegada antes de migrar', () => {
  it('se registra una compra con su factura, se apunta la factura y se ven', async () => {
    const { proveedorId } = losDatos<{ proveedorId: string }>(
      await api.ejecutar(rosa, 'crear_proveedor', { nombre: 'Carnes de Antes' }),
    );
    const { productoId } = losDatos<{ productoId: string }>(
      await api.ejecutar(rosa, 'crear_producto', {
        nombre: 'Panceta de antes',
        formato: 'Pieza',
        factor: 1,
        unidad_de_uso: 'ud',
        proveedor_id: proveedorId,
      }),
    );
    const compra = losDatos<{ albaranId: string; factura: unknown }>(
      await api.ejecutar(rosa, 'recibir_albaran', {
        proveedor_id: proveedorId,
        numero: '77',
        papel: 'factura',
        lineas: [{ producto_id: productoId, formatos: 1, precio_centimos: 1000 }],
      }),
    );
    expect(compra.factura).toBeNull();

    const guardada = losDatos<{ facturaId: string; estado: string }>(
      await api.ejecutar(rosa, 'registrar_factura', {
        proveedor_id: proveedorId,
        numero: 'F-77',
        fecha: '2026-01-15',
        base_centimos: 1200,
        albaranes: [compra.albaranId],
      }),
    );
    expect(guardada.estado).toBe('con_diferencia');
    const leida = losDatos<{ factura: { comoVa: { frase: string } }; papel: unknown[] }>(
      await api.consultar(rosa, 'una_factura', { factura_id: guardada.facturaId }),
    );
    expect(leida.factura.comoVa.frase).toBe('Te cobran 2,00 € de más');
    expect(leida.papel).toEqual([]);
    const lista = losDatos<{ facturas: unknown[]; cuantos: { noCuadran: number } }>(
      await api.consultar(rosa, 'mis_facturas', { vista: 'no_cuadran' }),
    );
    expect(lista.facturas).toHaveLength(lista.cuantos.noCuadran);
    losDatos(await api.consultar(rosa, 'para_conciliar', { proveedor_id: proveedorId }));
    losDatos(await api.consultar(rosa, 'mis_albaranes', { mes: '2026-01' }));

    // Lo nuevo lo dice, y no toca nada.
    for (const [que, datos] of [
      ['quitar_factura', { factura_id: guardada.facturaId }],
      ['reclamar_factura', { factura_id: guardada.facturaId }],
      ['conciliar_factura', { factura_id: guardada.facturaId, albaranes: [] }],
      [
        'guardar_papel_de_factura',
        {
          envio_id: crypto.randomUUID(),
          pagina: 1,
          tipo: 'application/pdf',
          nombre: 'x.pdf',
          contenido: Buffer.from('%PDF-1.7 hola').toString('base64'),
        },
      ],
    ] as const) {
      expect(elFallo(await api.ejecutar(rosa, que, datos)), que).toMatch(/faltan_datos|ya_hecho/);
    }
  });

  it('el reloj late', async () => {
    await expect(
      api.despachador.latir({ tokenDeSesion: null, correlacionId: crypto.randomUUID() }, SECRETO),
    ).resolves.toBeDefined();
  });
});
