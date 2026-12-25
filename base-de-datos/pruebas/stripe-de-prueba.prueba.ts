import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PLANES, centimos, conIva, porFraccion } from '@estook/dominio';
import { variable } from '@estook/utiles';
import { losPreciosDeEstook } from '../../servidor/aplicacion/pago.ts';
import { correoEnMemoria } from '../../servidor/infraestructura/correo.ts';
import {
  AVISOS_QUE_SE_PIDEN,
  VERSION_DE_STRIPE,
  aFormulario,
  firmarComoStripe,
  pagosDeStripe,
} from '../../servidor/infraestructura/stripe.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * **Estook contra el Stripe de prueba de verdad** (0222): alta con días gratis, cobro, más locales,
 * cambio de plan, tarjeta rechazada, Pausa, baja, vuelta, devolución y recibo.
 *
 * Se lanza a mano, con `.\estook.cmd stripe:probar`: sin su clave se salta, así que en GitHub no corre.
 * El tiempo lo mueve el reloj de pruebas de Stripe. Lo único que no se hace aquí es teclear la tarjeta
 * en la página de Stripe: la suscripción se crea con los mismos datos que manda esa página.
 */
const CLAVE = (variable('STRIPE_CLAVE_DE_PRUEBA') ?? '').trim();
const HAY_CLAVE = /^(sk|rk)_test_/.test(CLAVE);

vi.setConfig({ testTimeout: 240_000, hookTimeout: 240_000 });

type Objeto = Record<string, unknown>;
const DIA = 86_400;
const UNA_HORA = 3_600;
const PRO = PLANES.find((p) => p.codigo === 'pro')?.alMesPorLocal ?? 0;
const DE_GRUPO = porFraccion(centimos(PRO), 0.95);

/** Hablar con Stripe a pelo, para lo que en la vida real hacen el cliente, el banco y el calendario. */
async function stripe<T = Objeto>(
  metodo: 'GET' | 'POST' | 'DELETE',
  camino: string,
  datos: Parameters<typeof aFormulario>[0] = {},
): Promise<T> {
  const formulario = aFormulario(datos).toString();
  const conCuerpo = metodo === 'POST';
  const respuesta = await fetch(
    `https://api.stripe.com/v1${camino}${!conCuerpo && formulario !== '' ? `?${formulario}` : ''}`,
    {
      method: metodo,
      headers: {
        Authorization: `Bearer ${CLAVE}`,
        'Stripe-Version': VERSION_DE_STRIPE,
        ...(conCuerpo ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      },
      ...(conCuerpo ? { body: formulario } : {}),
      signal: AbortSignal.timeout(30_000),
    },
  );
  const leido = (await respuesta.json()) as T & { error?: { message?: string } };
  if (!respuesta.ok) {
    throw new Error(`Stripe, en ${camino}: ${leido.error?.message ?? String(respuesta.status)}`);
  }
  return leido;
}

const descansar = (ms: number) => new Promise((sigue) => setTimeout(sigue, ms));

describe.skipIf(!HAY_CLAVE)('Estook y el Stripe de prueba', () => {
  let base: BaseDePrueba;
  let api: ApiDePrueba;
  const correo = correoEnMemoria();
  const empezo = Math.floor(Date.now() / 1000) - 60;
  let reloj = '';
  let ahoraS = Math.floor(Date.now() / 1000);
  let cliente = '';
  let organizacion = '';
  let token = '';
  let secreto = '';
  let aviso = '';
  let portal = '';
  const yaDados = new Set<string>();

  const consulta = async <T>(sql: string, con: unknown[] = []) =>
    (await base.bd.query<T>(sql, con)).rows;

  const laFila = async () => {
    const [fila] = await consulta<{
      estado: string;
      plan: string | null;
      intervalo: string | null;
      locales_pagados: number | null;
      cancela_al_acabar: boolean;
      stripe_suscripcion: string | null;
      tarjeta: string | null;
    }>(
      `select estado::text as estado, plan, intervalo, locales_pagados, cancela_al_acabar,
              stripe_suscripcion, tarjeta
         from estook.suscripcion where organizacion_id = $1`,
      [organizacion],
    );
    if (fila === undefined) throw new Error('La cuenta de prueba no tiene suscripción');
    return fila;
  };

  /**
   * Lo que Stripe ha avisado de este cliente, por la misma puerta y con la firma de su secreto. Los de
   * verdad los manda Stripe a la dirección pública, que aquí no hay: se le piden y se entregan.
   */
  async function queLleguenLosAvisos(): Promise<string[]> {
    const tipos: string[] = [];
    // Stripe tarda unos segundos en escribirlos.
    for (let vuelta = 0; vuelta < 4; vuelta += 1) {
      await descansar(2_500);
      const { data } = await stripe<{ data: (Objeto & { id: string; type: string })[] }>(
        'GET',
        '/events',
        { limit: 100, created: { gte: empezo }, types: [...AVISOS_QUE_SE_PIDEN] },
      );
      for (const evento of [...data].reverse()) {
        const objeto = (evento['data'] as { object: Objeto }).object;
        if (yaDados.has(evento.id) || objeto['customer'] !== cliente) continue;
        yaDados.add(evento.id);
        const cuerpo = JSON.stringify(evento);
        const dicho = await api.despachador.avisoDeStripe(
          { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
          cuerpo,
          await firmarComoStripe(cuerpo, secreto, ahoraS),
        );
        expect(dicho.firmaValida, evento.type).toBe(true);
        tipos.push(evento.type);
      }
    }
    return tipos;
  }

  /** Adelantar el reloj de Stripe y esperar a que haga lo suyo. */
  async function adelantar(segundos: number): Promise<void> {
    ahoraS += segundos;
    await stripe('POST', `/test_helpers/test_clocks/${reloj}/advance`, { frozen_time: ahoraS });
    for (let i = 0; i < 60; i += 1) {
      const { status } = await stripe<{ status: string }>(
        'GET',
        `/test_helpers/test_clocks/${reloj}`,
      );
      if (status === 'ready') return;
      await descansar(2_000);
    }
    throw new Error('El reloj de Stripe no ha terminado de adelantar');
  }

  /** Hasta después de que acabe el periodo y pase la hora que Stripe deja la factura en borrador. */
  async function alSiguienteCobro(): Promise<string[]> {
    const { stripe_suscripcion: id } = await laFila();
    const s = await stripe<{ items: { data: { current_period_end: number }[] } }>(
      'GET',
      `/subscriptions/${id ?? ''}`,
    );
    const acaba = s.items.data[0]?.current_period_end ?? ahoraS;
    await adelantar(Math.max(60, acaba - ahoraS + 60));
    await adelantar(2 * UNA_HORA);
    return queLleguenLosAvisos();
  }

  const losCobros = () =>
    consulta<{ id: string; importe: number; sin_iva: number }>(
      `select id, importe, sin_iva from plataforma.cobro where organizacion_id = $1 order by cobrado_en, id`,
      [organizacion],
    );

  async function conLaTarjeta(cual: string): Promise<void> {
    const puesta = await stripe<{ id: string }>('POST', `/payment_methods/${cual}/attach`, {
      customer: cliente,
    });
    const { stripe_suscripcion: id } = await laFila();
    await stripe('POST', `/subscriptions/${id ?? ''}`, { default_payment_method: puesta.id });
  }

  /** La suscripción que deja la página de Stripe al pagar, con sus mismos datos. */
  async function comoSiPagaraEnSuPagina(diasGratis: number | null): Promise<void> {
    const [catalogo] = await consulta<{ precios: Record<string, string>; iva: string }>(
      `select precios, iva from plataforma.stripe where modo = 'prueba'`,
    );
    const tarjeta = await stripe<{ id: string }>('POST', '/payment_methods/pm_card_visa/attach', {
      customer: cliente,
    });
    const clave = losPreciosDeEstook().find(
      (p) => p.producto === 'estook-pro' && p.intervalo === 'month' && p.centimos === PRO,
    )?.clave;
    await stripe('POST', '/subscriptions', {
      customer: cliente,
      items: [{ price: catalogo?.precios[clave ?? ''], quantity: 1 }],
      default_tax_rates: [catalogo?.iva],
      default_payment_method: tarjeta.id,
      metadata: { organizacion_id: organizacion },
      ...(diasGratis === null
        ? {}
        : {
            trial_period_days: diasGratis,
            trial_settings: { end_behavior: { missing_payment_method: 'cancel' } },
          }),
    });
  }

  beforeAll(async () => {
    // Una dirección que no es la de Estook: nunca se toca el aviso de la API de verdad.
    process.env['API_PUBLICA'] = `https://estook.com/comprobacion-${String(empezo)}`;
    base = await levantarBase();
    api = montarLaApi(base.bd, {
      correo,
      pagos: pagosDeStripe(CLAVE),
      ahora: () => new Date(ahoraS * 1000),
    });
    const para = 'comprobacion@correo-de-prueba.com';
    losDatos(
      await api.ejecutarDesde('10.7.0.1', null, 'pedir_codigo_de_registro', {
        nombre: 'Prueba',
        negocio: 'Comprobación de Stripe',
        correo: para,
        contrasena: 'una frase que me sé',
        aceptaCondiciones: true,
      }),
    );
    const codigo = correo.mandados.at(-1)?.asunto.match(/^(\d{6}) es tu código/)?.[1] ?? '';
    token = losDatos<{ token: string }>(
      await api.ejecutar(null, 'confirmar_registro', { correo: para, codigo }),
    ).token;
    organizacion =
      (
        await consulta<{ id: string }>(
          `select m.organizacion_id as id from estook.membresia m
             join estook.persona p on p.id = m.persona_id where p.correo = $1`,
          [para],
        )
      )[0]?.id ?? '';
  });

  afterAll(async () => {
    // Lo que se ha creado para la prueba, fuera. El reloj se lleva a su cliente.
    if (reloj !== '') {
      await stripe('DELETE', `/test_helpers/test_clocks/${reloj}`).catch(() => undefined);
    }
    if (aviso !== '') await stripe('DELETE', `/webhook_endpoints/${aviso}`).catch(() => undefined);
    if (portal !== '') {
      await stripe('POST', `/billing_portal/configurations/${portal}`, { active: false }).catch(
        () => undefined,
      );
    }
    await base.cerrar();
  });

  it('se crean los productos, los precios, el IVA y el aviso, y se abre la página de pago', async () => {
    const { url } = losDatos<{ url: string }>(
      await api.ejecutar(token, 'empezar_a_pagar', { plan: 'pro', intervalo: 'mes' }),
    );
    expect(url).toMatch(/^https:\/\/checkout\.stripe\.com\//);

    const [catalogo] = await consulta<{
      precios: Record<string, string>;
      iva: string;
      portal: string;
      aviso: string;
      aviso_secreto: string;
    }>(`select precios, iva, portal, aviso, aviso_secreto from plataforma.stripe`);
    if (catalogo === undefined) throw new Error('No se ha guardado el catálogo');
    ({ aviso, portal, aviso_secreto: secreto } = catalogo);

    for (const p of losPreciosDeEstook()) {
      const precio = await stripe('GET', `/prices/${catalogo.precios[p.clave] ?? ''}`);
      expect(precio, p.clave).toMatchObject({
        unit_amount: p.centimos,
        currency: 'eur',
        tax_behavior: 'exclusive',
        recurring: { interval: p.intervalo },
      });
    }
    expect(await stripe('GET', `/tax_rates/${catalogo.iva}`)).toMatchObject({
      percentage: 21,
      inclusive: false,
      country: 'ES',
    });
    const elAviso = await stripe<{ enabled_events: string[]; status: string }>(
      'GET',
      `/webhook_endpoints/${aviso}`,
    );
    expect(elAviso.status).toBe('enabled');
    expect([...elAviso.enabled_events].sort()).toEqual([...AVISOS_QUE_SE_PIDEN].sort());
  });

  it('también con días gratis y con un descuento', async () => {
    const pagos = pagosDeStripe(CLAVE);
    const cupon = await pagos?.prepararElCupon(50);
    expect(await pagos?.prepararElCupon(50)).toBe(cupon);
    expect(await stripe('GET', `/coupons/${cupon ?? ''}`)).toMatchObject({
      percent_off: 50,
      duration: 'once',
    });
    await base.bd.query(
      `update estook.suscripcion set dias_de_prueba = 14 where organizacion_id = $1`,
      [organizacion],
    );
    losDatos(await api.ejecutar(token, 'empezar_a_pagar', { plan: 'pro', intervalo: 'ano' }));
  });

  it('el alta con catorce días gratis abre la app sin cobrar', async () => {
    reloj = (
      await stripe<{ id: string }>('POST', '/test_helpers/test_clocks', {
        frozen_time: ahoraS,
        name: 'Comprobación de Estook',
      })
    ).id;
    cliente = (
      await stripe<{ id: string }>('POST', '/customers', {
        test_clock: reloj,
        email: 'comprobacion@example.com',
        name: 'Comprobación de Stripe',
        address: { line1: 'Calle Mayor 1', city: 'Madrid', postal_code: '28001', country: 'ES' },
        metadata: { organizacion_id: organizacion },
      })
    ).id;
    await base.bd.query(
      `update estook.suscripcion set stripe_cliente = $2, stripe_modo = 'prueba' where organizacion_id = $1`,
      [organizacion, cliente],
    );
    await comoSiPagaraEnSuPagina(14);
    await queLleguenLosAvisos();
    expect(await laFila()).toMatchObject({
      estado: 'prueba',
      plan: 'pro',
      intervalo: 'mes',
      locales_pagados: 1,
      tarjeta: 'Visa ···· 4242',
    });
    expect(await losCobros()).toEqual([]);
  });

  it('al acabar los días, cobra la cuota más IVA, y hay recibo', async () => {
    await adelantar(11 * DIA + UNA_HORA);
    expect(await queLleguenLosAvisos()).toContain('customer.subscription.trial_will_end');
    await alSiguienteCobro();
    expect((await laFila()).estado).toBe('activa');
    const [cobro] = await losCobros();
    expect(cobro).toMatchObject({ importe: conIva(centimos(PRO), 0.21), sin_iva: PRO });

    const factura = await stripe('GET', `/invoices/${cobro?.id ?? ''}`);
    expect(factura).toMatchObject({ status: 'paid', currency: 'eur' });
    expect(factura['number']).toEqual(expect.any(String));
    expect(factura['invoice_pdf']).toEqual(expect.stringContaining('https://'));
  });

  it('dos locales más cambian la cuota, y desde tres va el precio de grupo', async () => {
    losDatos(await api.ejecutar(token, 'crear_local', { nombre: 'Primero' }));
    losDatos(await api.ejecutar(token, 'crear_local', { nombre: 'Segundo' }));
    losDatos(await api.ejecutar(token, 'crear_local', { nombre: 'Tercero' }));
    const { locales_pagados: cuantos } = await laFila();
    const [{ n } = { n: 0 }] = await consulta<{ n: number }>(
      `select count(*)::int as n from estook.local where organizacion_id = $1 and activo`,
      [organizacion],
    );
    expect(cuantos).toBe(n);
    const [cuota] = await consulta<{ importe: number }>(
      `select importe from plataforma.cuota_de_stripe where organizacion_id = $1`,
      [organizacion],
    );
    expect(cuota?.importe).toBe(DE_GRUPO * n);
    await queLleguenLosAvisos();
    expect(await laFila()).toMatchObject({ estado: 'activa', locales_pagados: n });
  });

  it('una tarjeta rechazada deja la cuenta en impago, y al cobrar vuelve sola', async () => {
    await conLaTarjeta('pm_card_chargeCustomerFail');
    const avisos = await alSiguienteCobro();
    expect(avisos).toContain('invoice.payment_failed');
    expect((await laFila()).estado).toBe('impago');

    await conLaTarjeta('pm_card_visa');
    const { data } = await stripe<{ data: { id: string }[] }>('GET', '/invoices', {
      customer: cliente,
      status: 'open',
    });
    for (const factura of data) await stripe('POST', `/invoices/${factura.id}/pay`);
    await queLleguenLosAvisos();
    expect((await laFila()).estado).toBe('activa');
  });

  it('la Pausa y volver de ella', async () => {
    losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pausa', intervalo: 'mes' }));
    await queLleguenLosAvisos();
    expect(await laFila()).toMatchObject({ estado: 'activa', plan: 'pausa' });
    expect(elFallo(await api.ejecutar(token, 'crear_local', { nombre: 'En pausa' }))).toBe(
      'cuenta_en_solo_lectura',
    );
    losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pro', intervalo: 'mes' }));
    await queLleguenLosAvisos();
    expect(await laFila()).toMatchObject({ estado: 'activa', plan: 'pro' });
  });

  it('de mensual a anual se cobra al momento', async () => {
    const antes = (await losCobros()).length;
    losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pro', intervalo: 'ano' }));
    await queLleguenLosAvisos();
    expect(await laFila()).toMatchObject({ estado: 'activa', plan: 'pro', intervalo: 'ano' });
    expect((await losCobros()).length).toBe(antes + 1);
    losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pro', intervalo: 'mes' }));
    await queLleguenLosAvisos();
  });

  it('una devolución se resta de lo cobrado', async () => {
    const [primero] = await losCobros();
    const { data } = await stripe<{ data: { payment: { payment_intent?: string } }[] }>(
      'GET',
      '/invoice_payments',
      { invoice: primero?.id },
    );
    await stripe('POST', '/refunds', { payment_intent: data[0]?.payment.payment_intent });
    await queLleguenLosAvisos();
    const [{ total } = { total: 0 }] = await consulta<{ total: number }>(
      `select coalesce(sum(importe), 0)::int as total from plataforma.devolucion where organizacion_id = $1`,
      [organizacion],
    );
    expect(total).toBe(primero?.importe);
  });

  it('el portal de la tarjeta y los recibos se abre', async () => {
    const { url } = losDatos<{ url: string }>(await api.ejecutar(token, 'abrir_el_portal', {}));
    expect(url).toMatch(/^https:\/\/billing\.stripe\.com\//);
  });

  it('cancelar, arrepentirse, cancelar otra vez y llegar al final', async () => {
    losDatos(await api.ejecutar(token, 'cancelar_la_suscripcion', {}));
    expect((await laFila()).cancela_al_acabar).toBe(true);
    losDatos(await api.ejecutar(token, 'reanudar_la_suscripcion', {}));
    expect((await laFila()).cancela_al_acabar).toBe(false);
    losDatos(await api.ejecutar(token, 'cancelar_la_suscripcion', {}));
    const avisos = await alSiguienteCobro();
    expect(avisos).toContain('customer.subscription.deleted');
    expect((await laFila()).estado).toBe('solo_lectura');
  });

  it('quien se fue vuelve a contratar, sin días gratis otra vez', async () => {
    losDatos(await api.ejecutar(token, 'empezar_a_pagar', { plan: 'pro', intervalo: 'mes' }));
    await comoSiPagaraEnSuPagina(null);
    await queLleguenLosAvisos();
    expect(await laFila()).toMatchObject({ estado: 'activa', plan: 'pro' });
  });
});
