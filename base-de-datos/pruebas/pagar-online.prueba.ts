import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Resultado } from '../../servidor/aplicacion/despachador.ts';
import { firmarComoTapaya } from '../../servidor/infraestructura/tapaya.ts';
import { elFallo, losDatos } from './despachador.ts';
import {
  soloPorInternet,
  tapayaPorInternet,
} from '../../servidor/infraestructura/tapaya-de-mentira.ts';
import { levantarUnBar, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **Pagar un pedido online con tarjeta** (0267), de punta a punta contra la base de verdad y un Tapaya de
 * mentira:
 *
 *   · la caja no ve el pedido hasta que está pagado, y pagado quiere decir que lo dice Tapaya
 *   · al aceptarlo se cobra, una vez, y nace su ticket; si no se acepta, se suelta y no nace nada
 *   · lo que falla a medias lo termina el reloj, sin cobrar ni devolver dos veces
 *   · lo devuelto vuelve a su tarjeta, y en el cierre lo de la web no está en el datáfono
 */
const SECRETO_DEL_RELOJ = 'el-reloj-de-las-pruebas';
const SECRETO_DE_LOS_AVISOS = 'twhsec_de_los_avisos_de_prueba';
const DIRECCION = 'bar-centro-de-prueba';

const migracion = (nombre: string) =>
  readFile(new URL(`../migraciones/${nombre}`, import.meta.url), 'utf8');

const tapaya = tapayaPorInternet();
/** Las cuentas que lo prueban: quitar la suya es como cambiar a un plan que no lo lleva. */
const pruebanEn: string[] = [];
let bar: UnBar;
let cuenta: string;

interface Pedido {
  readonly id: string;
  readonly clave: string;
}
interface MiPedido {
  readonly paso: string;
  readonly pago: string | null;
  readonly pagar: string | null;
}
type Fila = Record<string, unknown>;

const publico = (nombre: string, entrada: unknown) => bar.api.ejecutar(null, nombre, entrada);
const comoVa = async (p: Pedido) => losDatos<MiPedido>(await publico('mi_pedido_online', p));
const queFalla = (r: Resultado) =>
  r.estado === 'fallo' ? (r.detalle as { que?: string } | undefined)?.que : r.estado;
const elReloj = () =>
  bar.api.despachador.alMovil(
    { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
    SECRETO_DEL_RELOJ,
  );
const enNuevos = async () =>
  (await bar.leerEnLaCaja<{ online: { nuevos: readonly Fila[] } }>('lo_de_llevar')).online.nuevos;
const enElTablero = async (cuentaId: string) => {
  const t = await bar.leerEnLaCaja<{ enMarcha: readonly Fila[]; listos: readonly Fila[] }>(
    'lo_de_llevar',
  );
  return [...t.enMarcha, ...t.listos].find((p) => p['cuentaId'] === cuentaId);
};
const elPagoDe = async (p: Pedido) => {
  const [fila] = await bar.comoDuena<{
    estado: string;
    cobro: string | null;
    documento: string | null;
    importe: number | null;
  }>(
    `select g.estado, g.cobro_id::text as cobro, c.documento_id::text as documento, c.importe
       from estook.pago_online g left join estook.cobro c on c.id = g.cobro_id
      where g.pedido_id = $1`,
    [p.id],
  );
  return fila;
};
const lasDevoluciones = (p: Pedido) =>
  bar.comoDuena<{ importe: number; estado: string }>(
    `select importe, estado from estook.devolucion_online where pedido_id = $1 order by pedida_en, id`,
    [p.id],
  );
const cuantosCobros = async () =>
  (await bar.comoDuena<{ n: number }>('select count(*)::int as n from estook.cobro'))[0]?.n;

const cerrarLaCaja = async () =>
  bar.api.ejecutar(await bar.enLaCaja(), 'cerrar_caja', {
    turno_id: bar.turno,
    contado: { '5000': 3 },
    datafono: 1100,
    para_manana: 15000,
  });

/** El que se paga antes de cerrar la caja y se acepta después. */
let enEspera: Pedido | null = null;

let cuantos = 0;
async function pedir(mas: Fila = {}): Promise<{ pedido: Pedido; resultado: Resultado }> {
  cuantos += 1;
  const pedido = {
    id: crypto.randomUUID(),
    clave: `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, '').slice(0, 40),
  };
  const resultado = await bar.api.ejecutarDesde(
    `10.1.0.${String(cuantos)}`,
    null,
    'pedir_en_la_tienda',
    {
      direccion: DIRECCION,
      ...pedido,
      como: 'recoge',
      platos: [{ plato_id: bar.plato['Hamburguesa'], cantidad: 1 }],
      total_centimos: 1100,
      nombre: 'Marta',
      telefono: `6002${String(10_000 + cuantos)}`,
      paga_ahora: true,
      ...mas,
    },
  );
  return { pedido, resultado };
}
/** Pide, paga y vuelve a su página: el pedido ya está en la caja. */
async function pagado(mas: Fila = {}): Promise<Pedido> {
  const { pedido, resultado } = await pedir(mas);
  losDatos(resultado);
  tapaya.paga(pedido.id);
  await comoVa(pedido);
  return pedido;
}
const aceptar = (p: Pedido) =>
  bar.hacerEnLaCaja<{ cuentaId: string }>('aceptar_pedido_online', { id: p.id });
/** Un aviso suyo, firmado, de ese pedido. Cada uno con su número, como los manda. */
async function avisaTapaya(tipo: string, pedido: Pedido) {
  const cuerpo = JSON.stringify({
    id: crypto.randomUUID(),
    type: tipo,
    merchantId: 'comercio-de-prueba',
    data: { payment: { id: pedido.id, merchantOrderId: pedido.id } },
  });
  const firma = await firmarComoTapaya(
    cuerpo,
    SECRETO_DE_LOS_AVISOS,
    Math.floor(Date.now() / 1000),
  );
  return bar.api.despachador.avisoDeTapaya(
    { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
    cuerpo,
    firma,
  );
}
const cancelar = async (p: Pedido) =>
  losDatos(await publico('cancelar_mi_pedido_online', { ...p, solo_sin_pagar: true }));
/** Lo que la campana le ha dicho a la gerente del cobro con tarjeta. */
const enLaCampana = async () =>
  await bar.comoDuena<{ titulo: string; ir: string }>(
    `select a.titulo, a.ir from estook.aviso a join estook.persona p on p.id = a.persona_id
        where a.tipo = 'tarjeta.alta' and a.local_id = $1 and p.correo = 'rosa@ejemplo.estook.com'
        order by a.creado_en`,
    [bar.local],
  );

beforeAll(async () => {
  process.env['TAPAYA_SECRETO_DE_LOS_AVISOS'] = SECRETO_DE_LOS_AVISOS;
  bar = await levantarUnBar({ cobroConTarjeta: soloPorInternet(tapaya.porInternet, pruebanEn) });
  const [org] = await bar.comoDuena<{ codigo: string }>(
    `update estook.local l set direccion_de_la_carta = $1, google_tramos = null
       from estook.organizacion o where o.id = l.organizacion_id and l.id = $2 returning o.codigo`,
    [DIRECCION, bar.local],
  );
  cuenta = org?.codigo ?? '';
  pruebanEn.push(cuenta);
  await publico('latir_el_aparato', { llave: bar.llaveDeLaCaja });
  await bar.hacer('empezar_la_tienda_online', { con: 'todo' });
}, 180_000);

afterAll(async () => {
  delete process.env['TAPAYA_SECRETO_DE_LOS_AVISOS'];
  await bar.base.cerrar();
});

beforeEach(async () => {
  await publico('latir_el_aparato', { llave: bar.llaveDeLaCaja });
});

const elAlta = (internet: string) =>
  bar.comoDuena(
    `insert into estook.cobro_con_tarjeta
       (local_id, organizacion_id, estado, tapaya_comercio, entorno, empezado_por, internet, activado_en)
     select l.id, l.organizacion_id, 'activado', 'comercio-de-prueba', 'pruebas',
            (select id from estook.persona where correo = 'rosa@ejemplo.estook.com'), $2, now()
       from estook.local l where l.id = $1
     on conflict (local_id) do update set internet = excluded.internet`,
    [bar.local, internet],
  );
const laTienda = async () =>
  losDatos<{ pagaAqui: boolean; pagaOnline: boolean }>(
    await bar.api.consultar(null, 'la_tienda_online', { direccion: DIRECCION }),
  );

describe('quién puede pagar online', () => {
  it('sin el alta, o con un alta solo para el local, no se ofrece ni se deja', async () => {
    expect(await laTienda()).toMatchObject({ pagaAqui: true, pagaOnline: false });
    expect(queFalla((await pedir()).resultado)).toBe('forma');
    await elAlta('no_pedido');
    expect(await laTienda()).toMatchObject({ pagaOnline: false });
    expect(await bar.leer('mi_tienda_online')).toMatchObject({ cobroPorInternet: 'no_pedido' });
    expect(queFalla((await pedir()).resultado)).toBe('forma');
    expect(tapaya.ordenes).toEqual([]);
  });

  it('con el sí de Tapaya, se ofrece; y quien no quiera cobrar allí, lo quita', async () => {
    await elAlta('activado');
    expect(await laTienda()).toMatchObject({ pagaAqui: true, pagaOnline: true });
    await bar.hacer('guardar_la_tienda_online', { paga_aqui: false });
    expect(queFalla((await pedir({ paga_ahora: false })).resultado)).toBe('forma');
    // Las dos quitadas, no: nadie podría pedir.
    expect(
      elFallo(
        await bar.api.ejecutar(
          await bar.api.entrar('rosa@ejemplo.estook.com'),
          'guardar_la_tienda_online',
          { paga_online: false },
        ),
      ),
    ).toBe('faltan_datos');
    await bar.hacer('guardar_la_tienda_online', { paga_aqui: true });
  });
});

describe('pagar', () => {
  it('sin pagar, la caja no lo ve; pagado, entra con sus diez minutos y se dice que está pagado', async () => {
    const { pedido, resultado } = await pedir();
    expect(losDatos(resultado)).toEqual({
      id: pedido.id,
      yaEstaba: false,
      pagar: `https://checkout.tapaya.com/${pedido.id}`,
    });
    expect(tapaya.elDe(pedido.id).que).toMatchObject({
      localId: bar.local,
      importeCentimos: 1100,
      vuelve: `https://estook.com/pedir/${DIRECCION}?pago=hecho&p=${pedido.id}`,
    });
    // La llave de su pedido no se le da a Tapaya.
    expect(JSON.stringify(tapaya.elDe(pedido.id).que)).not.toContain(pedido.clave);
    expect(await enNuevos()).toEqual([]);
    // El cliente vuelve sin haber pagado: no vale con volver.
    expect(await comoVa(pedido)).toMatchObject({ paso: 'sin_pagar', pago: 'abierto' });
    expect(await enNuevos()).toEqual([]);
    tapaya.paga(pedido.id);
    await comoVa(pedido);
    expect(await comoVa(pedido)).toMatchObject({ paso: 'recibido', pago: 'retenido', pagar: null });
    expect(await enNuevos()).toMatchObject([{ id: pedido.id, pagadoEnLaWeb: true }]);
    // Repetir el pedido (la respuesta se perdió) no hace otro ni otra página.
    await bar.hacerEnLaCaja('rechazar_pedido_online', { id: pedido.id, motivo: 'otro' });
  });

  it('un aviso de Tapaya lo mete en la caja sin que el cliente vuelva', async () => {
    const { pedido } = await pedir();
    tapaya.paga(pedido.id);
    const cuerpo = JSON.stringify({
      id: crypto.randomUUID(),
      type: 'checkout.session.completed',
      merchantId: 'comercio-de-prueba',
      data: { checkoutSession: { merchantOrderId: pedido.id, paymentId: pedido.id } },
    });
    const firma = await firmarComoTapaya(
      cuerpo,
      SECRETO_DE_LOS_AVISOS,
      Math.floor(Date.now() / 1000),
    );
    const quien = { tokenDeSesion: null, correlacionId: crypto.randomUUID() };
    expect(await bar.api.despachador.avisoDeTapaya(quien, cuerpo, firma)).toMatchObject({
      firmaValida: true,
      cambiado: true,
    });
    expect(await enNuevos()).toMatchObject([{ id: pedido.id }]);
    // Repetido, no hace nada.
    expect(await bar.api.despachador.avisoDeTapaya(quien, cuerpo, firma)).toMatchObject({
      nuevo: false,
    });
    await bar.hacerEnLaCaja('rechazar_pedido_online', { id: pedido.id, motivo: 'otro' });
  });

  it('si el pago es de otro importe, no se da por bueno', async () => {
    const { pedido } = await pedir();
    tapaya.elDe(pedido.id).importe = 100;
    tapaya.paga(pedido.id);
    await comoVa(pedido);
    expect(await enNuevos()).toEqual([]);
    tapaya.elDe(pedido.id).importe = 1100;
    await comoVa(pedido);
    expect(await enNuevos()).toMatchObject([{ id: pedido.id }]);
    await bar.hacerEnLaCaja('rechazar_pedido_online', { id: pedido.id, motivo: 'otro' });
  });

  it('si no paga en media hora se cierra su página, y no queda nada', async () => {
    const { pedido } = await pedir();
    bar.adelantar(34);
    await publico('latir_el_aparato', { llave: bar.llaveDeLaCaja });
    await elReloj();
    expect(await comoVa(pedido)).toMatchObject({ paso: 'no_pagado', pago: 'soltado', pagar: null });
    expect(tapaya.elDe(pedido.id).cerrada).toBe(true);
    expect(await enNuevos()).toEqual([]);
  });

  it('el que paga en el último segundo entra en la caja, aunque ya no se pudiera cerrar su página', async () => {
    const { pedido } = await pedir();
    bar.adelantar(34);
    await publico('latir_el_aparato', { llave: bar.llaveDeLaCaja });
    // En la pantalla de su banco: no se da por perdido.
    tapaya.estaPagando(pedido.id);
    await elReloj();
    expect(await comoVa(pedido)).toMatchObject({ paso: 'sin_pagar', pago: 'abierto' });
    tapaya.paga(pedido.id);
    await comoVa(pedido);
    expect(await comoVa(pedido)).toMatchObject({ paso: 'recibido', pago: 'retenido' });
    await bar.hacerEnLaCaja('rechazar_pedido_online', { id: pedido.id, motivo: 'otro' });
    expect(tapaya.elDe(pedido.id).estado).toBe('cancelled');
  });

  it('los avisos de Tapaya desordenados no cambian nada: manda lo que dice su API', async () => {
    const { pedido } = await pedir();
    // «Cobrado» antes de que haya pagado nadie: la caja no lo ve.
    expect(await avisaTapaya('payment.online.captured', pedido)).toMatchObject({ nuevo: true });
    expect(await enNuevos()).toEqual([]);
    tapaya.paga(pedido.id);
    await avisaTapaya('payment.online.captured', pedido);
    expect(await elPagoDe(pedido)).toMatchObject({ estado: 'retenido', cobro: null });
    await aceptar(pedido);
    const antes = await cuantosCobros();
    // Y los de antes, que llegan tarde: ni se suelta, ni se cobra, ni se apunta otra vez.
    for (const tarde of ['checkout.session.completed', 'payment.online.authorized']) {
      await avisaTapaya(tarde, pedido);
    }
    expect(await elPagoDe(pedido)).toMatchObject({ estado: 'cobrado', importe: 1100 });
    expect(await cuantosCobros()).toBe(antes);
    expect(tapaya.elDe(pedido.id)).toMatchObject({ estado: 'successful', cobrado: 1100 });
  });

  it('si la página de pago no se abre, no hay pedido, y se dice', async () => {
    tapaya.fallara('abrir');
    const { pedido, resultado } = await pedir();
    expect(queFalla(resultado)).toBe('pago');
    expect(elFallo(await publico('mi_pedido_online', pedido))).toBe('no_existe');
  });
});

describe('aceptar y cobrar', () => {
  it('al aceptarlo se cobra una vez, nace su ticket y la caja lo ve pagado', async () => {
    const pedido = await pagado();
    const ordenesDeCobrar = () => tapaya.ordenes.filter((o) => o === 'cobrar').length;
    const yaPedidas = ordenesDeCobrar();
    const { cuentaId } = await aceptar(pedido);
    expect(tapaya.elDe(pedido.id)).toMatchObject({ estado: 'successful', cobrado: 1100 });
    const pago = await elPagoDe(pedido);
    expect(pago).toMatchObject({ estado: 'cobrado', importe: 1100 });
    expect(pago?.documento).not.toBeNull();
    expect(await comoVa(pedido)).toMatchObject({ paso: 'en_la_cocina', pago: 'cobrado' });
    expect(await enElTablero(cuentaId)).toMatchObject({ pagada: true, enLaWeb: 'cobrado' });
    // El reloj y otra visita no cobran otra vez.
    const antes = await cuantosCobros();
    await elReloj();
    await comoVa(pedido);
    expect(await cuantosCobros()).toBe(antes);
    expect(ordenesDeCobrar()).toBe(yaPedidas + 1);
  });

  it('si Tapaya no contesta, la cocina lo tiene igual, no se cobra a mano y lo termina el reloj', async () => {
    const pedido = await pagado();
    tapaya.fallara('cobrar');
    const { cuentaId } = await aceptar(pedido);
    expect(await enElTablero(cuentaId)).toMatchObject({ pagada: false, enLaWeb: 'cobrando' });
    expect((await enElTablero(cuentaId))?.['mandadoEn']).not.toBeNull();
    await expect(bar.cobrar(cuentaId, { importe: 1100 })).rejects.toThrow();
    await expect(bar.pedirMas(cuentaId, [{ plato: 'Caña' }])).rejects.toThrow();
    // Su ticket está saliendo: la caja no se cierra sin él (0275).
    expect(JSON.stringify(await cerrarLaCaja())).toContain('Está saliendo el ticket');
    bar.adelantar(6);
    await elReloj();
    expect(await elPagoDe(pedido)).toMatchObject({ estado: 'cobrado', importe: 1100 });
    expect(await enElTablero(cuentaId)).toMatchObject({ pagada: true });
  });

  it('cobrado y con la respuesta perdida, no se cobra dos veces', async () => {
    const pedido = await pagado();
    tapaya.fallara('cobrar', true);
    await aceptar(pedido);
    expect(tapaya.elDe(pedido.id).estado).toBe('successful');
    expect(await elPagoDe(pedido)).toMatchObject({ estado: 'retenido', cobro: null });
    bar.adelantar(6);
    await elReloj();
    expect(await elPagoDe(pedido)).toMatchObject({ estado: 'cobrado', importe: 1100 });
    expect(tapaya.elDe(pedido.id).cobrado).toBe(1100);
  });

  it('si el servidor se corta al aceptarlo y nadie deja apuntado volver, el reloj lo recoge', async () => {
    const pedido = await pagado();
    tapaya.fallara('cobrar');
    await aceptar(pedido);
    await bar.comoDuena(
      `update estook.al_movil_programado set hecho_en = now()
        where tipo = 'pedido_online.pago' and clave like $1 || ':%' and hecho_en is null`,
      [pedido.id],
    );
    await elReloj();
    expect(await elPagoDe(pedido)).toMatchObject({ estado: 'cobrado', importe: 1100 });
    // Y el que está esperando a que lo acepten no se toca.
    const otro = await pagado();
    const antes = tapaya.ordenes.length;
    await elReloj();
    expect(tapaya.ordenes).toHaveLength(antes);
    await bar.hacerEnLaCaja('rechazar_pedido_online', { id: otro.id, motivo: 'otro' });
  });

  it('el reloj y el cliente a la vez no lo cobran ni lo apuntan dos veces', async () => {
    const pedido = await pagado();
    tapaya.fallara('cobrar');
    await aceptar(pedido);
    const antes = (await cuantosCobros()) ?? 0;
    bar.adelantar(6);
    await Promise.all([elReloj(), comoVa(pedido), comoVa(pedido), elReloj()]);
    await elReloj();
    expect(await elPagoDe(pedido)).toMatchObject({ estado: 'cobrado', importe: 1100 });
    expect(await cuantosCobros()).toBe(antes + 1);
    expect(tapaya.elDe(pedido.id).cobrado).toBe(1100);
  });

  it('si su banco no lo da, queda por cobrar como cualquier otro, y se cobra en la caja', async () => {
    const pedido = await pagado();
    tapaya.elBancoDira('no');
    const { cuentaId } = await aceptar(pedido);
    tapaya.elBancoDira('si');
    expect(await comoVa(pedido)).toMatchObject({ paso: 'en_la_cocina', pago: 'soltado' });
    expect(await enElTablero(cuentaId)).toMatchObject({ pagada: false, enLaWeb: 'no_ha_salido' });
    await bar.cobrar(cuentaId, { importe: 1100 });
    expect(await enElTablero(cuentaId)).toMatchObject({ pagada: true });
  });
});

describe('soltar', () => {
  it('si el local lo rechaza, se suelta, y no hay cobro ni ticket', async () => {
    const pedido = await pagado();
    const antes = await cuantosCobros();
    await bar.hacerEnLaCaja('rechazar_pedido_online', { id: pedido.id, motivo: 'cocina_a_tope' });
    expect(tapaya.elDe(pedido.id)).toMatchObject({ estado: 'cancelled', cobrado: 0 });
    expect(await comoVa(pedido)).toMatchObject({ paso: 'no', pago: 'soltado' });
    expect(await cuantosCobros()).toBe(antes);
  });

  it('si nadie lo acepta en diez minutos, o lo cancela el cliente, también', async () => {
    const uno = await pagado();
    bar.adelantar(11);
    await publico('latir_el_aparato', { llave: bar.llaveDeLaCaja });
    await elReloj();
    expect(await comoVa(uno)).toMatchObject({ paso: 'no', pago: 'soltado' });
    const otro = await pagado();
    losDatos(await publico('cancelar_mi_pedido_online', otro));
    expect(tapaya.elDe(otro.id).estado).toBe('cancelled');
    expect(await comoVa(otro)).toMatchObject({ paso: 'cancelado', pago: 'soltado' });
  });

  it('si paga y cancela antes de que nos enteremos, se suelta igual: su página ya no se cierra', async () => {
    const { pedido } = await pedir();
    tapaya.paga(pedido.id);
    await cancelar(pedido);
    expect(tapaya.elDe(pedido.id)).toMatchObject({ estado: 'cancelled', cobrado: 0 });
    expect(await comoVa(pedido)).toMatchObject({ paso: 'no_pagado', pago: 'soltado' });
    expect(await enNuevos()).toEqual([]);
  });

  it('si cancela desde la pantalla de su banco, se espera a saber si pagó, y entonces se suelta', async () => {
    const { pedido } = await pedir();
    tapaya.estaPagando(pedido.id);
    await cancelar(pedido);
    expect(await elPagoDe(pedido)).toMatchObject({ estado: 'abierto' });
    tapaya.paga(pedido.id);
    bar.adelantar(6);
    await elReloj();
    expect(tapaya.elDe(pedido.id).estado).toBe('cancelled');
    expect(await comoVa(pedido)).toMatchObject({ paso: 'no_pagado', pago: 'soltado' });
  });

  it('quien vuelve sin pagar cancela el suyo; si ya estaba pagado, no', async () => {
    const { pedido } = await pedir();
    const cancela = async (p: Pedido) =>
      losDatos(await publico('cancelar_mi_pedido_online', { ...p, solo_sin_pagar: true }));
    expect(await cancela(pedido)).toEqual({ cancelado: true });
    expect(tapaya.elDe(pedido.id).cerrada).toBe(true);
    // La caja no lo vio entrar, y tampoco lo ve anulado.
    const { online } = await bar.leerEnLaCaja<{ online: { anulados: readonly Fila[] } }>(
      'lo_de_llevar',
    );
    expect(online.anulados.map((a) => a['id'])).not.toContain(pedido.id);
    const suyo = await pagado();
    expect(await cancela(suyo)).toEqual({ cancelado: false });
    expect(await comoVa(suyo)).toMatchObject({ paso: 'recibido' });
    await bar.hacerEnLaCaja('rechazar_pedido_online', { id: suyo.id, motivo: 'otro' });
  });

  it('anulado en la caja antes de que nazca su ticket: se devuelve entero, una vez', async () => {
    const pedido = await pagado();
    tapaya.fallara('cobrar', true);
    const { cuentaId } = await aceptar(pedido);
    await bar.hacerEnLaCaja('anular_mesa', { cuenta_id: cuentaId, motivo: 'cliente_se_fue' });
    expect(tapaya.elDe(pedido.id)).toMatchObject({ cobrado: 1100, devuelto: 1100 });
    expect(await lasDevoluciones(pedido)).toEqual([{ importe: 1100, estado: 'hecha' }]);
    expect(await comoVa(pedido)).toMatchObject({ paso: 'anulado', pago: 'devuelto' });
    bar.adelantar(6);
    await elReloj();
    expect(tapaya.elDe(pedido.id).devuelto).toBe(1100);
  });
});

describe('devolver y el cierre', () => {
  it('lo devuelto en la caja vuelve a su tarjeta, y nunca más de lo que pagó', async () => {
    const pedido = await pagado({
      platos: [{ plato_id: bar.plato['Hamburguesa'], cantidad: 2 }],
      total_centimos: 2200,
    });
    await aceptar(pedido);
    const documento = (await elPagoDe(pedido))?.documento ?? '';
    await bar.devolver(documento, 'Hamburguesa', 1, 'mal_hecho');
    expect(tapaya.elDe(pedido.id).devuelto).toBe(1100);
    // Tapaya no contesta a la segunda: queda pendiente y la termina el reloj, sin pedirla dos veces.
    tapaya.fallara('devolver', true);
    await bar.devolver(documento, 'Hamburguesa', 1, 'mal_hecho');
    expect((await lasDevoluciones(pedido)).map((d) => d.estado)).toEqual(['hecha', 'pendiente']);
    bar.adelantar(6);
    await elReloj();
    expect((await lasDevoluciones(pedido)).map((d) => d.estado)).toEqual(['hecha', 'hecha']);
    expect(tapaya.elDe(pedido.id).devuelto).toBe(2200);
  });

  it('no se cambia a otra forma de pago: el dinero ya fue por la web', async () => {
    const pedido = await pagado();
    await aceptar(pedido);
    const documento = (await elPagoDe(pedido))?.documento ?? '';
    await expect(
      bar.hacerEnLaCaja('cambiar_la_forma_de_pago', {
        cambio_id: crypto.randomUUID(),
        documento_id: documento,
        a: 'efectivo',
        motivo: 'se_marco_mal',
      }),
    ).rejects.toThrow();
  });

  it('el cierre: la tarjeta lo lleva todo, y el datáfono, solo lo suyo', async () => {
    // Uno pagado que nadie ha aceptado todavía: no es de esta caja.
    enEspera = await pagado();
    const [web] = await bar.comoDuena<{ neto: number }>(
      `select (coalesce(sum(g.importe), 0)
               - (select coalesce(sum(importe), 0) from estook.devolucion_online
                   where documento_id is not null))::int as neto
         from estook.pago_online g where g.cobro_id is not null`,
    );
    const va = await bar.leerEnLaCaja<{
      tarjeta: number;
      tarjetaDevuelta: number;
      enLaWeb: number;
    }>('como_va_la_caja');
    expect(va.enLaWeb).toBe(web?.neto);
    // Con el datáfono se cobró un solo pedido, el que no dio su banco: once euros.
    expect(va.tarjeta - va.tarjetaDevuelta - va.enLaWeb).toBe(1100);
    // **Con uno pagado esperando no se cierra** (0275): se acepta o se rechaza, y su ticket sale en el momento.
    const sinCerrar = await cerrarLaCaja();
    expect(elFallo(sinCerrar)).toBe('faltan_datos');
    expect(JSON.stringify(sinCerrar)).toContain('Acéptalo o recházalo');
    // Cerrada sin internet no lo puede saber: la prueba de debajo mira qué pasa entonces.
    const caduca = (cuando: string) =>
      bar.comoDuena(
        `update estook.pedido_online set caduca_en = $3::timestamptz + $2::interval where id = $1`,
        [enEspera?.id, cuando, bar.ahora().toISOString()],
      );
    await caduca('-1 minute');
    const cierre = losDatos(await cerrarLaCaja());
    await caduca('10 minutes');
    expect(cierre).toMatchObject({ enLaWeb: web?.neto, diferenciaDeTarjeta: 0 });
  });
});

describe('cuando la caja está cerrada, o una devolución no sale', () => {
  it('con la caja cerrada se cobra igual, y su ticket sale en cuanto se abre, una vez', async () => {
    const pedido = enEspera;
    if (pedido === null) throw new Error('Falta el pedido que se pagó antes de cerrar.');
    await aceptar(pedido);
    expect(tapaya.elDe(pedido.id)).toMatchObject({ estado: 'successful', cobrado: 1100 });
    expect(await elPagoDe(pedido)).toMatchObject({ estado: 'cobrado', cobro: null });
    // El cliente no nota nada, y repetirlo con la caja cerrada no cobra otra vez.
    expect(await comoVa(pedido)).toMatchObject({ paso: 'en_la_cocina', pago: 'cobrado' });
    await bar.hacerEnLaCaja('abrir_caja', {
      turno_id: crypto.randomUUID(),
      contado: { '5000': 3 },
    });
    bar.adelantar(6);
    await elReloj();
    await elReloj();
    const pago = await elPagoDe(pedido);
    expect(pago).toMatchObject({ estado: 'cobrado', importe: 1100 });
    expect(pago?.documento).not.toBeNull();
    expect(tapaya.elDe(pedido.id).cobrado).toBe(1100);
  });

  it('si el local deja de llevarlo con un pago a medias, ese se termina: nadie se queda con lo retenido', async () => {
    const pedido = await pagado();
    const otro = await pagado();
    pruebanEn.length = 0;
    try {
      expect(await laTienda()).toMatchObject({ pagaOnline: false });
      await aceptar(pedido);
      expect(await elPagoDe(pedido)).toMatchObject({ estado: 'cobrado', importe: 1100 });
      await bar.hacerEnLaCaja('rechazar_pedido_online', { id: otro.id, motivo: 'otro' });
      expect(tapaya.elDe(otro.id).estado).toBe('cancelled');
    } finally {
      pruebanEn.push(cuenta);
    }
  });

  it('si la devolución no sale, se le dice a quien lleva el local, una vez, y no cuenta como devuelta', async () => {
    const pedido = await pagado();
    await aceptar(pedido);
    const documento = (await elPagoDe(pedido))?.documento ?? '';
    tapaya.lasDevolucionesQuedan('fallida');
    await bar.devolver(documento, 'Hamburguesa', 1, 'mal_hecho');
    tapaya.lasDevolucionesQuedan('hecha');
    expect(await lasDevoluciones(pedido)).toEqual([{ importe: 1100, estado: 'fallida' }]);
    const dice = (await enLaCampana()).filter((a) => a.titulo.includes('devolución'));
    expect(dice).toHaveLength(1);
    expect(dice[0]?.titulo).toMatch(/^No ha salido una devolución de 11,00\s€$/);
    expect(dice[0]?.ir).toBe('/negocio/ventas/tickets-y-facturas');
    bar.adelantar(6);
    await elReloj();
    expect((await enLaCampana()).filter((a) => a.titulo.includes('devolución'))).toHaveLength(1);
    // Al cliente no se le dice que lo tiene de vuelta.
    expect(await comoVa(pedido)).toMatchObject({ pago: 'cobrado' });
  });
});

describe('lo que no es suyo, y la API sin la migración', () => {
  it('otra empresa no ve los pagos, y ni su propio local los puede escribir', async () => {
    const vera = await bar.api.entrar('vera@ejemplo.estook.com');
    const cuantosVe = (token: string) =>
      bar.api.porDentro(token, async (c) => ({
        pagos: (await c.sql`select pedido_id from estook.pago_online`).length,
        devoluciones: (await c.sql`select id from estook.devolucion_online`).length,
        // Ni el plan de nadie por la función que mira el sistema.
        planes: (
          await c.sql`select cuenta from estook.quien_cobra_por_internet(${bar.local}::uuid)`
        ).length,
      }));
    expect(await cuantosVe(vera)).toEqual({ pagos: 0, devoluciones: 0, planes: 0 });
    const rosa = await bar.api.entrar('rosa@ejemplo.estook.com');
    expect((await cuantosVe(rosa)).pagos).toBeGreaterThan(0);
    const tocadas = await bar.api.porDentro(
      rosa,
      async (c) =>
        (await c.sql`update estook.pago_online set estado = 'soltado' returning pedido_id`).length,
    );
    expect(tocadas).toBe(0);
  });

  it('se deshace con pagos hechos, la tienda sigue como antes, y se vuelve a poner', async () => {
    const { pedido } = await pedir();
    await bar.base.bd.exec(await migracion('0216_pagar_online.revertir.sql'));
    expect(await laTienda()).toMatchObject({ pagaAqui: true, pagaOnline: false });
    expect(await comoVa(pedido)).toMatchObject({ paso: 'cancelado' });
    expect(queFalla((await pedir()).resultado)).toBe('forma');
    const { pedido: deSiempre, resultado } = await pedir({ paga_ahora: false });
    expect(losDatos(resultado)).toMatchObject({ yaEstaba: false });
    const { cuentaId } = await aceptar(deSiempre);
    await elReloj();
    expect(await enElTablero(cuentaId)).toMatchObject({ pagada: false });
    await bar.base.bd.exec(await migracion('0216_pagar_online.sql'));
    // Las altas de antes solo pidieron el local.
    expect(await laTienda()).toMatchObject({ pagaOnline: false });
  });
});
