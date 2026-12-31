import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { tokenDelAparato } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import {
  CLAVE_DE_GLOVO_DE_MENTIRA,
  glovoDeMentira,
  unPedidoDeGlovo,
} from '../../servidor/infraestructura/glovo-de-mentira.ts';
import { GlovoNoLoAcepta } from '../../servidor/infraestructura/glovo.ts';
import { alSegundoDeMentira } from '../../servidor/infraestructura/al-segundo.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

vi.setConfig({ testTimeout: 30_000 });

/**
 * **Glovo, los pedidos** (M29 · Glovo · 1; decisión 0184, migración 0162), contra la base y con un
 * Glovo de mentira que apunta lo que le dicen:
 *
 *   · sin `GLOVO_TOKEN`, Integraciones dice «Próximamente» y conectar lo explica
 *   · conectar da el código del local, siempre el mismo; con el primer pedido, Glovo sale activo
 *   · un aviso sin la clave no entra; con ella, el pedido llega a Nuevos una vez, y lo que mandó
 *     Glovo se borra al atenderlo; un código que no es de nadie no entra
 *   · aceptar abre una cuenta de reparto en cocina con la alergia en cada plato; **si Glovo no
 *     contesta, la cocina no espera**: el reloj se lo dice después
 *   · «Pedido listo», «+5» dentro de su ventana, lo que recoge su repartidor y lo que cancela Glovo
 *   · el reparto del local: «sale a repartir» y «entregado»; el cliente que lo recoge
 *   · cancelar con su motivo; cerrar y abrir la tienda; **otro local no ve nada** de esto
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let sinGlovo: ApiDePrueba;
/** Los toques al segundo que da la API: la caja se entera de lo nuevo sin esperar a preguntar. */
const alSegundo = alSegundoDeMentira();
const verifacti = verifactiDeMentira();
const motor = pdfDeMentira();
const SECRETO_DEL_RELOJ = 'el-secreto-del-reloj-de-glovo';
const { glovo, lo } = glovoDeMentira();

const ROSA = 'rosa@ejemplo.estook.com';

let barCentro: string;
let llaveDeLaCaja: string;
let rosaEnEstook: string;
let codigo: string;

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

const quien = () => ({ tokenDeSesion: null, correlacionId: crypto.randomUUID() });

/** Avisa como Glovo, con su clave, y lo atiende como la API después de contestar. */
async function avisar(
  tipo: 'pedido' | 'recogido' | 'cancelado',
  cuerpo: unknown,
  clave: string | null = CLAVE_DE_GLOVO_DE_MENTIRA,
) {
  const q = quien();
  const recibido = await api.despachador.avisoDeGlovo(q, tipo, JSON.stringify(cuerpo), clave);
  if (recibido.porAtender !== null) {
    await api.despachador.atenderElAvisoDeGlovo(q, recibido.porAtender);
  }
  return recibido;
}

/** Un pedido nuevo del Bar Centro, que llega a las 21:52 de hoy con su ventana de 21:40 a 22:10. */
function unPedido(id: string, cambios: Record<string, unknown> = {}) {
  return unPedidoDeGlovo(id, codigo, {
    estimated_pickup_time: '2026-12-12 21:52:00',
    preparation_time_adjustments: {
      min_preparation_time: '2026-12-12 21:40:00',
      max_preparation_time: '2026-12-12 22:00:00',
    },
    ...cambios,
  });
}

async function enLaCaja(): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(ROSA, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llaveDeLaCaja);
}

interface Tablero {
  glovo: {
    abierto: boolean;
    tienda: { aceptarSolos: boolean; cerradaHasta: string | null } | null;
    nuevos: { id: string; codigoDeRecogida: string | null; alergia: string | null }[];
    cancelados: { id: string }[];
  };
  enMarcha: {
    cuentaId: string;
    plataforma: string | null;
    codigo: string | null;
    glovo: { codigoDeRecogida: string | null; masTiempo: boolean; llegaEn: string | null } | null;
    platos: { nombre: string; nota: string | null }[];
    pagada: boolean;
  }[];
  listos: { cuentaId: string; plataforma: string | null }[];
  salieron: { cuentaId: string; plataforma: string | null }[];
}
interface Integraciones {
  glovo: {
    abierto: boolean;
    tienda: { codigo: string; aceptarSolos: boolean; activaEn: string | null } | null;
  };
  plataformas: { id: string; estado: string }[];
  loQueSeLleva: Record<
    'uber_eats' | 'glovo',
    { comisionPorcentaje: number | null; envaseCentimos: number | null }
  >;
}

const elTablero = async () =>
  losDatos<Tablero>(await api.consultar(await enLaCaja(), 'lo_de_llevar', {}));
const lasIntegraciones = async (a: ApiDePrueba = api) =>
  losDatos<Integraciones>(await a.consultar(await enLaCaja(), 'las_integraciones', {}));

async function aceptar(id: string): Promise<string> {
  return losDatos<{ cuentaId: string }>(
    await api.ejecutar(await enLaCaja(), 'aceptar_pedido_de_glovo', { pedido_id: id }),
  ).cuentaId;
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifacti, pdf: motor, glovo, alSegundo });
  sinGlovo = montarLaApi(base.bd, { facturacion: verifacti, pdf: motor });
  barCentro = await base.localPorCodigo('bar-centro');
  await comoDuena(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO_DEL_RELOJ],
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
      ticket: 'T-GL',
      factura: 'F-GL',
      rectificativa: 'R-GL',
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
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

describe('Glovo: conectar', () => {
  it('sin `GLOVO_TOKEN`, Integraciones dice «Próximamente» y conectar lo explica', async () => {
    const sin = await lasIntegraciones(sinGlovo);
    expect(sin.glovo.abierto).toBe(false);
    expect(sin.plataformas.find((p) => p.id === 'glovo')?.estado).toBe('proximamente');
    expect(elFallo(await sinGlovo.ejecutar(await enLaCaja(), 'conectar_glovo', {}))).toBe(
      'glovo_sin_abrir',
    );
  });

  it('conectar da el código del local, y es siempre el mismo', async () => {
    expect((await lasIntegraciones()).plataformas.find((p) => p.id === 'glovo')?.estado).toBe(
      'sin_conectar',
    );
    codigo = losDatos<{ codigo: string }>(
      await api.ejecutar(await enLaCaja(), 'conectar_glovo', {}),
    ).codigo;
    expect(codigo).toMatch(/^EST-[2-9A-HJ-NP-Z]{6}$/);
    expect(
      losDatos<{ codigo: string }>(await api.ejecutar(await enLaCaja(), 'conectar_glovo', {}))
        .codigo,
    ).toBe(codigo);
    const ahora = await lasIntegraciones();
    expect(ahora.plataformas.find((p) => p.id === 'glovo')?.estado).toBe('conectada');
    // Hasta el primer pedido, «Esperando a Glovo».
    expect(ahora.glovo.tienda).toMatchObject({ codigo, activaEn: null });
  });
});

describe('Glovo: los avisos', () => {
  it('sin la clave de Estook no entra nada', async () => {
    const recibido = await avisar('pedido', unPedido('9001'), 'otra-clave');
    expect(recibido.claveValida).toBe(false);
    expect(await comoDuena(`select 1 from estook.pedido_de_glovo where id = '9001'`)).toEqual([]);
  });

  it('con ella, el pedido llega a Nuevos una vez, Glovo sale activo y su cuerpo se borra', async () => {
    alSegundo.toques.length = 0;
    expect((await avisar('pedido', unPedido('9001'))).porAtender).not.toBeNull();
    // La caja se entera al momento (Richi, 18-dic): el aviso suena sin esperar a preguntar.
    expect(alSegundo.toques.map((t) => t.canalId)).toContain(`servicio:${barCentro}`);
    // Glovo lo repite si no le llega el 200: no se dobla.
    expect((await avisar('pedido', unPedido('9001'))).porAtender).toBeNull();
    const tablero = await elTablero();
    expect(tablero.glovo.nuevos).toEqual([
      expect.objectContaining({
        id: '9001',
        codigoDeRecogida: '433',
        alergia: 'Soy alérgica a los frutos secos',
      }),
    ]);
    expect((await lasIntegraciones()).glovo.tienda?.activaEn).not.toBeNull();
    expect(
      await comoDuena(`select cuerpo from plataforma.aviso_de_glovo where id = 'pedido:9001'`),
    ).toEqual([{ cuerpo: null }]);
  });

  it('un código que no es de ningún local no entra', async () => {
    const recibido = await avisar('pedido', unPedidoDeGlovo('9002', 'EST-NADIE1'));
    expect(recibido).toEqual({ claveValida: true, porAtender: null });
    expect(await comoDuena(`select 1 from estook.pedido_de_glovo where id = '9002'`)).toEqual([]);
  });
});

describe('Glovo: el servicio', () => {
  it('aceptar abre una cuenta de reparto en cocina, con la alergia en cada plato', async () => {
    const cuentaId = await aceptar('9001');
    expect(lo.aceptados).toEqual(['9001']);
    const tablero = await elTablero();
    const pedido = tablero.enMarcha.find((p) => p.cuentaId === cuentaId);
    expect(pedido).toMatchObject({ plataforma: 'glovo', codigo: 'BA7DWBUL', pagada: true });
    expect(pedido?.glovo).toMatchObject({ codigoDeRecogida: '433', masTiempo: true });
    // La línea de lo que vale el pedido no es un plato.
    expect(pedido?.platos.map((p) => p.nombre).sort()).toEqual([
      'Hamburguesa IKATZ',
      'Patatas bravas',
    ]);
    expect(pedido?.platos.find((p) => p.nombre === 'Hamburguesa IKATZ')?.nota).toBe(
      'Extra de queso · ALERGIA: Soy alérgica a los frutos secos',
    );
    // Dos aparatos a la vez: el segundo lo encuentra aceptado.
    expect(await aceptar('9001')).toBe(cuentaId);
    expect(lo.aceptados).toEqual(['9001']);
  });

  it('con muchos extras la alergia llega entera a la cocina, y lo que pide para todo el pedido, también (0216)', async () => {
    const extras = Array.from({ length: 10 }, (_, i) => ({
      id: `extra-${String(i)}`,
      quantity: 1,
      price: 0,
      name: `Extra de ingrediente número ${String(i + 1)}`,
    }));
    await avisar(
      'pedido',
      unPedido('9002', {
        special_requirements: 'Todo sin cebolla, por favor',
        products: [
          {
            id: 'hamburguesa',
            purchased_product_id: 'A1',
            quantity: 1,
            price: 1250,
            name: 'Hamburguesa IKATZ',
            attributes: extras,
          },
        ],
      }),
    );
    const cuentaId = await aceptar('9002');
    const cocina = losDatos<{
      enMarcha: {
        cuentaId: string;
        notaParaCocina: string | null;
        pases: { platos: { nota: string | null }[] }[];
      }[];
    }>(await api.consultar(await enLaCaja(), 'la_cocina'));
    const tarjeta = cocina.enMarcha.find((t) => t.cuentaId === cuentaId);
    expect(tarjeta?.notaParaCocina).toBe('Todo sin cebolla, por favor');
    const nota = tarjeta?.pases[0]?.platos[0]?.nota ?? '';
    expect(nota).toContain('Extra de ingrediente número 10');
    expect(nota).toContain('ALERGIA: Soy alérgica a los frutos secos');
  });

  it('si Glovo no contesta al aceptar, la cocina no espera: el reloj se lo dice después', async () => {
    await avisar('pedido', unPedido('9003'));
    lo.noContesta = true;
    const cuentaId = await aceptar('9003');
    lo.noContesta = false;
    expect((await elTablero()).enMarcha.some((p) => p.cuentaId === cuentaId)).toBe(true);
    expect(lo.aceptados).not.toContain('9003');
    expect(await api.despachador.repasarGlovo(quien(), 'me lo invento')).toBeNull();
    expect(await api.despachador.repasarGlovo(quien(), SECRETO_DEL_RELOJ)).toEqual({
      atendidos: 0,
      dichos: 1,
    });
    expect(lo.aceptados).toContain('9003');
  });

  it('«+5» mueve la hora dentro de su ventana, y no más allá', async () => {
    const [cuenta] = await comoDuena<{ cuenta_id: string }>(
      `select cuenta_id::text as cuenta_id from estook.pedido_de_glovo where id = '9001'`,
    );
    const cuentaId = cuenta?.cuenta_id ?? '';
    const mover = async () =>
      api.ejecutar(await enLaCaja(), 'mas_tiempo_para_glovo', { cuenta_id: cuentaId });
    // De 21:52 a 21:57, y a 22:00 ya no cabe otro.
    expect(losDatos<{ llegaEn: string }>(await mover()).llegaEn).toBe('2026-12-12T20:57:00.000Z');
    expect(lo.horas).toEqual([{ pedido: '9001', hora: '2026-12-12T20:57:00.000Z' }]);
    expect(elFallo(await mover())).toBe('ya_hecho');
  });

  it('«Pedido listo» se le dice a Glovo, y lo que recoge su repartidor sale', async () => {
    const [cuenta] = await comoDuena<{ cuenta_id: string }>(
      `select cuenta_id::text as cuenta_id from estook.pedido_de_glovo where id = '9001'`,
    );
    const cuentaId = cuenta?.cuenta_id ?? '';
    losDatos(await api.ejecutar(await enLaCaja(), 'listo_para_llevar', { cuenta_id: cuentaId }));
    expect(lo.listos).toEqual(['9001']);
    expect((await elTablero()).listos.some((p) => p.cuentaId === cuentaId)).toBe(true);
    await avisar('recogido', unPedido('9001'));
    const tablero = await elTablero();
    expect(tablero.listos.some((p) => p.cuentaId === cuentaId)).toBe(false);
    expect(tablero.salieron.find((p) => p.cuentaId === cuentaId)?.plataforma).toBe('glovo');
  });

  it('lo que cancela Glovo después de aceptarlo anula su cuenta', async () => {
    const [cuenta] = await comoDuena<{ cuenta_id: string }>(
      `select cuenta_id::text as cuenta_id from estook.pedido_de_glovo where id = '9003'`,
    );
    await avisar('cancelado', {
      order_id: 9003,
      store_id: codigo,
      cancel_reason: 'USER_ERROR',
      payment_strategy: 'PAY_PRODUCTS',
    });
    expect(
      await comoDuena(
        `select motivo_de_anular, anulada_en is not null as anulada from estook.cuenta where id = $1`,
        [cuenta?.cuenta_id],
      ),
    ).toEqual([{ motivo_de_anular: 'Lo ha cancelado Glovo.', anulada: true }]);
    expect(
      await comoDuena(
        `select motivo_de_cancelacion, paga_los_platos from estook.pedido_de_glovo where id = '9003'`,
      ),
    ).toEqual([{ motivo_de_cancelacion: 'USER_ERROR', paga_los_platos: true }]);
  });

  it('cada pedido guarda lo que se lleva Glovo ese día, y el cancelado queda apuntado (0193)', async () => {
    // Sin nada en Integraciones: la habitual (30 %) y sin envase. 30,80 € → 9,24 €.
    expect(
      await comoDuena(
        `select comision_porcentaje::text as comision, comision_centimos, envase_centimos,
                total_centimos from estook.pedido_de_glovo where id = '9001'`,
      ),
    ).toEqual([
      { comision: '30.00', comision_centimos: 924, envase_centimos: 0, total_centimos: 3080 },
    ]);
    // El cancelado: la cocina lo verá hasta su «OK»; como no bajó nada del almacén (hasta Glovo · 2
    // sus platos no son de la carta), no hay nada que decidir y queda guardado.
    expect(
      await comoDuena(
        `select c.plataforma, c.pregunta, c.guardada_en is not null as guardada, c.vista_en
           from estook.cancelacion_de_reparto c
           join estook.pedido_de_glovo g on g.cuenta_id = c.cuenta_id
          where g.id = '9003'`,
      ),
    ).toEqual([{ plataforma: 'glovo', pregunta: false, guardada: true, vista_en: null }]);
  });

  it('cancelar antes de aceptar se le dice a Glovo con su motivo', async () => {
    await avisar('pedido', unPedido('9004'));
    losDatos(
      await api.ejecutar(await enLaCaja(), 'cancelar_pedido_de_glovo', {
        pedido_id: '9004',
        motivo: 'cocina_a_tope',
      }),
    );
    expect(lo.cancelados).toEqual([{ pedido: '9004', motivo: 'cocina_a_tope' }]);
    expect((await elTablero()).glovo.nuevos.some((p) => p.id === '9004')).toBe(false);
  });

  it('si Glovo no deja cancelar, el pedido sigue en Nuevos', async () => {
    await avisar('pedido', unPedido('9005'));
    lo.noContesta = true;
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(), 'cancelar_pedido_de_glovo', {
          pedido_id: '9005',
          motivo: 'otro',
        }),
      ),
    ).toBe('glovo_no_contesta');
    lo.noContesta = false;
    expect((await elTablero()).glovo.nuevos.some((p) => p.id === '9005')).toBe(true);
  });

  it('el reparto del local: «sale a repartir» al estar listo y «entregado» al salir', async () => {
    await avisar(
      'pedido',
      unPedido('9006', {
        delivery_address: { label: 'Calle Mayor 1, Bilbao', latitude: 43.2, longitude: -2.9 },
        customer: { name: 'Waldo Pérez', phone_number: '+34666666666' },
      }),
    );
    const cuentaId = await aceptar('9006');
    losDatos(await api.ejecutar(await enLaCaja(), 'listo_para_llevar', { cuenta_id: cuentaId }));
    expect(lo.enReparto).toEqual(['9006']);
    expect(lo.listos).not.toContain('9006');
    losDatos(
      await api.ejecutar(await enLaCaja(), 'salio_el_pedido_de_glovo', { cuenta_id: cuentaId }),
    );
    expect(lo.entregados).toEqual(['9006']);
  });

  it('lo que recoge el cliente se le dice a Glovo al salir', async () => {
    await avisar('pedido', unPedido('9007', { is_picked_up_by_customer: true }));
    const cuentaId = await aceptar('9007');
    losDatos(
      await api.ejecutar(await enLaCaja(), 'salio_el_pedido_de_glovo', { cuenta_id: cuentaId }),
    );
    expect(lo.recogidosPorElCliente).toEqual(['9007']);
  });
});

describe('Glovo: la tienda y los demás', () => {
  it('cerrar un rato y volver a abrir', async () => {
    const cerrada = losDatos<{ cerradaHasta: string | null }>(
      await api.ejecutar(await enLaCaja(), 'cerrar_la_tienda_de_glovo', { pausa: '30' }),
    );
    expect(cerrada.cerradaHasta).not.toBeNull();
    expect(lo.cierres.at(-1)?.tienda).toBe(codigo);
    expect((await elTablero()).glovo.tienda?.cerradaHasta).toBe(cerrada.cerradaHasta);
    losDatos(await api.ejecutar(await enLaCaja(), 'abrir_la_tienda_de_glovo', {}));
    expect(lo.cierres.at(-1)).toEqual({ tienda: codigo, hasta: 'abierta' });
    expect((await elTablero()).glovo.tienda?.cerradaHasta).toBeNull();
  });

  it('hasta que la abra yo (0265): el reloj la renueva, y al abrirla ya no', async () => {
    losDatos(
      await api.ejecutar(await enLaCaja(), 'cerrar_la_tienda_de_glovo', { pausa: 'a_mano' }),
    );
    expect((await elTablero()).glovo.tienda).toMatchObject({ cerradaSinFin: true });
    const van = lo.cierres.length;
    await comoDuena(
      "update estook.tienda_de_glovo set cerrada_hasta = now() + interval '1 hour' where codigo = $1",
      [codigo],
    );
    await api.despachador.latir(quien(), SECRETO_DEL_RELOJ);
    expect(lo.cierres).toHaveLength(van + 1);
    expect(lo.cierres.at(-1)?.tienda).toBe(codigo);
    losDatos(await api.ejecutar(await enLaCaja(), 'abrir_la_tienda_de_glovo', {}));
    expect((await elTablero()).glovo.tienda).toMatchObject({
      cerradaHasta: null,
      cerradaSinFin: false,
    });
    await api.despachador.latir(quien(), SECRETO_DEL_RELOJ);
    expect(lo.cierres).toHaveLength(van + 2);
  });

  it('si Glovo no deja cerrar, el aviso habla de la tienda y dice lo que contestó Glovo (0189)', async () => {
    const espia = vi
      .spyOn(glovo, 'cerrar')
      .mockRejectedValueOnce(new GlovoNoLoAcepta(400, 'BAD_REQUEST', 'store already closed'));
    const resultado = await api.ejecutar(await enLaCaja(), 'cerrar_la_tienda_de_glovo', {
      pausa: '30',
    });
    espia.mockRestore();
    expect(elFallo(resultado)).toBe('glovo_no_acepta');
    const porque = JSON.stringify(resultado.estado === 'fallo' ? resultado.detalle : {});
    expect(porque).toContain('cerrar la tienda');
    expect(porque).toContain('400 · BAD_REQUEST');
    expect(porque).toContain('store already closed');
    expect(porque).not.toContain('pedido');
  });

  it('otro local no puede aceptar un pedido del Bar Centro, aunque sepa su número', async () => {
    await avisar('pedido', unPedido('9008'));
    const casaLola = await base.localPorCodigo('casa-lola');
    expect(
      await comoDuena(
        `select local_id::text as local_id from estook.pedido_de_glovo where id = '9008'`,
      ),
    ).toEqual([{ local_id: barCentro }]);
    // El pedido es del local de la sesión o no existe: se mueve a otro local y la caja ya no lo ve.
    await comoDuena(`update estook.pedido_de_glovo set local_id = $1 where id = '9008'`, [
      casaLola,
    ]);
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(), 'aceptar_pedido_de_glovo', { pedido_id: '9008' }),
      ),
    ).toBe('no_existe');
    expect((await elTablero()).glovo.nuevos.some((p) => p.id === '9008')).toBe(false);
  });

  it('la bebida va a la barra, y al recogerlo su repartidor no se queda en ella (0217)', async () => {
    const rosa = await api.entrar(ROSA);
    const { seccionId } = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosa, 'crear_seccion', { nombre: 'Bebidas GL' }),
    );
    losDatos(
      await api.ejecutar(rosa, 'crear_platos', {
        seccion_id: seccionId,
        platos: [{ nombre: 'Limonada GL', precio_centimos: 250 }],
      }),
    );
    const suyo = (nombre: string) => ({
      id: nombre,
      purchased_product_id: nombre,
      quantity: 1,
      price: 250,
      name: nombre,
      attributes: [],
    });
    await avisar(
      'pedido',
      unPedido('9020', { products: [suyo('Patatas bravas'), suyo('Limonada GL')] }),
    );
    const cuentaId = await aceptar('9020');
    const lineas = () =>
      comoDuena(
        `select nombre, destino, pase, salio_en is not null as dado from estook.linea_de_cuenta
          where cuenta_id = $1 and precio_centimos = 0 order by nombre`,
        [cuentaId],
      );
    expect(await lineas()).toEqual([
      { nombre: 'Limonada GL', destino: 'barra', pase: null, dado: false },
      { nombre: 'Patatas bravas', destino: 'cocina', pase: 1, dado: false },
    ]);
    losDatos(
      await api.ejecutar(await enLaCaja(), 'salio_el_pedido_de_glovo', { cuenta_id: cuentaId }),
    );
    expect((await lineas())[0]).toMatchObject({ nombre: 'Limonada GL', dado: true });
  });

  it('desconectar: un pedido nuevo ya no entra', async () => {
    losDatos(await api.ejecutar(await enLaCaja(), 'desconectar_glovo', {}));
    expect((await lasIntegraciones()).plataformas.find((p) => p.id === 'glovo')?.estado).toBe(
      'sin_conectar',
    );
    await avisar('pedido', unPedido('9009'));
    expect(await comoDuena(`select 1 from estook.pedido_de_glovo where id = '9009'`)).toEqual([]);
  });
});

describe('lo que se lleva, en Ajustes › Integraciones (0190, la parte 2)', () => {
  it('sin poner, la comisión habitual; desde la caja se cambia, con su envase', async () => {
    const antes = await lasIntegraciones();
    expect(antes.loQueSeLleva.glovo).toEqual({ comisionPorcentaje: 30, envaseCentimos: null });
    losDatos(
      await api.ejecutar(await enLaCaja(), 'configurar_canal', {
        canal: 'glovo',
        activo: true,
        comision_porcentaje: 25,
        envase_centimos: 30,
      }),
    );
    const despues = await lasIntegraciones();
    expect(despues.loQueSeLleva.glovo).toEqual({ comisionPorcentaje: 25, envaseCentimos: 30 });
    // El otro no se toca.
    expect(despues.loQueSeLleva.uber_eats).toEqual(antes.loQueSeLleva.uber_eats);
  });
});
