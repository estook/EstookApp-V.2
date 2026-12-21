import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { modeloDeMentira } from '../../servidor/ia/modelo.ts';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * Registrar con una foto o un PDF, entero (0199, apartado 21; migración 0176):
 *
 *   · sin elegir antes el proveedor: Estook lo busca con lo que pone el papel, y lo dudoso se
 *     pregunta;
 *   · los productos nuevos vienen con su nombre propuesto;
 *   · las hojas se guardan al leer, se unen a la compra al registrarla y se borran solas: al día
 *     siguiente si no se registra, a los 3 meses si se registra;
 *   · las ve solo quien ve precios de ese local, y nadie de otro negocio.
 */

let base: BaseDePrueba;
let rosa: string;
let marcos: string;
let elena: string;
let proveedorId: string;
const almacen = almacenEnMemoria();
const SECRETO = 'el-secreto-del-reloj-de-las-hojas';

const UN_JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]);
const FOTO = { tipo: 'image/jpeg', base64: UN_JPEG.toString('base64') };

async function comoDuena<T>(consulta: string, parametros: unknown[] = []): Promise<T[]> {
  const { rows } = await base.bd.query<T>(consulta, parametros);
  return rows;
}

const LINEA = {
  pagina: 1,
  texto: 'ALMEJA JAPONESA MALLA 1K',
  producto: '',
  cantidad: '2',
  unidad: 'KG',
  bultos: '',
  precio: '12,40',
  descuento: '',
  importe: '24,80',
  iva: '10',
  lote: '',
  caduca: '',
  se_lee: true,
};

/** Lo que «ha copiado» la IA, escrito aquí. */
function apiQueLee(papel: Record<string, unknown>, ahora?: string): ApiDePrueba {
  return montarLaApi(base.bd, {
    almacen,
    ...(ahora === undefined ? {} : { ahora: () => new Date(ahora) }),
    fogon: modeloDeMentira(() =>
      JSON.stringify({
        tipo: 'albaran',
        numero: '7001',
        fecha: '20/12/2026',
        proveedor: 'MARISCOS DE LA PRUEBA, S.L.',
        proveedor_nif: 'B-00.000.042',
        proveedor_telefono: '555 01 23 45',
        proveedor_correo: '',
        otro_papel: '',
        hojas: '',
        cargos: [],
        ivas: [{ tipo: '10', base: '24,80', cuota: '2,48' }],
        suma_del_papel: '27,28',
        precios_con_iva: 'no',
        lineas: [LINEA],
        nombres: [{ texto: LINEA.texto, nombre: 'Almeja japonesa' }],
        ...papel,
      }),
    ),
  });
}

interface Leido {
  papel: string;
  lecturaId: string | null;
  proveedor: {
    como: string;
    id: string | null;
    nombre: string | null;
    delPapel: { nombre: string | null; nif: string | null; telefono: string | null };
  };
  dudas: string[];
  lineas: { producto: unknown; nombrePropuesto: string | null; precioDelPapelCentimos?: number }[];
}

const leer = async (papel: Record<string, unknown> = {}, quien = rosa, ahora?: string) =>
  losDatos<Leido>(
    await apiQueLee(papel, ahora).ejecutar(quien, 'leer_albaran_con_fogon', {
      fotos: [FOTO, FOTO],
    }),
  );

beforeAll(async () => {
  base = await levantarBase();
  const api = montarLaApi(base.bd, { almacen });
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
  elena = await api.entrar('elena@ejemplo.estook.com');
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('Sin elegir antes el proveedor', () => {
  it('uno que no tienes viene relleno con lo del papel, y el producto nuevo con su nombre', async () => {
    const leido = await leer();
    expect(leido.proveedor).toMatchObject({
      como: 'nuevo',
      id: null,
      delPapel: {
        nombre: 'Mariscos de la Prueba, S.L.',
        nif: 'B00000042',
        telefono: '555012345',
      },
    });
    expect(leido.lineas[0]).toMatchObject({
      producto: null,
      nombrePropuesto: 'Almeja japonesa',
      precioDelPapelCentimos: 1240,
    });
  });

  it('con su NIF en la ficha, es ese aunque el papel lo escriba de otra forma', async () => {
    proveedorId = losDatos<{ proveedorId: string }>(
      await montarLaApi(base.bd).ejecutar(rosa, 'crear_proveedor', {
        nombre: 'Mariscos Prueba',
        cif: 'B00000042',
      }),
    ).proveedorId;
    expect((await leer()).proveedor).toMatchObject({ como: 'seguro', id: proveedorId });
  });

  it('uno que se parece se pregunta, nunca se da por hecho', async () => {
    const leido = await leer({ proveedor: 'MARISCOS PRUEBA NORTE', proveedor_nif: '' });
    expect(leido.proveedor).toMatchObject({ como: 'quiza', id: proveedorId });
  });

  it('si las hojas son de dos papeles distintos, lo dice', async () => {
    expect((await leer({ otro_papel: '7002' })).dudas).toContain('dos_papeles');
  });

  it('quien no ve precios no lee papeles: no le toca registrarlos', async () => {
    const deMarcos = await apiQueLee({}).ejecutar(marcos, 'leer_albaran_con_fogon', {
      fotos: [FOTO],
    });
    expect(elFallo(deMarcos)).toBe('sin_permiso');
  });

  it('una devolución es un albarán al revés: el cocinero tampoco la apunta', async () => {
    const [p] = await comoDuena<{ id: string; local_id: string }>(
      `select id, local_id from estook.proveedor
        where local_id = (select id from estook.local where codigo = 'bar-centro') limit 1`,
    );
    if (p === undefined) throw new Error('Sin proveedor de ejemplo');
    const deMarcos = await montarLaApi(base.bd).ejecutar(marcos, 'devolver_al_proveedor', {
      proveedor_id: p.id,
      motivo: 'Ha llegado en mal estado',
      // El permiso se mira antes que el producto: no hace falta uno de verdad.
      lineas: [{ producto_id: '00000000-0000-4000-8000-000000000001', cantidad: 1 }],
    });
    expect(elFallo(deMarcos)).toBe('sin_permiso');
    // Y la base lo niega igual, aunque alguien se salte el servidor.
    const marcosId = await base.personaPorCorreo('marcos@ejemplo.estook.com');
    await expect(
      base.comoPersona(marcosId, () =>
        base.bd.query(
          `insert into estook.albaran (local_id, proveedor_id, tipo, fecha, recibido_por)
           values ($1, $2, 'devolucion', current_date, $3)`,
          [p.local_id, p.id, marcosId],
        ),
      ),
    ).rejects.toThrow();
  });
});

describe('La foto, 3 meses', () => {
  it('se guarda al leer, en la carpeta de su local, para borrar al día siguiente', async () => {
    const leido = await leer();
    expect(leido.lecturaId).not.toBeNull();
    const filas = await comoDuena<{ clave: string; un_dia: boolean; albaran_id: string | null }>(
      `select clave, albaran_id, borrar_el - creado_en < interval '25 hours' as un_dia
         from estook.hoja_de_compra where lectura_id = $1 order by pagina`,
      [leido.lecturaId],
    );
    const centro = await base.localPorCodigo('bar-centro');
    expect(filas).toHaveLength(2);
    expect(filas.every((f) => f.clave.startsWith(`compras/${centro}/`) && f.un_dia)).toBe(true);
    expect(filas.every((f) => f.albaran_id === null)).toBe(true);
    expect(almacen.claves()).toEqual(expect.arrayContaining(filas.map((f) => f.clave)));
  });

  it('al registrarla se une a la compra, 3 meses, y la ve quien ve precios', async () => {
    const leido = await leer({ numero: '7100' });
    const api = montarLaApi(base.bd, { almacen });
    const almeja = losDatos<{ productoId: string }>(
      await api.ejecutar(rosa, 'crear_producto', {
        nombre: 'Almeja japonesa',
        unidad_de_uso: 'kg',
        precio_centimos: 1240,
        proveedor_id: proveedorId,
      }),
    ).productoId;
    const hecho = losDatos<{ albaranId: string }>(
      await api.ejecutar(rosa, 'recibir_albaran', {
        proveedor_id: proveedorId,
        numero: '7100',
        lectura_id: leido.lecturaId,
        lineas: [{ producto_id: almeja, cantidad: 2, importe_centimos: 2480 }],
      }),
    );
    const filas = await comoDuena<{ meses: boolean }>(
      `select borrar_el - creado_en > interval '80 days' as meses
         from estook.hoja_de_compra where albaran_id = $1`,
      [hecho.albaranId],
    );
    expect(filas).toEqual([{ meses: true }, { meses: true }]);

    const deRosa = losDatos<{ hojas: { pagina: number; enlace: string }[] }>(
      await api.consultar(rosa, 'un_albaran', { albaran_id: hecho.albaranId }),
    );
    expect(deRosa.hojas.map((h) => h.pagina)).toEqual([1, 2]);
    expect(deRosa.hojas[0]?.enlace).toMatch(/^data:image\/jpeg;base64,/);

    // El cocinero ve la compra, pero no la foto: lleva los precios escritos.
    const deMarcos = losDatos<{ hojas: unknown[] }>(
      await api.consultar(marcos, 'un_albaran', { albaran_id: hecho.albaranId }),
    );
    expect(deMarcos.hojas).toEqual([]);
  });

  it('nadie de otro negocio la ve, ni puede unirla a lo suyo', async () => {
    const leido = await leer({ numero: '7200' });
    const api = montarLaApi(base.bd, { almacen });
    const ajena = await api.ejecutar(elena, 'recibir_albaran', {
      proveedor_id: proveedorId,
      lectura_id: leido.lecturaId,
      lineas: [],
    });
    expect(elFallo(ajena)).toBeTruthy();
    const sigue = await comoDuena<{ albaran_id: string | null }>(
      'select albaran_id from estook.hoja_de_compra where lectura_id = $1',
      [leido.lecturaId],
    );
    expect(sigue.every((f) => f.albaran_id === null)).toBe(true);
  });

  it('una clave de otro local no se puede apuntar en este', async () => {
    const centro = await base.localPorCodigo('bar-centro');
    await expect(
      comoDuena(
        `insert into estook.hoja_de_compra (local_id, lectura_id, pagina, clave, borrar_el)
         values ($1, gen_random_uuid(), 1, 'compras/' || gen_random_uuid() || '/x/hoja-1.jpg', now())`,
        [centro],
      ),
    ).rejects.toThrow(/hoja_de_compra_clave_de_su_local/);
  });

  it('el reloj borra lo caducado, fichero y fila, y deja lo demás', async () => {
    const leido = await leer({ numero: '7300' });
    const claves = (
      await comoDuena<{ clave: string }>(
        'select clave from estook.hoja_de_compra where lectura_id = $1',
        [leido.lecturaId],
      )
    ).map((f) => f.clave);
    const quedan = (
      await comoDuena<{ n: string }>(
        `select count(*)::text as n from estook.hoja_de_compra where albaran_id is not null`,
      )
    )[0]?.n;

    // Dos días después: la no registrada se ha ido; la registrada, no.
    const dentroDeDos = new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString();
    await montarLaApi(base.bd, { almacen, ahora: () => new Date(dentroDeDos) }).despachador.latir(
      { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
      SECRETO,
    );
    expect(
      await comoDuena('select 1 from estook.hoja_de_compra where lectura_id = $1', [
        leido.lecturaId,
      ]),
    ).toHaveLength(0);
    expect(almacen.claves().some((c) => claves.includes(c))).toBe(false);
    expect(
      (
        await comoDuena<{ n: string }>(
          `select count(*)::text as n from estook.hoja_de_compra where albaran_id is not null`,
        )
      )[0]?.n,
    ).toBe(quedan);
  });
});
