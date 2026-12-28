import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  CLAVE_DE_GLOVO_DE_MENTIRA,
  glovoDeMentira,
  unPedidoDeGlovo,
} from '../../servidor/infraestructura/glovo-de-mentira.ts';
import {
  SECRETO_DE_UBER_DE_MENTIRA,
  uberDeMentira,
} from '../../servidor/infraestructura/uber-de-mentira.ts';
import { firmarComoUber } from '../../servidor/infraestructura/uber.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { comoTexto, generar, lasOperaciones, recogerLoDeLaVictima } from './el-barrido.ts';
import { levantarUnBar, MARCOS, ROSA, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 90_000 });

/**
 * **Cerrar un local con el comedor lleno, y después** (0234, migración 0199):
 *
 *   · no se corta un servicio: se cierra con la última mesa, la última caja y la última salida
 *   · acabado ese día de servicio no se abre nada nuevo, pero lo abierto se cobra
 *   · lo cobrado antes sin internet sube después, también con el local ya cerrado
 *   · la caja dice que está cerrado y **no se desvincula**: si se vuelve a abrir, sigue igual
 *   · quien lleva la empresa ve lo suyo entero, y no puede cambiar nada
 *   · quien solo trabaja ahí ya no entra; el QR y las reservas dejan de estar
 *   · un pedido de Uber Eats o de Glovo que llega tarde se rechaza, y la tienda se suelta
 */
let bar: UnBar;
let api: ApiDePrueba;
let otro: string;
let org: string;
let direccion: string;
const { uber, lo: loDeUber } = uberDeMentira({
  vuelta: 'https://api.ejemplo.estook.com/uber',
  tiendas: [],
});
const { glovo, lo: loDeGlovo } = glovoDeMentira();
const verifacti = verifactiDeMentira();
let adelanto = 0;
const SECRETO = 'el-reloj-de-las-pruebas';
const LA_EMPRESA = {
  clase: 'empresa',
  nombre: '',
  identificador: 'B84935048',
  domicilio: 'Pol. Ugaldeguren 4, Zamudio',
} as const;
/** La de su caja: con el local cerrado ya no se entra en ella. */
let laLlave = '';
const quien = () => ({ tokenDeSesion: null, correlacionId: crypto.randomUUID() });
const latir = () => api.despachador.latir(quien(), SECRETO);

const rosa = async (local?: string) => {
  const token = await api.entrar(ROSA);
  losDatos(await api.ejecutar(token, 'cambiar_de_contexto', { local_id: local ?? otro }));
  return token;
};
const como = async () => {
  const { restaurantes } = losDatos<{
    restaurantes: { id: string; como: string; queda: string | null }[];
  }>(await api.consultar(await rosa(), 'mi_suscripcion'));
  return restaurantes.find((r) => r.id === bar.local);
};
const cobrarSinInternet = (token: string, cuenta: string, hace: number | null) => {
  const cobroId = crypto.randomUUID();
  return api.ejecutar(
    token,
    'cobrar',
    {
      cobro_id: cobroId,
      cuenta_id: cuenta,
      que: 'toda',
      importe: 1100,
      pagos: [{ forma: 'tarjeta', importe: 1100 }],
      justificante: `J-${cobroId.replaceAll('-', '').slice(0, 10).toUpperCase()}`,
    },
    cobroId,
    { hechoHaceMs: hace },
  );
};
/** Marcos, el cocinero, en la caja. */
const ficha = async (que: 'entrada' | 'salida') =>
  losDatos(
    await api.ejecutar(null, 'fichar_en_la_caja', {
      llave: (await bar.enLaCaja()).split('.').at(-1) ?? '',
      pin: bar.base.pinDe(MARCOS, 'bar-centro'),
      que,
    }),
  );
const unaMesa = () => bar.pedir('mesa', [{ plato: 'Hamburguesa' }]);

beforeAll(async () => {
  bar = await levantarUnBar();
  await bar.comoDuena(
    `update estook.organizacion set es_ejemplo = false
      where id = (select organizacion_id from estook.local where id = $1)`,
    [bar.local],
  );
  api = montarLaApi(bar.base.bd, {
    facturacion: verifacti,
    almacen: almacenEnMemoria(),
    pdf: pdfDeMentira(),
    uber,
    glovo,
    ahora: () => new Date(bar.ahora().getTime() + adelanto),
  });
  await bar.comoDuena(
    `update estook.membresia set rol = 'direccion', alcance = 'organizacion', local_id = null, area_id = null
      where persona_id = (select id from estook.persona where correo = $1)`,
    [ROSA],
  );
  const token = await bar.enEstook();
  losDatos(await api.ejecutar(token, 'crear_local', { nombre: 'El que sigue' }));
  const [fila] = await bar.comoDuena<{ org: string; direccion: string; otro: string }>(
    `select l.organizacion_id::text as org, l.direccion_de_la_carta as direccion,
            (select o.id::text from estook.local o where o.nombre = 'El que sigue') as otro
       from estook.local l where l.id = $1`,
    [bar.local],
  );
  org = fila?.org ?? '';
  direccion = fila?.direccion ?? '';
  otro = fila?.otro ?? '';
}, 240_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('el día que se cierra, con el comedor lleno', () => {
  let porCobrar: string;
  let tarde: string;
  let sinInternet: string;
  let suCaja: string;

  it('sigue abierto con sus mesas y su caja, y se dice lo que falta', async () => {
    porCobrar = await unaMesa();
    await ficha('entrada');
    sinInternet = await unaMesa();
    tarde = await unaMesa();
    expect(
      losDatos(await api.ejecutar(await rosa(), 'cerrar_un_local', { local_id: bar.local })),
    ).toEqual({ dia: null, cerrado: false });
    const ahora = await como();
    expect(ahora?.como).toBe('terminando');
    expect(ahora?.queda).toMatch(
      /^Quedan 3 mesas y la Caja 1 sin cerrar, y 1 persona sin fichar la salida$/,
    );
    await latir();
    expect((await como())?.como).toBe('terminando');
  });

  it('ese día se abre otra mesa y se cobra; acabado el servicio, ya no se abre, pero se cobra', async () => {
    const otra = await unaMesa();
    expect((await bar.cobrar(otra, { importe: 1100 })).queda).toBe(0);
    // Como si ese día de servicio hubiera acabado hace dos horas.
    await bar.comoDuena(
      `update estook.local set cierra_el = now() - interval '26 hours' where id = $1`,
      [bar.local],
    );
    expect(
      elFallo(
        await api.ejecutar(await bar.enLaCaja(), 'abrir_mesa', {
          cuenta_id: crypto.randomUUID(),
          tipo: 'barra',
          por_pases: false,
        }),
      ),
    ).toBe('local_se_cierra');
    // La que se abrió sin internet sí entra: ya está puesta, y detrás puede venir su cobro.
    losDatos(
      await api.ejecutar(
        await bar.enLaCaja(),
        'abrir_mesa',
        { cuenta_id: crypto.randomUUID(), tipo: 'barra', por_pases: false },
        undefined,
        { hechoHaceMs: 60_000 },
      ),
    );
    expect((await bar.cobrar(porCobrar, { importe: 1100 })).queda).toBe(0);
    suCaja = await bar.enLaCaja();
  });

  it('una caja olvidada no lo deja abierto para siempre: a la semana se cierra solo', async () => {
    await bar.comoDuena(
      `update estook.local set cierra_el = now() - interval '7 days 1 hour' where id = $1`,
      [bar.local],
    );
    await latir();
    expect((await como())?.como).toBe('cerrado');
    const [apuntado] = await bar.comoDuena<{ despues: { quedaba: { mesas: number } } }>(
      `select despues from estook.auditoria where accion = 'cerrar' and entidad_id = $1`,
      [bar.local],
    );
    // Las dos por cobrar, y las dos ya cobradas con sus platos sin servir.
    expect(apuntado?.despues.quedaba.mesas).toBe(4);
  });

  it('lo cobrado sin internet antes de cerrarse entra; lo hecho después, no', async () => {
    const [cierre] = await bar.comoDuena<{ hace: number }>(
      `select extract(epoch from now() - estook.hasta_cuando_sirve(id))::float * 1000 as hace
         from estook.local where id = $1`,
      [bar.local],
    );
    // Se cerró hace un momento: la mesa se cobró un minuto antes de eso.
    const antes = Math.max(0, cierre?.hace ?? 0) + 60_000;
    expect(elFallo(await cobrarSinInternet(suCaja, tarde, null))).toBe('local_cerrado');
    const { documentoId } = losDatos<{ documentoId: string | null }>(
      await cobrarSinInternet(suCaja, sinInternet, antes),
    );
    expect(documentoId).not.toBeNull();
    // Hacienda contesta después de cerrarse, y quien comió ahí pide su factura con el QR del ticket.
    await api.despachador.repasarDocumentos(quien(), SECRETO);
    for (const { uuid } of verifacti.registros) verifacti.decirHacienda(uuid, 'Correcto');
    adelanto = 150_000;
    await api.despachador.repasarDocumentos(quien(), SECRETO);
    adelanto = 0;
    await bar.comoDuena(`update estook.local set pide_tu_factura = true where id = $1`, [
      bar.local,
    ]);
    const [ticket] = await bar.comoDuena<{ codigo: string }>(
      `select codigo from facturacion.codigo_de_ticket where documento_id = $1`,
      [documentoId],
    );
    losDatos(
      await api.ejecutar(null, 'pedir_mi_factura', {
        codigo: ticket?.codigo ?? '',
        cliente: LA_EMPRESA,
        correo: 'quien-comio@correo-de-prueba.com',
      }),
    );
    // Y sigue cerrado.
    expect((await como())?.como).toBe('cerrado');
  });

  it('la caja dice que el local está cerrado, sin desvincularse', async () => {
    expect(elFallo(await api.consultar(suCaja, 'el_plano'))).toBe('local_cerrado');
    const llave = suCaja.split('.').at(-1) ?? '';
    laLlave = llave;
    const pin = bar.base.pinDe(ROSA, 'bar-centro');
    expect(elFallo(await api.ejecutar(null, 'entrar_con_pin', { llave, pin }))).toBe(
      'local_cerrado',
    );
    const [aparatos] = await bar.comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.terminal where local_id = $1 and retirado_en is null`,
      [bar.local],
    );
    expect(aparatos?.n).toBeGreaterThan(0);
  });
});

describe('con el local cerrado', () => {
  it('quien lleva la empresa ve todo lo suyo, y ninguna consulta se rompe', async () => {
    const token = await rosa(bar.local);
    const yo = losDatos<{ local: { id: string; cerradoEn: string | null } }>(
      await api.consultar(token, 'quien_soy'),
    );
    expect(yo.local.id).toBe(bar.local);
    expect(yo.local.cerradoEn).not.toBeNull();
    const suyo = await recogerLoDeLaVictima(
      async (t, p = []) => bar.comoDuena<Record<string, unknown>>(t, p),
      { org, local: bar.local, soloElLocal: false },
    );
    const mal: string[] = [];
    const enElOtro = await rosa();
    for (const o of lasOperaciones()) {
      if (o.tipo !== 'consulta' || o.nombre.startsWith('admin_') || o.enElTpv === 'solo') continue;
      const r = await api
        .consultar(token, o.nombre, comoTexto(generar('', o.entrada, suyo)))
        .catch((fallo: unknown) => ({ estado: 'excepcion' as const, codigo: String(fallo) }));
      if (
        r.estado === 'excepcion' ||
        (r.estado === 'fallo' &&
          ['roto', 'error_interno', 'local_cerrado', 'sin_permiso'].includes(r.codigo))
      ) {
        // Lo que tampoco se ve desde el que sigue abierto no es por estar cerrado.
        const abierto = await api.consultar(
          enElOtro,
          o.nombre,
          comoTexto(generar('', o.entrada, suyo)),
        );
        if (abierto.estado === 'fallo' && abierto.codigo === r.codigo) continue;
        mal.push(`${o.nombre}: ${r.codigo}`);
      }
    }
    // Las señales que se pueden descontar son para hacer una factura, y ahí ya no se hacen. Y lo que hay para
    // tirar o para etiquetar es para apuntar en el APPCC (0237 y 0238); su historial y sus alérgenos sí se
    // siguen viendo.
    expect(mal.sort()).toEqual([
      'appcc_lo_de_dentro: sin_permiso',
      'appcc_para_la_cocina: sin_permiso',
      'las_senales_del_cliente: sin_permiso',
    ]);
  });

  it('y no puede cambiar nada, ni por la API ni en la base', async () => {
    const token = await rosa(bar.local);
    for (const [comando, entrada] of [
      ['crear_producto', { nombre: 'Tomate', formato: 'Kilo', factor: 1000, unidad_de_uso: 'g' }],
      ['crear_seccion', { nombre: 'Nueva' }],
    ] as const) {
      expect(elFallo(await api.ejecutar(token, comando, entrada))).toBe('local_cerrado');
    }
    const [tocadas] = await api
      .porDentro(token, (c) =>
        Promise.resolve(
          c.sql<{ n: number }[]>`
          with u as (update estook.producto set nombre = 'Otro' where local_id = ${bar.local}::uuid returning 1)
          select count(*)::int as n from u
        `,
        ),
      )
      .catch(() => [{ n: 0 }]);
    expect(tocadas?.n).toBe(0);
  });

  it('pero sí arregla lo que ya vendió: la ley obliga hasta cuatro años después', async () => {
    const token = await rosa(bar.local);
    const [factura] = await bar.comoDuena<{ id: string }>(
      `select id from facturacion.documento where local_id = $1 and tipo = 'F3'`,
      [bar.local],
    );
    const [ticket] = await bar.comoDuena<{ id: string }>(
      `select d.id from facturacion.documento d where d.local_id = $1 and d.tipo = 'F2'
          and not exists (select 1 from facturacion.canje c where c.ticket_id = d.id)
        limit 1`,
      [bar.local],
    );
    // «Tickets y facturas» ofrece corregir y devolver, y no una factura nueva.
    expect(
      losDatos(await api.consultar(token, 'un_documento', { documento_id: ticket?.id ?? '' })),
    ).toMatchObject({ puede: { devolver: true, corregir: true, anular: true } });
    expect(losDatos(await api.consultar(token, 'tickets_y_facturas'))).toMatchObject({
      puede: { devolver: true, aMano: false },
    });
    losDatos(
      await api.ejecutar(token, 'corregir_los_datos', {
        documento_id: factura?.id ?? '',
        cliente: { ...LA_EMPRESA, domicilio: 'Otra calle 5, Bilbao' },
      }),
    );
    losDatos(
      await api.ejecutar(token, 'devolver_el_documento', {
        documento_id: ticket?.id ?? '',
        que: 'todo',
        motivo: 'mal_hecho',
      }),
    );
    const hechas = await bar.comoDuena<{ tipo: string }>(
      `select tipo from facturacion.documento where local_id = $1 and tipo in ('R4', 'R5') order by tipo`,
      [bar.local],
    );
    expect(hechas.map((h) => h.tipo)).toEqual(['R4', 'R5']);
    // Una venta nueva, no; y sigue cerrado, sin pagar nada.
    expect(
      elFallo(
        await api.ejecutar(token, 'hacer_factura_a_mano', {
          cliente: LA_EMPRESA,
          lineas: [{ nombre: 'Un menú', cantidad: 1, importe: 1000, tipo: 0.1 }],
          cobrada: true,
        }),
      ),
    ).toBe('local_cerrado');
    expect((await como())?.como).toBe('cerrado');
  });

  it('sin envío, su caja firma lo que falte aunque esté cerrado, y nada más', async () => {
    const llave = laLlave;
    losDatos(await api.ejecutar(null, 'lo_que_tiene_que_hacer_la_caja', { llave }));
    expect(
      elFallo(
        await api.ejecutar(null, 'fichar_en_la_caja', { llave, pin: '0000', que: 'entrada' }),
      ),
    ).toBe('local_cerrado');
  });

  it('no sale entre los locales, ni cuenta en el Centro de control', async () => {
    const token = await rosa();
    const { locales } = losDatos<{ locales: { id: string }[] }>(
      await api.consultar(token, 'quien_soy'),
    );
    expect(locales.map((l) => l.id)).not.toContain(bar.local);
    expect(locales.map((l) => l.id)).toContain(otro);
  });

  it('quien solo trabaja ahí ya no entra, y se le dice por qué', async () => {
    const token = await api.entrar(MARCOS);
    const yo = losDatos<{ local: unknown; porque: string }>(
      await api.consultar(token, 'quien_soy'),
    );
    expect(yo.local).toBeNull();
    expect(yo.porque).toContain('ya está cerrado');
    // Ni pidiéndolo por su id.
    await api.ejecutar(token, 'cambiar_de_contexto', { local_id: bar.local });
    expect(losDatos<{ local: unknown }>(await api.consultar(token, 'quien_soy')).local).toBeNull();
  });

  it('el QR de su carta y sus reservas dejan de estar', async () => {
    expect(elFallo(await api.consultar(null, 'la_carta', { direccion }))).not.toBe('');
    expect(elFallo(await api.consultar(null, 'la_web_de_reservas', { direccion }))).not.toBe('');
  });

  it('un pedido de Glovo o de Uber que llega tarde se cancela, y el reloj suelta las dos tiendas', async () => {
    await bar.comoDuena(
      `insert into estook.tienda_de_glovo (local_id, codigo) values ($1, 'EST-ABC123')`,
      [bar.local],
    );
    await bar.comoDuena(
      `insert into estook.tienda_de_uber (local_id, tienda_id, nombre) values ($1, 'la-tienda', 'Bar')`,
      [bar.local],
    );
    const recibido = await api.despachador.avisoDeGlovo(
      quien(),
      'pedido',
      JSON.stringify(unPedidoDeGlovo('990001', 'EST-ABC123')),
      CLAVE_DE_GLOVO_DE_MENTIRA,
    );
    if (recibido.porAtender !== null) {
      await api.despachador.atenderElAvisoDeGlovo(quien(), recibido.porAtender);
    }
    expect(loDeGlovo.cancelados).toEqual([{ pedido: '990001', motivo: 'vamos_a_cerrar' }]);
    const [guardados] = await bar.comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.pedido_de_glovo where local_id = $1`,
      [bar.local],
    );
    expect(guardados?.n).toBe(0);

    const aviso = JSON.stringify({
      event_id: crypto.randomUUID(),
      event_type: 'orders.notification',
      event_time: Math.floor(Date.now() / 1000),
      meta: { resource_id: 'uber-tarde', user_id: 'la-tienda', status: 'pos' },
      resource_href: 'https://test-api.uber.com/v1/delivery/order/uber-tarde',
    });
    const deUber = await api.despachador.avisoDeUber(
      quien(),
      aviso,
      await firmarComoUber(aviso, SECRETO_DE_UBER_DE_MENTIRA),
    );
    if (deUber.porAtender !== null) {
      await api.despachador.atenderElAvisoDeUber(quien(), deUber.porAtender);
    }
    expect(loDeUber.rechazados).toEqual([{ pedido: 'uber-tarde', motivo: 'vamos_a_cerrar' }]);

    await latir();
    expect(loDeUber.desactivadas).toEqual(['la-tienda']);
    const [quedan] = await bar.comoDuena<{ n: number }>(
      `select (select count(*) from estook.tienda_de_uber where local_id = $1)::int
            + (select count(*) from estook.tienda_de_glovo where local_id = $1)::int as n`,
      [bar.local],
    );
    expect(quedan?.n).toBe(0);
  });
});

describe('volver a abrirlo', () => {
  it('las cajas siguen vinculadas, todo vuelve a su sitio, y se puede trabajar', async () => {
    // Desde dentro, mirando lo suyo: el botón está también ahí.
    losDatos(
      await api.ejecutar(await rosa(bar.local), 'volver_a_abrir_un_local', { local_id: bar.local }),
    );
    expect((await como())?.como).toBe('abierto');
    await bar.cobrar(await unaMesa(), { importe: 1100 });
    losDatos(await api.consultar(await api.entrar(MARCOS), 'quien_soy'));
    losDatos(await api.consultar(null, 'la_carta', { direccion }));
  });

  it('se cierra con la última mesa, la última caja y la última salida, sin esperar al reloj', async () => {
    await bar.comoDuena(
      `update estook.cuenta set liberada_en = now() where local_id = $1 and liberada_en is null and anulada_en is null`,
      [bar.local],
    );
    const token = await bar.enLaCaja();
    losDatos(await api.ejecutar(await rosa(), 'cerrar_un_local', { local_id: bar.local }));
    expect((await como())?.queda).toContain('la Caja 1 sin cerrar');
    const cierre = await api.ejecutar(token, 'cerrar_caja', {
      turno_id: bar.turno,
      contado: { '5000': 3 },
      datafono: 1100,
      para_manana: 15000,
    });
    losDatos(cierre);
    // Queda quien sigue fichado: el local espera a que salga.
    expect(await como()).toMatchObject({
      como: 'terminando',
      queda: 'Queda 1 persona sin fichar la salida',
    });
    await ficha('salida');
    expect((await como())?.como).toBe('cerrado');
  });
});
