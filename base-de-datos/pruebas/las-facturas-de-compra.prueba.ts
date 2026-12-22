import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { modeloDeMentira } from '../../servidor/ia/modelo.ts';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * La factura de un proveedor, entera (0199, apartados 22 y 25; migración 0177):
 *
 *   · se guarda su papel tal como llegó, 6 años, y lo ve solo quien ve precios de ese local;
 *   · se compara con lo registrado y dice qué no cuadra;
 *   · se puede cambiar qué compras cubre, reclamarla, darla por resuelta y quitarla, y **todo lo que
 *     tocó vuelve a su sitio**: las compras, lo corregido y los precios;
 *   · registrar el albarán que le faltaba la completa sola, y una compra que llega con su factura
 *     la guarda sola.
 */

let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;
let marcos: string;
let proveedorId: string;
let localId: string;
let solomillo: string;
let pollo: string;
let hoy: string;
/** El día del local, que acaba de madrugada: es el de sus compras. */
let jornada: string;
const almacen = almacenEnMemoria();
const elPdf = pdfDeMentira();
const SECRETO = 'el-secreto-del-reloj-de-las-facturas';

const UN_PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(200, 65)]).toString('base64');
const UN_JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]);

async function comoDuena<T>(consulta: string, parametros: unknown[] = []): Promise<T[]> {
  const { rows } = await base.bd.query<T>(consulta, parametros);
  return rows;
}

interface UnaFactura {
  factura: {
    comoVa: { como: string; frase: string; reclamaCentimos: number };
    diferenciaCentimos: number | null;
    reclamadaEn: string | null;
    baseCentimos: number;
  };
  albaranes: { id: string; lineas: { id: string; importeFacturadoCentimos: number | null }[] }[];
  delPapel: { numero: string; como: string; albaran_id: string | null; en_la_factura?: string }[];
  papel: { nombre: string; tipo: string; enlace: string }[];
  seGuardaHasta: string;
  reclamar: { texto: string; whatsapp: string | null } | null;
  suAbono: { numero: string } | null;
}

const laFactura = async (id: string) =>
  losDatos<UnaFactura>(await api.consultar(rosa, 'una_factura', { factura_id: id }));

async function comprar(
  numero: string | null,
  lineas: readonly (readonly [string, number])[],
  mas: Record<string, unknown> = {},
): Promise<{ albaranId: string; factura: { id: string; numero: string; como: string } | null }> {
  return losDatos(
    await api.ejecutar(rosa, 'recibir_albaran', {
      proveedor_id: proveedorId,
      ...(numero === null ? { repetido: true } : { numero }),
      lineas: lineas.map(([producto_id, importe]) => ({
        producto_id,
        formatos: 1,
        precio_centimos: importe,
        importe_centimos: importe,
      })),
      ...mas,
    }),
  );
}

const guardar = async (datos: Record<string, unknown>) =>
  losDatos<{ facturaId: string; estado: string; diferenciaCentimos: number | null }>(
    await api.ejecutar(rosa, 'registrar_factura', {
      proveedor_id: proveedorId,
      fecha: hoy,
      ...datos,
    }),
  );

const elPrecio = async (productoId: string) =>
  (
    await comoDuena<{ precio: string }>(
      `select precio_centimos::text as precio from estook.precio_de_producto
        where producto_id = $1 and proveedor_id = $2 and hasta is null`,
      [productoId, proveedorId],
    )
  )[0]?.precio;

const suFactura = async (albaranId: string) =>
  (
    await comoDuena<{ factura_id: string | null }>(
      'select factura_id from estook.albaran where id = $1',
      [albaranId],
    )
  )[0]?.factura_id;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { almacen, pdf: elPdf });
  await comoDuena('update plataforma.fogon set encendido = true where unica');
  await comoDuena(
    `insert into plataforma.fogon_del_cliente (organizacion_id, encendido)
     select organizacion_id, true from estook.local where codigo = 'bar-centro'
     on conflict (organizacion_id) do update set encendido = true`,
  );
  await comoDuena(`update estook.organizacion set es_ejemplo = false where codigo = 'bar-centro'`);
  await comoDuena(`update estook.local set es_ejemplo = false where codigo = 'bar-centro'`);
  await comoDuena(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO],
  );
  rosa = await api.entrar('rosa@ejemplo.estook.com');
  marcos = await api.entrar('marcos@ejemplo.estook.com');
  [{ id: localId, hoy, jornada }] = (await comoDuena<{ id: string; hoy: string; jornada: string }>(
    `select id::text as id, to_char(now() at time zone zona_horaria, 'YYYY-MM-DD') as hoy,
            to_char(now() at time zone zona_horaria - hora_de_corte::interval, 'YYYY-MM-DD') as jornada
       from estook.local where codigo = 'bar-centro'`,
  )) as [{ id: string; hoy: string; jornada: string }];
  proveedorId = losDatos<{ proveedorId: string }>(
    await api.ejecutar(rosa, 'crear_proveedor', {
      nombre: 'Carnes de la Prueba',
      cif: 'B00000042',
      whatsapp: '612 34 56 78',
    }),
  ).proveedorId;
  const crear = async (nombre: string) =>
    losDatos<{ productoId: string }>(
      await api.ejecutar(rosa, 'crear_producto', {
        nombre,
        formato: 'Pieza',
        factor: 1,
        unidad_de_uso: 'ud',
        proveedor_id: proveedorId,
      }),
    ).productoId;
  solomillo = await crear('Solomillo de prueba');
  pollo = await crear('Pollo de prueba');
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('El papel, tal como llegó', () => {
  const envio = '00000000-0000-4000-8000-00000000f001';
  let facturaId: string;

  const subir = (quien: string, mas: Record<string, unknown> = {}) =>
    api.ejecutar(quien, 'guardar_papel_de_factura', {
      envio_id: envio,
      pagina: 1,
      tipo: 'application/pdf',
      nombre: 'factura-A-1182.pdf',
      contenido: UN_PDF,
      ...mas,
    });

  it('se sube antes, para borrar al día siguiente si no se guarda la factura', async () => {
    losDatos(await subir(rosa));
    const [papel] = await comoDuena<{ clave: string; horas: number }>(
      `select clave, round(extract(epoch from borrar_el - now()) / 3600)::int as horas
         from estook.papel_de_factura where envio_id = $1`,
      [envio],
    );
    expect(papel?.clave).toBe(`facturas-de-compra/${localId}/${envio}/papel-1.pdf`);
    expect(papel?.horas).toBe(24);
    // El mismo dos veces, no; y lo que no es lo que dice ser, tampoco.
    expect(elFallo(await subir(rosa))).toBe('ya_hecho');
    expect(elFallo(await subir(rosa, { pagina: 2, contenido: UN_JPEG.toString('base64') }))).toBe(
      'faltan_datos',
    );
    expect(elFallo(await subir(marcos, { pagina: 2 }))).toBe('sin_permiso');
  });

  it('al guardarla se queda 6 años contados desde que acaba el suyo', async () => {
    ({ facturaId } = await guardar({ numero: 'PAPEL-1', base_centimos: 100, envio_id: envio }));
    const leida = await laFactura(facturaId);
    expect(leida.papel).toMatchObject([{ nombre: 'factura-A-1182.pdf', tipo: 'application/pdf' }]);
    expect(leida.seGuardaHasta).toBe(`${String(Number(hoy.slice(0, 4)) + 6)}-12-31`);
    const [papel] = await comoDuena<{ hasta: string }>(
      `select to_char(borrar_el at time zone 'UTC', 'YYYY-MM-DD') as hasta
         from estook.papel_de_factura where factura_id = $1`,
      [facturaId],
    );
    expect(papel?.hasta).toBe(`${String(Number(hoy.slice(0, 4)) + 7)}-01-01`);
    // A una guardada no se le cuela otra hoja con el mismo envío.
    expect(elFallo(await subir(rosa, { pagina: 2 }))).toBe('ya_hecho');
  });

  it('no lo ve nadie de otro negocio, ni quien no ve precios, ni pidiéndoselo a la base', async () => {
    const cuantos = async (correo: string) =>
      (
        await base.comoPersona(await base.personaPorCorreo(correo), () =>
          base.bd.query('select 1 from estook.papel_de_factura'),
        )
      ).rows.length;
    expect(await cuantos('rosa@ejemplo.estook.com')).toBe(1);
    expect(await cuantos('marcos@ejemplo.estook.com')).toBe(0);
    expect(await cuantos('elena@ejemplo.estook.com')).toBe(0);
    await expect(
      comoDuena(
        `insert into estook.papel_de_factura (local_id, envio_id, pagina, clave, tipo, nombre, bytes, borrar_el)
         values ($1, gen_random_uuid(), 1, 'facturas-de-compra/otro/x.pdf', 'application/pdf', 'x', 1, now())`,
        [localId],
      ),
    ).rejects.toThrow(/papel_de_factura_clave_de_su_local/);
  });

  it('al quitarla, su papel se borra a los 30 días, y el reloj borra el fichero', async () => {
    losDatos(await api.ejecutar(rosa, 'quitar_factura', { factura_id: facturaId }));
    const [papel] = await comoDuena<{ dias: number; clave: string }>(
      `select round(extract(epoch from borrar_el - now()) / 86400)::int as dias, clave
         from estook.papel_de_factura where envio_id = $1`,
      [envio],
    );
    expect(papel?.dias).toBe(30);
    expect(elFallo(await api.consultar(rosa, 'una_factura', { factura_id: facturaId }))).toBe(
      'no_existe',
    );
    await comoDuena(`update estook.papel_de_factura set borrar_el = now() - interval '1 minute'`);
    await montarLaApi(base.bd, { almacen }).despachador.latir(
      { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
      SECRETO,
    );
    expect(await comoDuena('select 1 from estook.papel_de_factura')).toHaveLength(0);
    expect(await almacen.enlace(papel?.clave ?? '', 60)).toBeNull();
    // Y su número queda libre para la buena.
    const otra = await guardar({ numero: 'PAPEL-1', base_centimos: 100 });
    losDatos(await api.ejecutar(rosa, 'quitar_factura', { factura_id: otra.facturaId }));
  });
});

describe('Lo que cobra, contra lo registrado', () => {
  let uno: string;
  let dos: string;
  let facturaId: string;

  it('la que cuadra hasta 5 céntimos, cuadra; con portes, también', async () => {
    const a = await comprar('C-1', [[solomillo, 1000]]);
    const f = await guardar({
      numero: 'C-F1',
      base_centimos: 1604,
      total_centimos: 1764,
      cargos_centimos: 600,
      albaranes: [a.albaranId],
    });
    expect(f).toMatchObject({ estado: 'conciliada', diferenciaCentimos: 4 });
    expect((await laFactura(f.facturaId)).factura.comoVa.frase).toBe('Cuadra');
  });

  it('dice qué albarán cobra de más, y el mensaje para reclamarlo viene escrito', async () => {
    uno = (
      await comprar('8803', [
        [solomillo, 9920],
        [pollo, 14_770],
      ])
    ).albaranId;
    dos = (await comprar('8807', [[pollo, 5000]])).albaranId;
    const f = await guardar({
      numero: 'A-1182',
      base_centimos: 30_930,
      albaranes: [uno, dos],
      albaranes_del_papel: [
        { numero: '8803', fecha: hoy, importe_centimos: 25_930, albaran_id: uno },
        { numero: '8807', fecha: hoy, importe_centimos: 5000, albaran_id: dos },
      ],
    });
    facturaId = f.facturaId;
    const leida = await laFactura(facturaId);
    expect(leida.factura.comoVa).toMatchObject({
      como: 'de_mas',
      frase: 'Te cobran 12,40 € de más',
      reclamaCentimos: 1240,
    });
    expect(leida.reclamar?.texto).toContain(
      'cobra 259,30 € por el albarán 8803, y lo que nos llegó suma 246,90 €: son 12,40 € de más, sin IVA.',
    );
    expect(leida.reclamar?.whatsapp).toBe('34612345678');
    losDatos(await api.ejecutar(rosa, 'reclamar_factura', { factura_id: facturaId }));
    expect((await laFactura(facturaId)).factura.reclamadaEn).not.toBeNull();
  });

  it('si el bueno es el de la factura, el precio cambia desde hoy; y si se deshace, vuelve', async () => {
    expect(await elPrecio(solomillo)).toBe('9920');
    const linea = (
      await comoDuena<{ id: string }>(
        `select id::text as id from estook.linea_de_albaran where albaran_id = $1 and producto_id = $2`,
        [uno, solomillo],
      )
    )[0]?.id;
    const conciliar = (correcciones: unknown[]) =>
      api.ejecutar(rosa, 'conciliar_factura', {
        factura_id: facturaId,
        albaranes: [uno, dos],
        correcciones,
      });
    losDatos(await conciliar([{ linea_de_albaran_id: linea, importe_centimos: 11_160 }]));
    expect(await elPrecio(solomillo)).toBe('11160');
    let leida = await laFactura(facturaId);
    expect(leida.factura.comoVa.como).toBe('cuadra');
    // Ya no hay nada que reclamar: la cuenta es otra.
    expect(leida.factura.reclamadaEn).toBeNull();
    // Volver a guardarla igual no abre otro precio.
    const cuantos = () =>
      comoDuena('select 1 from estook.precio_de_producto where producto_id = $1', [solomillo]);
    const antes = (await cuantos()).length;
    losDatos(await conciliar([{ linea_de_albaran_id: linea, importe_centimos: 11_160 }]));
    expect((await cuantos()).length).toBe(antes);

    losDatos(await conciliar([]));
    leida = await laFactura(facturaId);
    expect(leida.factura.comoVa.como).toBe('de_mas');
    expect(leida.albaranes[0]?.lineas.every((l) => l.importeFacturadoCentimos === null)).toBe(true);
    expect(await elPrecio(solomillo)).toBe('9920');
  });

  it('un precio puesto después no se pisa al deshacer la corrección', async () => {
    const linea = (
      await comoDuena<{ id: string }>(
        `select id::text as id from estook.linea_de_albaran where albaran_id = $1 and producto_id = $2`,
        [uno, solomillo],
      )
    )[0]?.id;
    losDatos(
      await api.ejecutar(rosa, 'conciliar_factura', {
        factura_id: facturaId,
        albaranes: [uno, dos],
        correcciones: [{ linea_de_albaran_id: linea, importe_centimos: 11_160 }],
      }),
    );
    losDatos(
      await api.ejecutar(rosa, 'poner_precio', {
        producto_id: solomillo,
        proveedor_id: proveedorId,
        precio_centimos: 12_000,
      }),
    );
    losDatos(
      await api.ejecutar(rosa, 'conciliar_factura', {
        factura_id: facturaId,
        albaranes: [uno, dos],
      }),
    );
    expect(await elPrecio(solomillo)).toBe('12000');
  });

  it('cambiar qué compras cubre suelta las que ya no van, y sirven para otra', async () => {
    losDatos(
      await api.ejecutar(rosa, 'conciliar_factura', { factura_id: facturaId, albaranes: [uno] }),
    );
    expect(await suFactura(dos)).toBeNull();
    const otra = await guardar({ numero: 'A-1183', base_centimos: 5000, albaranes: [dos] });
    expect(otra.estado).toBe('conciliada');
    // Y una compra no puede estar en dos.
    expect(
      elFallo(
        await api.ejecutar(rosa, 'conciliar_factura', {
          factura_id: facturaId,
          albaranes: [uno, dos],
        }),
      ),
    ).toBe('ya_hecho');
    // Si el papel cobra un albarán que ya está en otra, se dice en cuál.
    losDatos(
      await api.ejecutar(rosa, 'conciliar_factura', {
        factura_id: facturaId,
        albaranes: [uno],
        albaranes_del_papel: [
          { numero: '8803', fecha: hoy, importe_centimos: 25_930, albaran_id: uno },
          { numero: '08807', fecha: hoy, importe_centimos: 5000, albaran_id: null },
        ],
      }),
    );
    const leida = await laFactura(facturaId);
    expect(leida.delPapel[1]).toMatchObject({ como: 'en_otra', en_la_factura: 'A-1183' });
    expect(leida.factura.comoVa.reclamaCentimos).toBe(6240);
    expect(leida.reclamar?.texto).toContain('ya estaba en la factura A-1183');
  });

  it('se corrigen sus datos, y no se repite el número de otra', async () => {
    const datos = {
      proveedor_id: proveedorId,
      numero: 'A-1182',
      fecha: hoy,
      vence_el: null,
      base_centimos: 24_690,
      total_centimos: null,
      cargos_centimos: 0,
    };
    losDatos(
      await api.ejecutar(rosa, 'conciliar_factura', {
        factura_id: facturaId,
        albaranes: [uno],
        albaranes_del_papel: [],
        datos,
      }),
    );
    expect((await laFactura(facturaId)).factura).toMatchObject({
      baseCentimos: 24_690,
      comoVa: { como: 'cuadra' },
    });
    expect(
      elFallo(
        await api.ejecutar(rosa, 'conciliar_factura', {
          factura_id: facturaId,
          albaranes: [uno],
          datos: { ...datos, numero: 'a1183' },
        }),
      ),
    ).toBe('ya_registrado');
  });

  it('al quitarla, sus compras vuelven a estar sin factura y no sale en ningún sitio', async () => {
    losDatos(await api.ejecutar(rosa, 'quitar_factura', { factura_id: facturaId }));
    expect(await suFactura(uno)).toBeNull();
    const lista = losDatos<{ facturas: { id: string }[]; esperan: { proveedorId: string }[] }>(
      await api.consultar(rosa, 'mis_facturas'),
    );
    expect(lista.facturas.map((f) => f.id)).not.toContain(facturaId);
    expect(lista.esperan.map((e) => e.proveedorId)).toContain(proveedorId);
    const buscado = losDatos<{ id: string }[]>(
      await api.consultar(rosa, 'buscar', { texto: 'A-1182' }),
    );
    expect(buscado.map((r) => r.id)).not.toContain(facturaId);
    // Ni se toca desde la base: lo quitado, quitado.
    await expect(
      comoDuena(`update estook.factura_de_compra set numero = 'Z' where id = $1`, [facturaId]),
    ).rejects.toThrow(/se quitó/);
  });

  it('un cocinero no la guarda, ni la quita, ni la reclama', async () => {
    const f = await guardar({ numero: 'COCI-1', base_centimos: 100 });
    for (const [que, datos] of [
      [
        'registrar_factura',
        { proveedor_id: proveedorId, numero: 'X', fecha: hoy, base_centimos: 1 },
      ],
      ['conciliar_factura', { factura_id: f.facturaId, albaranes: [] }],
      ['reclamar_factura', { factura_id: f.facturaId }],
      ['resolver_factura', { factura_id: f.facturaId, resuelta: true }],
      ['quitar_factura', { factura_id: f.facturaId }],
      [
        'leer_factura_con_fogon',
        { fotos: [{ tipo: 'image/jpeg', base64: UN_JPEG.toString('base64') }] },
      ],
    ] as const) {
      expect(elFallo(await api.ejecutar(marcos, que, datos))).toBe('sin_permiso');
    }
    expect(elFallo(await api.consultar(marcos, 'una_factura', { factura_id: f.facturaId }))).toBe(
      'sin_permiso',
    );
    losDatos(await api.ejecutar(rosa, 'quitar_factura', { factura_id: f.facturaId }));
  });
});

describe('Un albarán que falta', () => {
  let facturaId: string;
  const conElQueFalta = {
    numero: 'B-20',
    base_centimos: 1960,
    albaranes_del_papel: [
      { numero: 'AL-26/8809', fecha: null, importe_centimos: 1960, albaran_id: null },
    ],
  };

  it('se guarda igual, y dice cuál es', async () => {
    ({ facturaId } = await guardar(conElQueFalta));
    const leida = await laFactura(facturaId);
    expect(leida.factura.comoVa.frase).toBe('Falta un albarán: el AL-26/8809');
    // No se reclama nada: puede que solo falte apuntarlo.
    expect(leida.reclamar).toBeNull();
  });

  it('al registrarlo se une solo, y la cuenta se vuelve a hacer', async () => {
    const otro = await comprar('9999', [[pollo, 100]]);
    expect(otro.factura).toBeNull();
    const suya = await comprar('AL268809', [[pollo, 1960]]);
    expect(suya.factura).toMatchObject({ id: facturaId, numero: 'B-20', como: 'unida' });
    const leida = await laFactura(facturaId);
    expect(leida.factura.comoVa.como).toBe('cuadra');
    expect(leida.delPapel[0]?.como).toBe('unida');
  });

  it('desde la propia factura se une aunque el número se escriba de otra forma', async () => {
    const f = await guardar({
      ...conElQueFalta,
      numero: 'B-21',
      albaranes_del_papel: [
        { numero: '7001', fecha: null, importe_centimos: 1960, albaran_id: null },
      ],
    });
    const suya = await comprar('7-001-B', [[pollo, 1960]], {
      de_la_factura: { factura_id: f.facturaId, numero: '7001' },
    });
    expect(suya.factura?.id).toBe(f.facturaId);
    expect((await laFactura(f.facturaId)).factura.comoVa.como).toBe('cuadra');
  });

  it('si no ha llegado, se reclama', async () => {
    const f = await guardar({
      numero: 'B-22',
      base_centimos: 9620,
      albaranes_del_papel: [
        {
          numero: '8810',
          fecha: null,
          importe_centimos: 9620,
          albaran_id: null,
          no_ha_llegado: true,
        },
      ],
    });
    expect((await laFactura(f.facturaId)).factura.comoVa.frase).toBe('Te cobran 96,20 € de más');
    expect((await laFactura(f.facturaId)).reclamar?.texto).toContain(
      'cobra el albarán 8810, de 96,20 €, y esa entrega no nos ha llegado',
    );
  });
});

describe('Una compra que llega con su factura', () => {
  it('la guarda sola en Facturas, con su papel y lo que cobra', async () => {
    const envio = '00000000-0000-4000-8000-00000000f002';
    losDatos(
      await api.ejecutar(rosa, 'guardar_papel_de_factura', {
        envio_id: envio,
        pagina: 1,
        tipo: 'image/jpeg',
        nombre: 'foto.jpg',
        contenido: UN_JPEG.toString('base64'),
      }),
    );
    const compra = await comprar('553', [[pollo, 3000]], {
      papel: 'factura',
      factura: { base_centimos: 3500, total_centimos: 3850, cargos_centimos: 500 },
      envio_id: envio,
    });
    expect(compra.factura).toMatchObject({ numero: '553', como: 'guardada' });
    const leida = await laFactura(compra.factura?.id ?? '');
    expect(leida.factura).toMatchObject({ baseCentimos: 3500, comoVa: { como: 'cuadra' } });
    expect(leida.papel).toHaveLength(1);
  });

  it('si ya se había adjuntado, se une a ella y no se guarda otra', async () => {
    const f = await guardar({ numero: 'F-554', base_centimos: 2000 });
    const compra = await comprar('F554', [[pollo, 2000]], { papel: 'factura' });
    expect(compra.factura).toMatchObject({ id: f.facturaId, como: 'unida' });
    expect((await laFactura(f.facturaId)).factura.comoVa.como).toBe('cuadra');
  });

  it('un tique no guarda ninguna factura', async () => {
    expect((await comprar('T-1', [[pollo, 100]], { papel: 'tique' })).factura).toBeNull();
  });
});

describe('El abono', () => {
  it('cierra la factura que cobró de más; y si se quita, vuelve a estar pendiente', async () => {
    const compra = await comprar('9001', [[pollo, 10_000]]);
    const f = await guardar({
      numero: 'D-1',
      base_centimos: 11_240,
      albaranes: [compra.albaranId],
    });
    const para = losDatos<{ cobraronDeMas: { id: string; deMasCentimos: number }[] }>(
      await api.consultar(rosa, 'para_conciliar', { proveedor_id: proveedorId }),
    );
    expect(para.cobraronDeMas).toContainEqual(
      expect.objectContaining({ id: f.facturaId, deMasCentimos: 1240 }),
    );
    const abono = await guardar({
      tipo: 'abono',
      numero: 'AB-9',
      base_centimos: 1240,
      arregla_a: f.facturaId,
    });
    expect(abono.estado).toBe('conciliada');
    const cerrada = await laFactura(f.facturaId);
    expect(cerrada.factura.comoVa.frase).toBe('Resuelta');
    expect(cerrada.suAbono?.numero).toBe('AB-9');
    losDatos(await api.ejecutar(rosa, 'quitar_factura', { factura_id: abono.facturaId }));
    expect((await laFactura(f.facturaId)).factura.comoVa.como).toBe('de_mas');

    // A mano, si se arregla de otra forma; y se puede volver atrás.
    const resolver = (resuelta: boolean) =>
      api.ejecutar(rosa, 'resolver_factura', { factura_id: f.facturaId, resuelta });
    losDatos(await resolver(true));
    expect((await laFactura(f.facturaId)).factura.comoVa.como).toBe('resuelta');
    losDatos(await resolver(false));
    expect((await laFactura(f.facturaId)).factura.comoVa.como).toBe('de_mas');
  });
});

describe('La lista de facturas y la de lo comprado', () => {
  it('cada filtro trae lo que dice cada factura, y ninguna cae en dos', async () => {
    interface Lista {
      facturas: {
        id: string;
        tipo: string;
        diferenciaCentimos: number | null;
        comoVa: { como: string };
      }[];
      cuantos: { todas: number; noCuadran: number; faltaAlbaran: number };
    }
    const pide = async (vista: string) =>
      losDatos<Lista>(await api.consultar(rosa, 'mis_facturas', { vista, limite: '200' }));
    const todas = await pide('todas');
    const noCuadran = await pide('no_cuadran');
    const falta = await pide('falta_albaran');
    expect(noCuadran.facturas.length).toBeGreaterThan(0);
    expect(falta.facturas).toHaveLength(todas.cuantos.faltaAlbaran);
    expect(noCuadran.facturas).toHaveLength(todas.cuantos.noCuadran);
    // La base y el dominio dicen lo mismo de cada una.
    const deNoCuadra = new Set(['de_mas', 'de_menos', 'sin_precio']);
    const deFalta = new Set(['falta_albaran', 'sin_compras']);
    const ids = (lista: Lista) => new Set(lista.facturas.map((f) => f.id));
    for (const f of todas.facturas) {
      expect(ids(noCuadran).has(f.id), f.comoVa.como).toBe(deNoCuadra.has(f.comoVa.como));
      expect(ids(falta).has(f.id), f.comoVa.como).toBe(deFalta.has(f.comoVa.como));
    }
  });

  it('sin factura todavía, por proveedor y sin los tiques', async () => {
    const { esperan } = losDatos<{
      esperan: { proveedorId: string; compras: number; sumaCentimos: number }[];
    }>(await api.consultar(rosa, 'mis_facturas'));
    const [a] = await comoDuena<{ n: number; suma: number }>(
      `select count(distinct a.id)::int as n,
              sum(coalesce(l.importe_facturado_centimos, l.importe_centimos))::int as suma
         from estook.albaran a join estook.linea_de_albaran l on l.albaran_id = a.id
        where a.proveedor_id = $1 and a.factura_id is null and a.papel <> 'tique'`,
      [proveedorId],
    );
    expect(esperan.find((e) => e.proveedorId === proveedorId)).toMatchObject({
      compras: a?.n,
      sumaCentimos: a?.suma,
    });
  });

  it('por meses: lo que suma, qué trae cada compra y hasta qué mes hay', async () => {
    const mes = jornada.slice(0, 7);
    const lista = losDatos<{
      albaranes: { fecha: string; trae: string[]; totalCentimos: number; tipo: string }[];
      mes: { compras: number; sumaCentimos: number; primero: string; ultimo: string };
    }>(await api.consultar(rosa, 'mis_albaranes', { mes }));
    expect(lista.albaranes.every((a) => a.fecha.startsWith(mes))).toBe(true);
    expect(lista.mes.compras).toBe(lista.albaranes.filter((a) => a.tipo === 'entrega').length);
    expect(lista.mes.sumaCentimos).toBe(
      lista.albaranes.reduce((s, a) => s + (a.tipo === 'devolucion' ? -1 : 1) * a.totalCentimos, 0),
    );
    expect(lista.mes.ultimo).toBe(hoy.slice(0, 7));
    expect(lista.albaranes[0]).toMatchObject({
      hora: expect.stringMatching(/^\d{1,2}:\d{2}$/) as string,
    });
    // Lo que más pesa, primero.
    expect(lista.albaranes.map((a) => a.trae)).toContainEqual([
      'Pollo de prueba',
      'Solomillo de prueba',
    ]);
    const vacio = losDatos<{ albaranes: unknown[]; mes: { compras: number } }>(
      await api.consultar(rosa, 'mis_albaranes', { mes: '2020-01' }),
    );
    expect(vacio.albaranes).toEqual([]);
    expect(vacio.mes.compras).toBe(0);
  });

  it('una compra se descarga en PDF, con sus importes, solo quien ve precios', async () => {
    const [una] = await comoDuena<{ id: string }>(
      `select id from estook.albaran where proveedor_id = $1 and numero = '8803'`,
      [proveedorId],
    );
    const pdf = losDatos<{ nombre: string }>(
      await api.consultar(rosa, 'compra_en_pdf', { albaran_id: una?.id ?? '' }),
    );
    expect(pdf.nombre).toBe(`albaran-8803-${jornada}.pdf`);
    const pagina = elPdf.hechos.at(-1)?.html ?? '';
    expect(pagina).toContain('Solomillo de prueba');
    expect(pagina).toContain('246,90');
    expect(
      elFallo(await api.consultar(marcos, 'compra_en_pdf', { albaran_id: una?.id ?? '' })),
    ).toBe('sin_permiso');
  });
});

describe('Fogón la lee', () => {
  const COPIADA = {
    tipo: 'factura',
    proveedor: 'CARNES DE LA PRUEBA, S.L.',
    proveedor_nif: 'B-00.000.042',
    proveedor_telefono: '',
    proveedor_correo: '',
    numero: 'L-1',
    fecha: '',
    vence: '',
    albaranes: [{ numero: '9999', fecha: '', importe: '1,00' }],
    lineas: [{ albaran: '9999', texto: 'POLLO', importe: '1,00' }],
    cargos: [],
    ivas: [{ tipo: '10', base: '1,00', cuota: '0,10' }],
    base: '1,00',
    total: '1,10',
  };
  const leer = async (papel: Record<string, unknown> = {}) =>
    montarLaApi(base.bd, {
      almacen,
      fogon: modeloDeMentira(() => JSON.stringify({ ...COPIADA, ...papel })),
    }).ejecutar(rosa, 'leer_factura_con_fogon', {
      fotos: [{ tipo: 'image/jpeg', base64: UN_JPEG.toString('base64') }],
    });

  it('devuelve lo comprobado y de quién es, sin guardar nada', async () => {
    const [d, m, a] = [hoy.slice(8), hoy.slice(5, 7), hoy.slice(0, 4)];
    const antes = await comoDuena('select 1 from estook.factura_de_compra');
    const leida = losDatos<Record<string, unknown>>(await leer({ fecha: `${d}/${m}/${a}` }));
    expect(leida).toMatchObject({
      otroPapel: null,
      proveedor: { como: 'seguro', id: proveedorId },
      factura: { numero: 'L-1', fecha: hoy, baseCentimos: 100, suma: true, faltan: [] },
      yaGuardada: null,
    });
    expect(await comoDuena('select 1 from estook.factura_de_compra')).toHaveLength(antes.length);
    const [gasto] = await comoDuena<{ creditos: number }>(
      `select creditos from estook.llamada_a_fogon where que = 'leer_factura'`,
    );
    expect(gasto?.creditos).toBe(3);
  });

  it('avisa de que ya está guardada, y de que es otro papel', async () => {
    expect(
      losDatos<{ yaGuardada: unknown }>(await leer({ numero: 'D1' })).yaGuardada,
    ).toMatchObject({ numero: 'D-1' });
    expect(losDatos<{ otroPapel: string }>(await leer({ tipo: 'albaran' })).otroPapel).toBe(
      'albaran',
    );
    expect(elFallo(await leer({ tipo: 'otro' }))).toBe('faltan_datos');
  });
});
