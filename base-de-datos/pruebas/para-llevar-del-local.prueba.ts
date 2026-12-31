import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { tokenDelAparato } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

// Se cobra con su ticket, y el reloj recorre todo: con la batería entera, 5 s no llegan.
vi.setConfig({ testTimeout: 30_000 });

/**
 * **Para llevar del local** (M29 · 1 · 1; decisiones 0180 y 0181, migración 0160), contra la base:
 *
 *   · abrir un pedido con su entrega (a domicilio, con su teléfono, su dirección y con cuánto paga) y
 *     verlo en el tablero, con la hora a la que sale: la de mandarlo más el tiempo de preparación
 *   · **el cliente, recordado por su teléfono** en su local: «Usar» propone su nombre y su dirección,
 *     y lo que recoge no borra la dirección de la última vez
 *   · lo que no vale: una entrega en la barra, a domicilio sin dirección, «con cuánto paga» sin
 *     efectivo, sin nombre
 *   · lo programado sale a su hora; «Listo» lo pasa a Acabados y lo saca de la cocina; cobrarlo lo
 *     cierra y sale en «Ya salieron»; un pedido de antes, sin entrega, está listo si la cocina tacha
 *   · Ajustes › Integraciones: el tiempo de preparación y el ámbar, y la cocina empieza con él
 *   · **otro local no ve nada**, y a los ocho meses el reloj borra el teléfono y la dirección
 *   · **primero se cobra, después va a la cocina** (0187): «Volver sin cobrar» la deshace sin que la
 *     cocina se entere, y «Entregado» la cierra sin marcar las bebidas una a una
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const verifacti = verifactiDeMentira();
const motor = pdfDeMentira();
const SECRETO = 'el-secreto-del-reloj-de-para-llevar';

const ROSA = 'rosa@ejemplo.estook.com';
const PABLO = 'pablo@ejemplo.estook.com'; // gerente de Casa Lola, otra empresa

let barCentro: string;
let llaveDeLaCaja: string;
let llaveDeLaCocina: string;
let rosaEnEstook: string;
const plato: Record<string, string> = {};

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

async function enLaCaja(): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(ROSA, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llaveDeLaCaja);
}

interface Pedido {
  cuentaId: string;
  nombre: string | null;
  como: string;
  telefono: string | null;
  direccion: string | null;
  piso: string | null;
  formaPrevista: string | null;
  pagaCon: number | null;
  mandadoEn: string | null;
  paraLas: string | null;
  saleALas: string;
  llegaALas: string;
  numero: number | null;
  deLaRapida: boolean;
  listo: boolean;
  platos: { nombre: string; cantidad: number }[];
  unidades: number;
  totalCentimos: number;
  pendienteCentimos: number;
}
interface Tablero {
  minutosDePreparacion: number;
  minutosDelAmbar: number;
  minutosDeReparto: number | null;
  enMarcha: Pedido[];
  listos: Pedido[];
  salieron: { cuentaId: string; nombre: string | null; como: string; totalCentimos: number }[];
  salieronHoy: number;
}

const elTablero = async () =>
  losDatos<Tablero>(await api.consultar(await enLaCaja(), 'lo_de_llevar', {}));
const elPedido = (t: Tablero, cuentaId: string) =>
  [...t.enMarcha, ...t.listos].find((p) => p.cuentaId === cuentaId);

/** Abre un pedido para llevar con su entrega y lo manda a cocina, como «Mandar a cocina». */
async function abrirYMandar(
  entrada: Record<string, unknown>,
  platos: readonly { nombre: string; cantidad?: number }[],
): Promise<string> {
  const cuenta = crypto.randomUUID();
  const caja = await enLaCaja();
  losDatos(
    await api.ejecutar(caja, 'abrir_mesa', { cuenta_id: cuenta, tipo: 'para_llevar', ...entrada }),
  );
  losDatos(
    await api.ejecutar(caja, 'mandar_a_cocina', {
      cuenta_id: cuenta,
      platos: platos.map((p) => ({
        id: crypto.randomUUID(),
        plato_id: plato[p.nombre],
        ...(p.cantidad === undefined ? {} : { cantidad: p.cantidad }),
      })),
    }),
  );
  return cuenta;
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifacti, pdf: motor });
  barCentro = await base.localPorCodigo('bar-centro');
  await comoDuena(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO],
  );
  await comoDuena(
    `insert into estook.suscripcion (organizacion_id, estado, de_la_casa)
     select organizacion_id, 'activa', true from estook.local where id = $1
     on conflict (organizacion_id) do update set de_la_casa = true`,
    [barCentro],
  );
  const admin = losDatos<{ token: string }>(
    await api.ejecutar(null, 'entrar_en_admin', {
      correo: ADMIN_DE_EJEMPLO,
      contrasena: CLAVE_DE_EJEMPLO,
    }),
  );
  losDatos(
    await api.ejecutar(admin.token, 'superar_doble_factor', {
      codigo: await codigoEn(SECRETO_DEL_ADMIN_DE_EJEMPLO, new Date(Date.now())),
    }),
  );
  losDatos(
    await api.ejecutar(admin.token, 'admin_poner_la_empresa_de_pruebas', { local_id: barCentro }),
  );
  rosaEnEstook = await api.entrar(ROSA);
  losDatos(
    await api.ejecutar(rosaEnEstook, 'poner_las_series', {
      ticket: 'T-PL',
      factura: 'F-PL',
      rectificativa: 'R-PL',
      otro_programa: false,
    }),
  );
  llaveDeLaCaja = losDatos<{ llave: string }>(
    await api.ejecutar(rosaEnEstook, 'vincular_el_primer_aparato', {
      local_id: barCentro,
      funcion: 'caja',
      nombre: 'Caja 1',
      cajon_nuevo: 'Caja 1',
    }),
  ).llave;
  const { codigo } = losDatos<{ codigo: string }>(
    await api.ejecutar(await enLaCaja(), 'sacar_codigo_para_vincular', {
      funcion: 'cocina',
      nombre: 'Pantalla de cocina',
    }),
  );
  llaveDeLaCocina = losDatos<{ llave: string }>(
    await api.ejecutar(null, 'vincular_con_codigo', { codigo }),
  ).llave;
  rosaEnEstook = await api.entrar(ROSA);
  for (const [seccion, nombre, precio] of [
    ['Pizzas', 'Margarita', 950],
    ['Pizzas', 'Barbacoa', 1250],
    ['Bebidas', 'Caña', 250],
  ] as const) {
    const { seccionId } = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosaEnEstook, 'crear_seccion', { nombre: `${seccion} · ${nombre}` }),
    );
    const hechos = losDatos<{ creados: { platoId: string }[] }>(
      await api.ejecutar(rosaEnEstook, 'crear_platos', {
        seccion_id: seccionId,
        platos: [{ nombre, precio_centimos: precio }],
      }),
    );
    plato[nombre] = hechos.creados[0]?.platoId ?? '';
  }
  losDatos(
    await api.ejecutar(await enLaCaja(), 'abrir_caja', {
      turno_id: crypto.randomUUID(),
      contado: { '5000': 3 },
    }),
  );
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

let laura: string;

describe('para llevar del local', () => {
  it('a domicilio, con su teléfono y con cuánto paga: sale en el tablero con su hora', async () => {
    laura = await abrirYMandar(
      {
        nombre: 'Laura García',
        entrega: {
          como: 'domicilio',
          telefono: '+34 600 111 222',
          direccion: 'Calle Mayor 12',
          piso: '2.º B',
          nota: 'Timbre roto, llamar',
          forma_prevista: 'efectivo',
          paga_con: 5000,
        },
      },
      [{ nombre: 'Margarita', cantidad: 2 }, { nombre: 'Barbacoa' }],
    );
    const t = await elTablero();
    expect(t.minutosDePreparacion).toBe(15);
    expect(t.minutosDelAmbar).toBe(5);
    const p = elPedido(t, laura);
    expect(p).toMatchObject({
      nombre: 'Laura García',
      como: 'domicilio',
      direccion: 'Calle Mayor 12',
      piso: '2.º B',
      formaPrevista: 'efectivo',
      pagaCon: 5000,
      listo: false,
      unidades: 3,
      totalCentimos: 3150,
      pendienteCentimos: 3150,
      paraLas: null,
    });
    expect(t.enMarcha.map((x) => x.cuentaId)).toContain(laura);
    // Sale a la hora de mandarlo más el tiempo de preparación.
    expect(Date.parse(p?.saleALas ?? '') - Date.parse(p?.mandadoEn ?? '')).toBe(15 * 60_000);
  });

  it('el cliente queda recordado por su teléfono, solo en su local', async () => {
    const cliente = losDatos<{
      nombre: string;
      direccion: string | null;
      piso: string | null;
      nota: string | null;
      veces: number;
    } | null>(
      await api.consultar(await enLaCaja(), 'el_cliente_de_llevar', { telefono: '600 11 12 22' }),
    );
    expect(cliente).toMatchObject({
      nombre: 'Laura García',
      direccion: 'Calle Mayor 12',
      piso: '2.º B',
      nota: 'Timbre roto, llamar',
      veces: 1,
    });
    // Un teléfono que no ha pedido nunca: nadie.
    expect(
      losDatos(
        await api.consultar(await enLaCaja(), 'el_cliente_de_llevar', { telefono: '699 999 999' }),
      ),
    ).toBeNull();

    // Lo recoge otro día: cuenta como otra vez, y su dirección de la última vez se queda.
    await abrirYMandar(
      { nombre: 'Laura García', entrega: { como: 'recoge', telefono: '600111222' } },
      [{ nombre: 'Margarita' }],
    );
    const otraVez = losDatos<{ veces: number; direccion: string | null }>(
      await api.consultar(await enLaCaja(), 'el_cliente_de_llevar', { telefono: '600111222' }),
    );
    expect(otraVez).toMatchObject({ veces: 2, direccion: 'Calle Mayor 12' });

    // Otra empresa no ve ni la entrega ni el cliente, ni aunque mire la tabla.
    const pablo = await base.personaPorCorreo(PABLO);
    const loQueVe = await base.comoPersona(
      pablo,
      async () =>
        (
          await base.bd.query<{ entregas: number; clientes: number }>(
            `select (select count(*) from estook.entrega_de_la_cuenta)::int as entregas,
                  (select count(*) from estook.cliente_del_local where cifras = '600111222')::int as clientes`,
          )
        ).rows[0],
    );
    expect(loQueVe).toEqual({ entregas: 0, clientes: 0 });
  });

  it('lo que no vale', async () => {
    const caja = await enLaCaja();
    const abrir = (entrada: Record<string, unknown>) =>
      api.ejecutar(caja, 'abrir_mesa', { cuenta_id: crypto.randomUUID(), ...entrada });
    // En la barra no hay entrega.
    expect(
      elFallo(await abrir({ tipo: 'barra', nombre: 'Jon', entrega: { como: 'recoge' } })),
    ).toBe('faltan_datos');
    // A domicilio, con su dirección y su teléfono.
    expect(
      elFallo(
        await abrir({
          tipo: 'para_llevar',
          nombre: 'Jon',
          entrega: { como: 'domicilio', telefono: '600222333' },
        }),
      ),
    ).toBe('faltan_datos');
    // «Con cuánto paga» es para el efectivo.
    expect(
      elFallo(
        await abrir({
          tipo: 'para_llevar',
          nombre: 'Jon',
          entrega: { como: 'recoge', forma_prevista: 'tarjeta', paga_con: 2000 },
        }),
      ),
    ).toBe('faltan_datos');
    // Sin nombre no se sabe de quién es.
    expect(elFallo(await abrir({ tipo: 'para_llevar', entrega: { como: 'recoge' } }))).toBe(
      'faltan_datos',
    );
  });

  it('lo programado sale a su hora, y la cocina lo empieza con el tiempo de preparación', async () => {
    const paraLas = new Date(Date.now() + 90 * 60_000);
    paraLas.setUTCSeconds(0, 0);
    const nerea = await abrirYMandar(
      {
        nombre: 'Nerea',
        para_las: paraLas.toISOString(),
        entrega: { como: 'recoge', forma_prevista: 'tarjeta' },
      },
      [{ nombre: 'Barbacoa' }],
    );
    const p = elPedido(await elTablero(), nerea);
    expect(p?.paraLas).toBe(paraLas.toISOString().replace('.000', ''));
    expect(Date.parse(p?.saleALas ?? '')).toBe(paraLas.getTime());
    const pantalla = losDatos<{ ajustes: { minutosDePreparacion: number } }>(
      await api.ejecutar(null, 'la_pantalla_de_cocina', { llave: llaveDeLaCocina }),
    );
    expect(pantalla.ajustes.minutosDePreparacion).toBe(15);
  });

  it('«Listo» lo pasa a Acabados y lo saca de la cocina; cobrado, sale en «Ya salieron»', async () => {
    losDatos(await api.ejecutar(await enLaCaja(), 'listo_para_llevar', { cuenta_id: laura }));
    const t = await elTablero();
    expect(t.listos.map((p) => p.cuentaId)).toContain(laura);
    expect(t.enMarcha.map((p) => p.cuentaId)).not.toContain(laura);
    const enCocina = await comoDuena<{ sin_salir: number }>(
      `select count(*) filter (where salio_en is null)::int as sin_salir
         from estook.linea_de_cuenta where cuenta_id = $1 and quitada_en is null`,
      [laura],
    );
    expect(enCocina[0]?.sin_salir).toBe(0);
    // Dos veces no cambia la hora de listo.
    losDatos(await api.ejecutar(await enLaCaja(), 'listo_para_llevar', { cuenta_id: laura }));

    // Paga con 50 € al repartidor: el cobro de siempre, y se cierra.
    const cobrado = losDatos<{ liberada: boolean }>(
      await api.ejecutar(await enLaCaja(), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: laura,
        que: 'toda',
        importe: 3150,
        pagos: [{ forma: 'efectivo', importe: 3150 }],
        entregado: 5000,
      }),
    );
    expect(cobrado.liberada).toBe(true);
    const despues = await elTablero();
    expect(elPedido(despues, laura)).toBeUndefined();
    expect(despues.salieron[0]).toMatchObject({
      cuentaId: laura,
      nombre: 'Laura García',
      como: 'domicilio',
      totalCentimos: 3150,
    });
    expect(despues.salieronHoy).toBe(1);
    // Ya cerrado, no se da por listo otra vez.
    expect(
      elFallo(await api.ejecutar(await enLaCaja(), 'listo_para_llevar', { cuenta_id: laura })),
    ).toBe('ya_hecho');
  });

  it('un pedido de antes, sin entrega, está listo cuando la cocina tacha lo suyo', async () => {
    const jon = await abrirYMandar({ nombre: 'Jon' }, [{ nombre: 'Margarita' }]);
    const antes = elPedido(await elTablero(), jon);
    expect(antes).toMatchObject({ como: 'recoge', listo: false, telefono: null });
    const lineas = await comoDuena<{ id: string }>(
      `select id::text as id from estook.linea_de_cuenta where cuenta_id = $1`,
      [jon],
    );
    for (const { id } of lineas) {
      losDatos(
        await api.ejecutar(null, 'tachar_en_la_pantalla', { llave: llaveDeLaCocina, linea_id: id }),
      );
    }
    expect(elPedido(await elTablero(), jon)?.listo).toBe(true);
  });
});

/**
 * **Para llevar, claro y en orden** (Richi, 30-dic: «confunden un poco los pedidos rápidos para entregar y
 * los para enviar»; decisión 0253, migración 0211): cada pedido con su número del día y de dónde viene, la
 * hora a la que llega a su casa, y «Cambiar los datos» de uno ya mandado.
 */
describe('para llevar, claro y en orden (0253)', () => {
  const numeroDe = async (cuenta: string) => elPedido(await elTablero(), cuenta)?.numero ?? null;
  const cambiar = async (cuenta: string, entrada: Record<string, unknown>) =>
    api.ejecutar(await enLaCaja(), 'cambiar_la_entrega', { cuenta_id: cuenta, ...entrada });

  it('cada pedido, con el número siguiente del día; lo de Rápida se distingue de lo que se recoge', async () => {
    const recoge = await abrirYMandar({ nombre: 'Aitor', entrega: { como: 'recoge' } }, [
      { nombre: 'Margarita' },
    ]);
    const rapida = await abrirYMandar({}, [{ nombre: 'Margarita' }]);
    const primero = await numeroDe(recoge);
    expect(primero).toBeGreaterThan(0);
    expect(await numeroDe(rapida)).toBe((primero ?? 0) + 1);
    const t = await elTablero();
    expect(elPedido(t, recoge)).toMatchObject({ deLaRapida: false, como: 'recoge' });
    expect(elPedido(t, rapida)).toMatchObject({ deLaRapida: true, como: 'recoge' });

    // La venta rápida del local, en el mismo contador (0260): ninguno se repite en el día.
    losDatos(
      await api.ejecutar(await enLaCaja(), 'abrir_mesa', {
        cuenta_id: crypto.randomUUID(),
        tipo: 'barra',
      }),
    );
    const otro = await abrirYMandar({ nombre: 'Miren', entrega: { como: 'recoge' } }, [
      { nombre: 'Margarita' },
    ]);
    expect(await numeroDe(otro)).toBe((primero ?? 0) + 3);

    // El mismo en la pantalla de cocina.
    const { enMarcha } = losDatos<{ enMarcha: { cuentaId: string; titulo: string }[] }>(
      await api.ejecutar(null, 'la_pantalla_de_cocina', { llave: llaveDeLaCocina }),
    );
    expect(enMarcha.find((x) => x.cuentaId === otro)?.titulo).toBe(
      `Para llevar ${String((primero ?? 0) + 3)} · Miren`,
    );
  });

  it('al día siguiente se empieza por el 1', async () => {
    await comoDuena(
      `update estook.cuenta set dia_de_llevar = dia_de_llevar - 1 where numero_de_llevar is not null`,
    );
    const primero = await abrirYMandar({ nombre: 'Unai', entrega: { como: 'recoge' } }, [
      { nombre: 'Margarita' },
    ]);
    expect(await numeroDe(primero)).toBe(1);
  });

  it('a domicilio llega después de salir: lo que se tarda, de Ajustes › Reparto', async () => {
    const entrega = { como: 'domicilio', telefono: '600333444', direccion: 'Calle Nueva 3' };
    const ana = await abrirYMandar({ nombre: 'Ana', entrega }, [{ nombre: 'Margarita' }]);
    const tarda = async () => {
      const p = elPedido(await elTablero(), ana);
      return (Date.parse(p?.llegaALas ?? '') - Date.parse(p?.saleALas ?? '')) / 60_000;
    };
    expect((await elTablero()).minutosDeReparto).toBe(10);
    expect(await tarda()).toBe(10);
    losDatos(
      await api.ejecutar(await enLaCaja(), 'guardar_el_reparto', { minutos_de_reparto: 25 }),
    );
    expect(losDatos(await api.consultar(await enLaCaja(), 'el_reparto', {}))).toEqual({
      minutosDeReparto: 25,
      apuntarElReparto: false,
      // Sin poner en la carta online (0257).
      envio: { envioCentimos: null, pedidoMinimoCentimos: null },
      // Hasta dónde se reparte lo que se pide online (0265), sin poner.
      online: { codigosPostales: [], envioGratisDesde: null },
    });
    expect(await tarda()).toBe(25);
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(), 'guardar_el_reparto', { minutos_de_reparto: 91 }),
      ),
    ).toBe('faltan_datos');
    losDatos(
      await api.ejecutar(await enLaCaja(), 'guardar_el_reparto', { minutos_de_reparto: 10 }),
    );
  });

  it('programado a domicilio, llega a la hora que se le dijo al cliente', async () => {
    const llega = new Date(Date.now() + 120 * 60_000);
    llega.setUTCSeconds(0, 0);
    const sale = new Date(llega.getTime() - 10 * 60_000);
    const iker = await abrirYMandar(
      {
        nombre: 'Iker',
        para_las: sale.toISOString(),
        entrega: {
          como: 'domicilio',
          telefono: '600333555',
          direccion: 'Calle Nueva 5',
          llega_a_las: llega.toISOString(),
        },
      },
      [{ nombre: 'Barbacoa' }],
    );
    const p = elPedido(await elTablero(), iker);
    expect(Date.parse(p?.saleALas ?? '')).toBe(sale.getTime());
    expect(Date.parse(p?.llegaALas ?? '')).toBe(llega.getTime());
    // Al final lo recoge: ya no llega a ninguna casa.
    losDatos(await cambiar(iker, { nombre: 'Iker', entrega: { como: 'recoge' } }));
    const despues = elPedido(await elTablero(), iker);
    expect(despues).toMatchObject({ como: 'recoge', direccion: null });
    expect(despues?.llegaALas).toBe(despues?.saleALas);
  });

  it('«Cambiar los datos» de uno ya mandado: la calle, cómo paga y de Rápida a su casa', async () => {
    const cuenta = await abrirYMandar({}, [{ nombre: 'Margarita' }]);
    const numero = await numeroDe(cuenta);
    const entrega = {
      como: 'domicilio',
      telefono: '600777888',
      direccion: 'Avenida del Mar 8',
      piso: '1.º A',
      forma_prevista: 'efectivo',
      paga_con: 2000,
    };
    losDatos(await cambiar(cuenta, { nombre: 'Leire', entrega }));
    expect(elPedido(await elTablero(), cuenta)).toMatchObject({
      nombre: 'Leire',
      numero,
      deLaRapida: false,
      como: 'domicilio',
      telefono: '600777888',
      direccion: 'Avenida del Mar 8',
      piso: '1.º A',
      pagaCon: 2000,
      totalCentimos: 950,
    });
    // Lo listo sigue listo, y lo que no vale al apuntarlo tampoco vale al cambiarlo.
    losDatos(await api.ejecutar(await enLaCaja(), 'listo_para_llevar', { cuenta_id: cuenta }));
    losDatos(
      await cambiar(cuenta, { nombre: 'Leire', entrega: { ...entrega, direccion: 'Avenida 9' } }),
    );
    expect(elPedido(await elTablero(), cuenta)).toMatchObject({
      listo: true,
      direccion: 'Avenida 9',
    });
    expect(
      elFallo(await cambiar(cuenta, { nombre: 'Leire', entrega: { como: 'domicilio' } })),
    ).toBe('faltan_datos');

    // En la auditoría, sin su teléfono ni su calle.
    const apuntado = JSON.stringify(
      await comoDuena(`select * from estook.auditoria where entidad_id = $1`, [cuenta]),
    );
    expect(apuntado).toContain('cambiar_la_entrega');
    expect(apuntado).not.toContain('600777888');
    expect(apuntado).not.toContain('Avenida');

    // Una mesa no se recoge.
    const barra = crypto.randomUUID();
    losDatos(
      await api.ejecutar(await enLaCaja(), 'abrir_mesa', { cuenta_id: barra, tipo: 'barra' }),
    );
    expect(elFallo(await cambiar(barra, { nombre: 'Jon', entrega: { como: 'recoge' } }))).toBe(
      'faltan_datos',
    );
  });
});

/**
 * **La venta rápida con comida, a la vista hasta entregarla** (Richi, 13-dic, decisión 0186): cobrada
 * al pedir, la cuenta se cerraba al momento y el pedido iba a «Entregados» con la cocina aún
 * haciéndolo, o (en el local) no salía en ningún sitio. Ahora sigue abierta, pagada, mientras la
 * cocina lo tiene: lo de llevar, en «En curso» del tablero; lo del local, en «Ahora» de la sala.
 */
describe('la venta rápida con comida, a la vista hasta entregarla (0186)', () => {
  const cobrarlaEntera = async (cuenta: string, importe: number) =>
    losDatos<{ liberada: boolean; queda: number }>(
      await api.ejecutar(await enLaCaja(), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'toda',
        importe,
        pagos: [{ forma: 'tarjeta', importe }],
      }),
    );
  const tacharloTodo = async (cuenta: string) => {
    const lineas = await comoDuena<{ id: string }>(
      `select id::text as id from estook.linea_de_cuenta where cuenta_id = $1`,
      [cuenta],
    );
    for (const { id } of lineas) {
      losDatos(
        await api.ejecutar(null, 'tachar_en_la_pantalla', { llave: llaveDeLaCocina, linea_id: id }),
      );
    }
  };
  const abierta = async (cuenta: string) =>
    (
      await comoDuena<{ abierta: boolean }>(
        `select liberada_en is null as abierta from estook.cuenta where id = $1`,
        [cuenta],
      )
    )[0]?.abierta;
  const losSinMesa = async () =>
    losDatos<{ sinMesa: { cuentaId: string; pagada?: boolean; comoVa?: string }[] }>(
      await api.consultar(await enLaCaja(), 'el_plano', {}),
    ).sinMesa;

  it('para llevar, cobrada al pedir: en «En curso», pagada, y no en «Entregados» hasta entregarla', async () => {
    const cuenta = await abrirYMandar({}, [{ nombre: 'Margarita' }]);
    const cobrado = await cobrarlaEntera(cuenta, 950);
    expect(cobrado).toMatchObject({ liberada: false, queda: 0 });
    const t = await elTablero();
    expect(t.enMarcha.find((p) => p.cuentaId === cuenta)).toMatchObject({
      pagada: true,
      pendienteCentimos: 0,
    });
    expect(t.salieron.map((p) => p.cuentaId)).not.toContain(cuenta);

    // La cocina lo acaba: «Por recoger», con «Pedido entregado», y entregado, a «Entregados».
    await tacharloTodo(cuenta);
    expect((await elTablero()).listos.map((p) => p.cuentaId)).toContain(cuenta);
    losDatos(await api.ejecutar(await enLaCaja(), 'liberar_mesa', { cuenta_id: cuenta }));
    expect((await elTablero()).salieron.map((p) => p.cuentaId)).toContain(cuenta);
  });

  it('en el local, cobrada al pedir: sigue abierta y pagada en la sala hasta que se entrega', async () => {
    const cuenta = crypto.randomUUID();
    const caja = await enLaCaja();
    losDatos(await api.ejecutar(caja, 'abrir_mesa', { cuenta_id: cuenta, tipo: 'barra' }));
    losDatos(
      await api.ejecutar(caja, 'mandar_a_cocina', {
        cuenta_id: cuenta,
        platos: [{ id: crypto.randomUUID(), plato_id: plato['Barbacoa'] }],
      }),
    );
    expect(await cobrarlaEntera(cuenta, 1250)).toMatchObject({ liberada: false, queda: 0 });
    expect((await losSinMesa()).find((c) => c.cuentaId === cuenta)).toMatchObject({
      pagada: true,
      comoVa: 'cocina',
    });
    // Ni en el tablero de llevar: es del local.
    const t = await elTablero();
    expect([...t.enMarcha, ...t.listos].map((p) => p.cuentaId)).not.toContain(cuenta);

    await tacharloTodo(cuenta);
    expect((await losSinMesa()).find((c) => c.cuentaId === cuenta)?.comoVa).toBe('listo');
    losDatos(
      await api.ejecutar(await enLaCaja(), 'liberar_mesa', { cuenta_id: cuenta, ya_servido: true }),
    );
    expect(await abierta(cuenta)).toBe(false);
  });

  it('ya acabada por la cocina, cobrarla la cierra como siempre', async () => {
    const cuenta = await abrirYMandar({}, [{ nombre: 'Margarita' }]);
    await tacharloTodo(cuenta);
    expect(await cobrarlaEntera(cuenta, 950)).toMatchObject({ liberada: true });
  });

  it('con la cocina solo en papel, lo del local se cierra al cobrar: nadie lo tacha', async () => {
    const ajustes = async (cocina_sale_en: string) =>
      api.ejecutar(await enLaCaja(), 'guardar_la_cocina_y_la_barra', {
        aviso_min: 10,
        tarde_min: 20,
        suena: true,
        camareros_marcan: false,
        cocina_sale_en,
      });
    losDatos(await ajustes('papel'));
    try {
      const cuenta = crypto.randomUUID();
      const caja = await enLaCaja();
      losDatos(await api.ejecutar(caja, 'abrir_mesa', { cuenta_id: cuenta, tipo: 'barra' }));
      losDatos(
        await api.ejecutar(caja, 'mandar_a_cocina', {
          cuenta_id: cuenta,
          platos: [{ id: crypto.randomUUID(), plato_id: plato['Margarita'] }],
        }),
      );
      expect(await cobrarlaEntera(cuenta, 950)).toMatchObject({ liberada: true });
    } finally {
      losDatos(await ajustes('pantalla'));
    }
  });
});

/**
 * **Primero se cobra, después va a la cocina** (Richi, 14-dic, decisión 0187): la venta rápida se
 * mandaba antes de cobrarla, y si el cliente no pagaba la cocina ya lo estaba haciendo. Ahora lo
 * pedido va a la cocina en el mismo cobro que la deja pagada; «Volver sin cobrar» la deshace sin que
 * la cocina se entere; y «Entregado» la cierra sin marcar las bebidas una a una.
 */
describe('primero se cobra, después va a la cocina (0187)', () => {
  const pedirla = async (
    tipo: 'barra' | 'para_llevar',
    platos: readonly { nombre: string; barra?: boolean }[],
  ) => {
    const cuenta = crypto.randomUUID();
    const caja = await enLaCaja();
    losDatos(await api.ejecutar(caja, 'abrir_mesa', { cuenta_id: cuenta, tipo }));
    losDatos(
      await api.ejecutar(caja, 'pedir', {
        cuenta_id: cuenta,
        platos: platos.map((p) => ({
          id: crypto.randomUUID(),
          plato_id: plato[p.nombre],
          ...(p.barra === true ? { destino: 'barra' } : {}),
        })),
      }),
    );
    return cuenta;
  };
  const cobrarla = async (cuenta: string, importe: number) =>
    api.ejecutar(await enLaCaja(), 'cobrar', {
      cobro_id: crypto.randomUUID(),
      cuenta_id: cuenta,
      que: 'toda',
      importe,
      pagos: [{ forma: 'tarjeta', importe }],
    });
  const lasLineas = async (cuenta: string) =>
    comoDuena<{ destino: string; mandada: boolean; salio: boolean; servida: boolean }>(
      `select destino, mandada_en is not null as mandada, salio_en is not null as salio,
              servida_en_sala as servida
         from estook.linea_de_cuenta where cuenta_id = $1 order by destino`,
      [cuenta],
    );
  const comoEsta = async (cuenta: string) =>
    (
      await comoDuena<{ abierta: boolean; anulada: boolean; motivo: string | null }>(
        `select liberada_en is null and anulada_en is null as abierta,
                anulada_en is not null as anulada, motivo_de_anular as motivo
           from estook.cuenta where id = $1`,
        [cuenta],
      )
    )[0];
  const tacharLaCocina = async (cuenta: string) => {
    const lineas = await comoDuena<{ id: string }>(
      `select id::text as id from estook.linea_de_cuenta where cuenta_id = $1 and destino = 'cocina'`,
      [cuenta],
    );
    for (const { id } of lineas) {
      losDatos(
        await api.ejecutar(null, 'tachar_en_la_pantalla', { llave: llaveDeLaCocina, linea_id: id }),
      );
    }
  };
  const entregar = async (cuenta: string, confirmado?: boolean) =>
    api.ejecutar(await enLaCaja(), 'entregar_el_pedido', {
      cuenta_id: cuenta,
      ...(confirmado === undefined ? {} : { aunque_la_cocina_no_haya_acabado: confirmado }),
    });

  it('pedida y sin cobrar, la cocina no la ve; cobrada, va a la cocina en el mismo cobro', async () => {
    const cuenta = await pedirla('barra', [
      { nombre: 'Margarita' },
      { nombre: 'Caña', barra: true },
    ]);
    expect((await lasLineas(cuenta)).some((l) => l.mandada)).toBe(false);

    expect(losDatos(await cobrarla(cuenta, 1200))).toMatchObject({ liberada: false, pagada: true });
    expect((await lasLineas(cuenta)).every((l) => l.mandada)).toBe(true);
    // Cobrarla otra vez no se puede: ni dos cobros ni dos tickets.
    expect(elFallo(await cobrarla(cuenta, 1200))).toBe('ya_hecho');
    const cobros = await comoDuena<{ n: number; tickets: number }>(
      `select count(*)::int as n, count(distinct documento_id)::int as tickets
         from estook.cobro where cuenta_id = $1`,
      [cuenta],
    );
    expect(cobros[0]).toEqual({ n: 1, tickets: 1 });
  });

  it('solo bebidas: cobrada, va a la barra y se cierra al momento', async () => {
    const cuenta = await pedirla('barra', [{ nombre: 'Caña', barra: true }]);
    expect(losDatos(await cobrarla(cuenta, 250))).toMatchObject({ liberada: true });
    expect((await lasLineas(cuenta))[0]?.mandada).toBe(true);
  });

  it('«Entregado» con la cocina a medias pide confirmarlo; confirmado, sale todo', async () => {
    const cuenta = await pedirla('barra', [
      { nombre: 'Margarita' },
      { nombre: 'Caña', barra: true },
    ]);
    losDatos(await cobrarla(cuenta, 1200));
    const sinConfirmar = await entregar(cuenta);
    expect(elFallo(sinConfirmar)).toBe('faltan_datos');
    expect(JSON.stringify(sinConfirmar)).toContain('La cocina no ha marcado como listo: Margarita');
    expect((await comoEsta(cuenta))?.abierta).toBe(true);

    losDatos(await entregar(cuenta, true));
    expect(await comoEsta(cuenta)).toMatchObject({ abierta: false, anulada: false });
    expect((await lasLineas(cuenta)).every((l) => l.salio && l.servida)).toBe(true);
  });

  it('para llevar: la cocina lo acaba y «Pedido entregado» no pregunta por las bebidas', async () => {
    const cuenta = await pedirla('para_llevar', [
      { nombre: 'Margarita' },
      { nombre: 'Caña', barra: true },
      { nombre: 'Caña', barra: true },
    ]);
    losDatos(await cobrarla(cuenta, 1450));
    expect((await elTablero()).enMarcha.find((p) => p.cuentaId === cuenta)).toMatchObject({
      pagada: true,
    });
    await tacharLaCocina(cuenta);
    expect((await elTablero()).listos.map((p) => p.cuentaId)).toContain(cuenta);
    // Antes era `liberar_mesa`: «2 bebidas sin servir. ¿Seguro que quieres liberarla?», sin poder
    // servirlas de ninguna forma.
    losDatos(await entregar(cuenta));
    expect((await elTablero()).salieron.map((p) => p.cuentaId)).toContain(cuenta);
  });

  it('sin pagar no se entrega, ni confirmándolo', async () => {
    const cuenta = await pedirla('para_llevar', [{ nombre: 'Margarita' }]);
    const sinPagar = await entregar(cuenta, true);
    expect(elFallo(sinPagar)).toBe('faltan_datos');
    expect(JSON.stringify(sinPagar)).toContain('por cobrar');
    losDatos(await api.ejecutar(await enLaCaja(), 'volver_sin_cobrar', { cuenta_id: cuenta }));
  });

  it('«Volver sin cobrar» la deshace sin que la cocina se entere, y no cuenta como anulada', async () => {
    const cuenta = await pedirla('barra', [
      { nombre: 'Margarita' },
      { nombre: 'Caña', barra: true },
    ]);
    const hecho = losDatos<{ yaEstaba: boolean }>(
      await api.ejecutar(await enLaCaja(), 'volver_sin_cobrar', { cuenta_id: cuenta }),
    );
    expect(hecho.yaEstaba).toBe(false);
    expect(await comoEsta(cuenta)).toMatchObject({
      abierta: false,
      anulada: true,
      motivo: 'Venta rápida sin cobrar: volvió al ticket',
    });
    expect(await lasLineas(cuenta)).toEqual([]);
    // Otra vez (la respuesta se perdió): lo mismo, sin fallo.
    expect(
      losDatos<{ yaEstaba: boolean }>(
        await api.ejecutar(await enLaCaja(), 'volver_sin_cobrar', { cuenta_id: cuenta }),
      ).yaEstaba,
    ).toBe(true);
    // Ni en el plano.
    const plano = losDatos<{ sinMesa: { cuentaId: string }[] }>(
      await api.consultar(await enLaCaja(), 'el_plano', {}),
    );
    expect(plano.sinMesa.map((c) => c.cuentaId)).not.toContain(cuenta);
  });

  it('con algo cobrado ya es una venta: no se deshace', async () => {
    const cuenta = await pedirla('barra', [{ nombre: 'Margarita' }, { nombre: 'Barbacoa' }]);
    losDatos(
      await api.ejecutar(await enLaCaja(), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'importe',
        importe: 500,
        pagos: [{ forma: 'tarjeta', importe: 500 }],
      }),
    );
    // A medias, todavía no va a la cocina.
    expect((await lasLineas(cuenta)).some((l) => l.mandada)).toBe(false);
    expect(
      elFallo(await api.ejecutar(await enLaCaja(), 'volver_sin_cobrar', { cuenta_id: cuenta })),
    ).toBe('ya_hecho');
    // El resto la deja pagada: ahora sí, a la cocina.
    losDatos(await cobrarla(cuenta, 1700));
    expect((await lasLineas(cuenta)).every((l) => l.mandada)).toBe(true);
  });

  it('cobrada sin internet: sube sin mandar y espera; lo mandado detrás la cierra', async () => {
    const cuenta = await pedirla('barra', [{ nombre: 'Caña', barra: true }]);
    const cobroId = crypto.randomUUID();
    const subido = losDatos<{ liberada: boolean }>(
      await api.ejecutar(
        await enLaCaja(),
        'cobrar',
        {
          cobro_id: cobroId,
          cuenta_id: cuenta,
          que: 'toda',
          importe: 250,
          pagos: [{ forma: 'tarjeta', importe: 250 }],
          justificante: 'J-0187C0B4A1',
        },
        cobroId,
        { hechoHaceMs: 120_000 },
      ),
    );
    // La comanda ya salió en la caja de centro sin internet: el cobro no la manda otra vez.
    expect(subido.liberada).toBe(false);
    expect((await lasLineas(cuenta))[0]?.mandada).toBe(false);
    losDatos(
      await api.ejecutar(
        await enLaCaja(),
        'mandar_a_cocina',
        { cuenta_id: cuenta },
        crypto.randomUUID(),
        { hechoHaceMs: 110_000 },
      ),
    );
    expect(await comoEsta(cuenta)).toMatchObject({ abierta: false, anulada: false });
  });

  it('una venta de otro local no se entrega ni se deshace desde aquí', async () => {
    const puerto = await base.localPorCodigo('bar-puerto');
    const rosa = await base.personaPorCorreo(ROSA);
    const ajena = crypto.randomUUID();
    await comoDuena(
      `insert into estook.cuenta (id, local_id, tipo, camarero_id, por_pases, abierta_en, abierta_por)
       values ($1, $2, 'barra', $3, false, now(), $3)`,
      [ajena, puerto, rosa],
    );
    expect(elFallo(await entregar(ajena, true))).toBe('no_existe');
    expect(
      elFallo(await api.ejecutar(await enLaCaja(), 'volver_sin_cobrar', { cuenta_id: ajena })),
    ).toBe('no_existe');
    expect((await comoEsta(ajena))?.abierta).toBe(true);
  });
});

describe('Ajustes › Integraciones', () => {
  it('el tiempo de preparación y el ámbar, y la cocina empieza con el tiempo nuevo', async () => {
    const antes = losDatos<{ minutosDePreparacion: number; plataformas: { id: string }[] }>(
      await api.consultar(await enLaCaja(), 'las_integraciones', {}),
    );
    expect(antes.minutosDePreparacion).toBe(15);
    expect(antes.plataformas.map((p) => p.id)).toEqual(['uber_eats', 'glovo', 'just_eat']);
    const guardado = losDatos<{ minutosDePreparacion: number; minutosDelAmbar: number }>(
      await api.ejecutar(await enLaCaja(), 'guardar_las_integraciones', {
        minutos_de_preparacion: 25,
        minutos_del_ambar: 8,
      }),
    );
    expect(guardado).toMatchObject({ minutosDePreparacion: 25, minutosDelAmbar: 8 });
    expect((await elTablero()).minutosDePreparacion).toBe(25);
    const pantalla = losDatos<{ ajustes: { minutosDePreparacion: number } }>(
      await api.ejecutar(null, 'la_pantalla_de_cocina', { llave: llaveDeLaCocina }),
    );
    expect(pantalla.ajustes.minutosDePreparacion).toBe(25);
    // El ámbar avisa antes de que se acabe el tiempo.
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(), 'guardar_las_integraciones', {
          minutos_de_preparacion: 10,
          minutos_del_ambar: 10,
        }),
      ),
    ).toBe('faltan_datos');
  });
});

describe('lo que borra el reloj', () => {
  it('a los ocho meses, la entrega sin teléfono ni dirección; el cliente que pide se queda', async () => {
    await comoDuena(
      `update estook.entrega_de_la_cuenta set creada_en = now() - interval '9 months'
        where cuenta_id = $1`,
      [laura],
    );
    await comoDuena(
      `update estook.cliente_del_local set creado_en = now() - interval '9 months'
        where cifras = '600111222'`,
    );
    await api.despachador.latir(
      { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
      SECRETO,
    );
    const [vieja] = await comoDuena<{
      telefono: string | null;
      direccion: string | null;
      como: string;
      borrada: boolean;
    }>(
      `select telefono, direccion, como, datos_borrados_en is not null as borrada
         from estook.entrega_de_la_cuenta where cuenta_id = $1`,
      [laura],
    );
    expect(vieja).toEqual({ telefono: null, direccion: null, como: 'domicilio', borrada: true });
    // Pidió otra vez hace nada (lo que recogió): sigue siendo cliente.
    const [cliente] = await comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.cliente_del_local where cifras = '600111222'`,
    );
    expect(cliente?.n).toBe(1);
  });
});

describe('borrar al cliente (RGPD, art. 17)', () => {
  it('sus pedidos para llevar se quedan, sin su teléfono, su calle ni su nota', async () => {
    const cuenta = await abrirYMandar(
      {
        nombre: 'Iker',
        entrega: {
          como: 'domicilio',
          telefono: '611 22 33 44',
          direccion: 'Calle Nueva 3',
          piso: '1.º A',
          nota: 'Portal verde',
          forma_prevista: 'tarjeta',
        },
      },
      [{ nombre: 'Margarita' }],
    );
    const [suyo] = await comoDuena<{ id: string }>(
      `select id::text as id from estook.cliente_del_local where cifras = '611223344'`,
    );
    expect(suyo).toBeDefined();
    // Se borra en la app, en Servicio › Reservas › Clientes, como cualquier cliente del local.
    losDatos(
      await api.ejecutar(await api.entrar(ROSA), 'borrar_al_cliente', {
        cliente_id: suyo?.id ?? '',
      }),
    );
    const [entrega] = await comoDuena<{
      telefono: string | null;
      direccion: string | null;
      piso: string | null;
      nota: string | null;
      cliente: string | null;
      borrada: boolean;
    }>(
      `select telefono, direccion, piso, nota, cliente_id::text as cliente,
              datos_borrados_en is not null as borrada
         from estook.entrega_de_la_cuenta where cuenta_id = $1`,
      [cuenta],
    );
    expect(entrega).toEqual({
      telefono: null,
      direccion: null,
      piso: null,
      nota: null,
      cliente: null,
      borrada: true,
    });
    const [quedan] = await comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.cliente_del_local where cifras = '611223344'`,
    );
    expect(quedan?.n).toBe(0);
  });
});
