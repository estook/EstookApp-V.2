import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Resultado } from '../../servidor/aplicacion/despachador.ts';
import {
  soloPorInternet,
  tapayaPorInternet,
} from '../../servidor/infraestructura/tapaya-de-mentira.ts';
import { elFallo, losDatos } from './despachador.ts';
import { levantarUnBar, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **Las puertas de la ley** (0275, migración 0218), contra la base de verdad:
 *
 *   · lo que pregunta la caja antes de abrir es **lo mismo** que pide el ticket al numerarse
 *   · sin facturación no se abre la caja ni se cobra por internet, y la base lo niega también
 *   · sin quien vende, la tienda está cerrada; sin sus alérgenos, un plato no se vende en ella
 *   · lo ya pagado no se queda sin ticket ni sin devolver
 *   · y con la API delante de la migración, todo va como iba
 */
const DIRECCION = 'bar-centro-de-prueba';
const CORREO = 'hola@bar-de-prueba.example';
const tapaya = tapayaPorInternet();
const pruebanEn: string[] = [];
let bar: UnBar;
let empresa: string;

const publico = (nombre: string, entrada: unknown) => bar.api.ejecutar(null, nombre, entrada);
const queFalla = (r: Resultado) =>
  r.estado === 'fallo' ? (r.detalle as { que?: string } | undefined)?.que : r.estado;

/** Lo que dice la puerta, preguntada como la pregunta el servidor. */
async function laPuerta(): Promise<string | null> {
  const [fila] = await bar.comoDuena<{ falta: string | null }>(
    `select facturacion.lo_que_falta_para_vender($1::uuid, $2::timestamptz) as falta
       from (select set_config('estook.sistema', 'si', false)) s`,
    [bar.local, bar.ahora().toISOString()],
  );
  await bar.comoDuena(`select set_config('estook.sistema', '', false)`);
  return fila?.falta ?? null;
}
const enElLocal = (que: string, valores: unknown[] = []) =>
  bar.comoDuena(`update estook.local set ${que} where id = $1`, [bar.local, ...valores]);
const enLaEmpresa = (que: string) =>
  bar.comoDuena(`update estook.empresa set ${que} where id = $1`, [empresa]);
const sinEmpresa = () => enElLocal('empresa_id = null');
const conEmpresa = () => enElLocal('empresa_id = $2', [empresa]);

/** Las series solo se insertan: para quitar una hay que saltarse ese candado, y solo aquí. */
async function laSerieDelTicket(tipo: 'ticket' | 'factura') {
  await bar.comoDuena('set session_replication_role = replica');
  await bar.comoDuena(
    "update facturacion.serie set tipo = $2 where local_id = $1 and prefijo = 'T-DI'",
    [bar.local, tipo],
  );
  await bar.comoDuena('set session_replication_role = default');
}

let cuantos = 0;
async function pedir(plato: string, mas: Record<string, unknown> = {}) {
  cuantos += 1;
  const pedido = {
    id: crypto.randomUUID(),
    clave: `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, '').slice(0, 40),
  };
  const resultado = await bar.api.ejecutarDesde(
    `10.2.0.${String(cuantos)}`,
    null,
    'pedir_en_la_tienda',
    {
      direccion: DIRECCION,
      ...pedido,
      como: 'recoge',
      platos: [{ plato_id: bar.plato[plato], cantidad: 1 }],
      total_centimos: 1100,
      nombre: 'Marta',
      telefono: `6003${String(10_000 + cuantos)}`,
      ...mas,
    },
  );
  return { pedido, resultado };
}
const laTienda = async () =>
  losDatos<{
    pagaOnline: boolean;
    vende: { correo: string | null };
    ahora: { abierta: boolean; porque: string | null };
    secciones: { platos: { nombre: string }[] }[];
  }>(await bar.api.consultar(null, 'la_tienda_online', { direccion: DIRECCION }));
const loQueSeVende = async () =>
  (await laTienda()).secciones.flatMap((s) => s.platos.map((p) => p.nombre)).sort();
interface MiTienda {
  readonly cobroPorInternet: string;
  readonly faltaDeQuienVende: readonly string[];
  readonly secciones: readonly {
    readonly platos: readonly { nombre: string; como: string; faltanAlergenos: boolean }[];
  }[];
}
const miTienda = () => bar.leer<MiTienda>('mi_tienda_online');
const elPlatoOnline = async (nombre: string) =>
  (await miTienda()).secciones.flatMap((s) => s.platos).find((p) => p.nombre === nombre);

async function cambiarElPlato(nombre: string, mas: Record<string, unknown>) {
  const [fila] = await bar.comoDuena<{ version: number }>(
    'select version from estook.plato where id = $1',
    [bar.plato[nombre]],
  );
  await bar.hacer('cambiar_plato', {
    plato_id: bar.plato[nombre],
    version: fila?.version,
    ...mas,
  });
}
const susAlergenos = async (nombre: string) =>
  (
    await bar.comoDuena<{ alergenos: string[]; sin_alergenos: boolean }>(
      'select alergenos, sin_alergenos from estook.plato where id = $1',
      [bar.plato[nombre]],
    )
  )[0];

beforeAll(async () => {
  bar = await levantarUnBar({ cobroConTarjeta: soloPorInternet(tapaya.porInternet, pruebanEn) });
  const [fila] = await bar.comoDuena<{ empresa: string; cuenta: string }>(
    `update estook.local l set direccion_de_la_carta = $1, google_tramos = null
       from estook.organizacion o where o.id = l.organizacion_id and l.id = $2
     returning l.empresa_id::text as empresa, o.codigo as cuenta`,
    [DIRECCION, bar.local],
  );
  empresa = fila?.empresa ?? '';
  pruebanEn.push(fila?.cuenta ?? '');
  await publico('latir_el_aparato', { llave: bar.llaveDeLaCaja });
  await bar.hacer('empezar_la_tienda_online', { con: 'todo' });
  await bar.comoDuena(
    `insert into estook.cobro_con_tarjeta
       (local_id, organizacion_id, estado, tapaya_comercio, entorno, empezado_por, internet, activado_en)
     select l.id, l.organizacion_id, 'activado', 'comercio-de-prueba', 'pruebas',
            (select id from estook.persona where correo = 'rosa@ejemplo.estook.com'), 'activado', now()
       from estook.local l where l.id = $1`,
    [bar.local],
  );
}, 180_000);

afterAll(async () => {
  await bar.base.cerrar();
});

beforeEach(async () => {
  await publico('latir_el_aparato', { llave: bar.llaveDeLaCaja });
});

describe('la puerta pide lo mismo que el ticket', () => {
  const casos: readonly {
    readonly falta: string;
    readonly quitar: () => Promise<unknown>;
    readonly poner: () => Promise<unknown>;
  }[] = [
    { falta: 'falta_la_empresa', quitar: sinEmpresa, poner: conEmpresa },
    {
      falta: 'empresa_sin_terminar',
      quitar: () => enLaEmpresa('en_verifacti_en = null'),
      poner: () => enLaEmpresa('en_verifacti_en = now()'),
    },
    {
      falta: 'sin_envio_sin_caja',
      quitar: () =>
        enLaEmpresa("modalidad = 'sin_envio', modalidad_desde = now() - interval '1 day'"),
      poner: () => enLaEmpresa("modalidad = 'verifactu'"),
    },
    {
      falta: 'falta_la_serie',
      quitar: () => laSerieDelTicket('factura'),
      poner: () => laSerieDelTicket('ticket'),
    },
  ];

  it('con todo puesto, ninguna de las dos dice nada', async () => {
    expect(await laPuerta()).toBeNull();
    const cuenta = await bar.pedir('barra', [{ plato: 'Hamburguesa' }]);
    await bar.cobrar(cuenta, { importe: 1100 });
  });

  it.each(casos)('$falta: lo dice la puerta, y el ticket no sale', async (caso) => {
    const cuenta = await bar.pedir('barra', [{ plato: 'Hamburguesa' }]);
    await caso.quitar();
    try {
      expect(await laPuerta()).toBe(caso.falta);
      await expect(bar.cobrar(cuenta, { importe: 1100 })).rejects.toThrow();
    } finally {
      await caso.poner();
    }
    expect(await laPuerta()).toBeNull();
    await bar.cobrar(cuenta, { importe: 1100 });
  });

  it('solo contesta al sistema', async () => {
    await expect(
      bar.comoDuena('select facturacion.lo_que_falta_para_vender($1::uuid, now())', [bar.local]),
    ).rejects.toThrow('sin_permiso');
  });
});

describe('la caja', () => {
  const faltaEnLaCaja = async () =>
    (await bar.leerEnLaCaja<{ faltaParaVender: string | null }>('la_caja')).faltaParaVender;
  const abrir = async () =>
    bar.api.ejecutar(await bar.enLaCaja(), 'abrir_caja', {
      turno_id: crypto.randomUUID(),
      contado: { '5000': 2 },
    });

  it('abierta, no para a nadie: ni lo dice ni la cierra', async () => {
    await sinEmpresa();
    expect(await faltaEnLaCaja()).toBeNull();
    await conEmpresa();
  });

  it('cerrada y sin la facturación, dice qué falta y no abre; con ella, abre', async () => {
    await bar.hacerEnLaCaja('cerrar_caja', {
      turno_id: bar.turno,
      contado: { '5000': 2 },
      datafono: null,
      para_manana: 10_000,
    });
    await sinEmpresa();
    expect(await faltaEnLaCaja()).toBe('falta_la_empresa');
    expect(elFallo(await abrir())).toBe('falta_la_facturacion');
    await conEmpresa();
    expect(await faltaEnLaCaja()).toBeNull();
    losDatos(await abrir());
  });
});

describe('quién vende en la tienda', () => {
  it('con todo puesto se abre, y el cliente ve su correo, no el de la cuenta', async () => {
    expect(await laTienda()).toMatchObject({ ahora: { abierta: true }, vende: { correo: CORREO } });
    expect((await miTienda()).faltaDeQuienVende).toEqual([]);
  });

  it.each([
    ['empresa', 'empresa_id = null'],
    ['telefono', 'telefono = null, google_telefono = null'],
    ['correo', 'correo_para_clientes = null'],
  ])('sin %s está cerrada, dice qué falta, y no entra ningún pedido', async (falta, quitar) => {
    const [antes] = await bar.comoDuena<Record<string, unknown>>(
      `select empresa_id, telefono, google_telefono, correo_para_clientes
         from estook.local where id = $1`,
      [bar.local],
    );
    await enElLocal(quitar);
    try {
      expect((await laTienda()).ahora).toMatchObject({
        abierta: false,
        porque: 'sin_quien_vende',
      });
      expect((await miTienda()).faltaDeQuienVende).toEqual([falta]);
      expect(queFalla((await pedir('Hamburguesa')).resultado)).toBe('cerrada');
      const ajustes = await bar.leer<{ pedidosOnline: { falta: readonly string[] } }>(
        'como_van_los_ajustes',
      );
      expect(ajustes.pedidosOnline.falta).toEqual([falta]);
    } finally {
      await enElLocal(
        'empresa_id = $2, telefono = $3, google_telefono = $4, correo_para_clientes = $5',
        Object.values(antes ?? {}),
      );
    }
    expect((await laTienda()).ahora.abierta).toBe(true);
  });

  it('la base lo niega aunque la API no lo mire', async () => {
    const copiar = `insert into estook.pedido_online
      select (jsonb_populate_record(null::estook.pedido_online,
        to_jsonb(p) || jsonb_build_object('id', gen_random_uuid()))).* from estook.pedido_online p limit 1`;
    losDatos((await pedir('Hamburguesa')).resultado);
    await enElLocal('correo_para_clientes = null');
    await expect(bar.comoDuena(copiar)).rejects.toThrow('falta_quien_vende');
    await enElLocal('correo_para_clientes = $2', [CORREO]);
  });

  it('se pone en los datos del local; una app de antes, que no lo manda, no lo borra', async () => {
    const [local] = await bar.comoDuena<Record<string, string | null>>(
      `select nombre, direccion, codigo_postal, poblacion, provincia, telefono
         from estook.local where id = $1`,
      [bar.local],
    );
    const suCorreo = async () =>
      (await bar.leer<{ ficha: { correoParaClientes: string | null } }>('el_alta')).ficha
        .correoParaClientes;
    await bar.hacer('guardar_donde_esta', {
      ...local,
      correo_para_clientes: 'pedidos@bar.example',
    });
    expect(await suCorreo()).toBe('pedidos@bar.example');
    await bar.hacer('guardar_donde_esta', { ...local });
    expect(await suCorreo()).toBe('pedidos@bar.example');
    expect(
      elFallo(
        await bar.api.ejecutar(await bar.enEstook(), 'guardar_donde_esta', {
          ...local,
          correo_para_clientes: 'esto no es un correo',
        }),
      ),
    ).toBe('faltan_datos');
    await bar.hacer('guardar_donde_esta', { ...local, correo_para_clientes: CORREO });
  });
});

describe('los alérgenos de cada plato', () => {
  it('sin nada dicho no se vende online, ni se puede pedir; con «No lleva ninguno», sí', async () => {
    expect(await loQueSeVende()).toContain('Hamburguesa');
    await cambiarElPlato('Hamburguesa', { sin_alergenos: false });
    expect(await loQueSeVende()).not.toContain('Hamburguesa');
    expect(await elPlatoOnline('Hamburguesa')).toMatchObject({
      como: 'sin_alergenos',
      faltanAlergenos: true,
    });
    expect((await pedir('Hamburguesa')).resultado.estado).toBe('fallo');
    await cambiarElPlato('Hamburguesa', { sin_alergenos: true });
    expect(await loQueSeVende()).toContain('Hamburguesa');
    expect(await elPlatoOnline('Hamburguesa')).toMatchObject({
      como: 'a_la_venta',
      faltanAlergenos: false,
    });
  });

  it('poner uno quita el «No lleva ninguno», y quitarlo no lo vuelve a poner', async () => {
    await cambiarElPlato('Hamburguesa', { alergenos: ['gluten'] });
    expect(await susAlergenos('Hamburguesa')).toEqual({
      alergenos: ['gluten'],
      sin_alergenos: false,
    });
    expect(await loQueSeVende()).toContain('Hamburguesa');
    await cambiarElPlato('Hamburguesa', { alergenos: [] });
    expect(await susAlergenos('Hamburguesa')).toEqual({ alergenos: [], sin_alergenos: false });
    expect(await loQueSeVende()).not.toContain('Hamburguesa');
    await cambiarElPlato('Hamburguesa', { sin_alergenos: true });
  });

  it('con alguno puesto, decir que no lleva ninguno no cuenta; y la base no deja las dos cosas', async () => {
    await cambiarElPlato('Hamburguesa', { alergenos: ['gluten'], sin_alergenos: true });
    expect(await susAlergenos('Hamburguesa')).toEqual({
      alergenos: ['gluten'],
      sin_alergenos: false,
    });
    await expect(
      bar.comoDuena('update estook.plato set sin_alergenos = true where id = $1', [
        bar.plato['Hamburguesa'],
      ]),
    ).rejects.toThrow('plato_sin_alergenos_y_sin_ninguno');
    await cambiarElPlato('Hamburguesa', { alergenos: [], sin_alergenos: true });
  });

  it('en el local se vende igual: la carta y la caja no lo miran', async () => {
    await cambiarElPlato('Hamburguesa', { sin_alergenos: false });
    const cuenta = await bar.pedir('mesa', [{ plato: 'Hamburguesa' }]);
    await bar.cobrar(cuenta, { importe: 1100 });
    await cambiarElPlato('Hamburguesa', { sin_alergenos: true });
  });
});

describe('pagar por internet', () => {
  const pagado = async () => {
    const { pedido, resultado } = await pedir('Hamburguesa', { paga_ahora: true });
    losDatos(resultado);
    tapaya.paga(pedido.id);
    losDatos(await publico('mi_pedido_online', pedido));
    return pedido;
  };
  const ajustar = async (entrada: Record<string, unknown>) =>
    bar.api.ejecutar(await bar.enEstook(), 'guardar_la_tienda_online', entrada);

  it('sin la facturación no se ofrece, no se puede encender y sí apagar; con ella, vuelve sola', async () => {
    await bar.hacer('guardar_la_tienda_online', { paga_online: true });
    expect((await laTienda()).pagaOnline).toBe(true);
    await enLaEmpresa('en_verifacti_en = null');
    expect((await laTienda()).pagaOnline).toBe(false);
    expect((await miTienda()).cobroPorInternet).toBe('sin_facturacion');
    expect((await pedir('Hamburguesa', { paga_ahora: true })).resultado.estado).toBe('fallo');
    expect(elFallo(await ajustar({ paga_online: true }))).toBe('falta_la_facturacion');
    losDatos(await ajustar({ paga_online: false }));
    await enLaEmpresa('en_verifacti_en = now()');
    losDatos(await ajustar({ paga_online: true }));
    expect((await laTienda()).pagaOnline).toBe(true);
    expect((await miTienda()).cobroPorInternet).toBe('activado');
  });

  it('pagado, y la facturación se quita mientras espera: no se acepta, se rechaza y se suelta', async () => {
    const pedido = await pagado();
    await enLaEmpresa('en_verifacti_en = null');
    const aceptado = await bar.api.ejecutar(await bar.enLaCaja(), 'aceptar_pedido_online', {
      id: pedido.id,
    });
    expect(elFallo(aceptado)).toBe('falta_la_facturacion');
    expect(JSON.stringify(aceptado)).toContain('Recházalo');
    await bar.hacerEnLaCaja('rechazar_pedido_online', { id: pedido.id, motivo: 'cocina_a_tope' });
    const [pago] = await bar.comoDuena<{ estado: string }>(
      'select estado from estook.pago_online where pedido_id = $1',
      [pedido.id],
    );
    expect(pago?.estado).toBe('soltado');
    await enLaEmpresa('en_verifacti_en = now()');
  });

  it('con un pago sin su ticket no se quita la empresa; aceptado y con su ticket, sí deja de parar', async () => {
    const pedido = await pagado();
    const quitar = await bar.api.ejecutar(await bar.enEstook(), 'quitar_la_empresa', {});
    expect(JSON.stringify(quitar)).toContain('todavía no tiene su ticket');
    await bar.hacerEnLaCaja('aceptar_pedido_online', { id: pedido.id });
    const despues = await bar.api.ejecutar(await bar.enEstook(), 'quitar_la_empresa', {});
    expect(JSON.stringify(despues)).not.toContain('todavía no tiene su ticket');
    await conEmpresa();
  });

  it('la base no deja entrar un pago que no pueda tener ticket', async () => {
    await sinEmpresa();
    // Los pagos los escribe Estook, y a nadie más le contesta la puerta.
    await bar.comoDuena(`select set_config('estook.sistema', 'si', false)`);
    await expect(
      bar.comoDuena(`insert into estook.pago_online
        select (jsonb_populate_record(null::estook.pago_online,
          to_jsonb(g) || jsonb_build_object('pedido_id', gen_random_uuid()))).*
          from estook.pago_online g limit 1`),
    ).rejects.toThrow('falta_la_facturacion');
    await bar.comoDuena(`select set_config('estook.sistema', '', false)`);
    await conEmpresa();
  });
});

describe('con la API desplegada antes de migrar (lección 225)', () => {
  it('sin la 0218, la caja, la tienda y el plato van como iban', async () => {
    await bar.base.bd.exec(
      await readFile(
        new URL('../migraciones/0218_las_puertas_de_la_ley.revertir.sql', import.meta.url),
        'utf8',
      ),
    );
    expect(await laTienda()).toMatchObject({
      ahora: { abierta: true },
      vende: { correo: null },
      pagaOnline: true,
    });
    expect(await loQueSeVende()).toContain('Hamburguesa');
    expect(await elPlatoOnline('Hamburguesa')).toMatchObject({ como: 'a_la_venta' });
    losDatos((await pedir('Hamburguesa')).resultado);
    await cambiarElPlato('Hamburguesa', { sin_alergenos: true, alergenos: ['gluten'] });
    expect(
      (await bar.leerEnLaCaja<{ faltaParaVender: string | null }>('la_caja')).faltaParaVender,
    ).toBeNull();
    const [local] = await bar.comoDuena<Record<string, string | null>>(
      `select nombre, direccion, codigo_postal, poblacion, provincia, telefono
         from estook.local where id = $1`,
      [bar.local],
    );
    await bar.hacer('guardar_donde_esta', { ...local, correo_para_clientes: CORREO });
  });
});
