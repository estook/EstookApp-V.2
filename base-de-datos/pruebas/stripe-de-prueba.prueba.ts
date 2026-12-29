import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { centimos, conIva, porFraccion } from '@estook/dominio';
import { losPreciosDeEstook } from '../../servidor/aplicacion/pago.ts';
import { AVISOS_QUE_SE_PIDEN, pagosDeStripe } from '../../servidor/infraestructura/stripe.ts';
import { elFallo, losDatos } from './despachador.ts';
import { CLAVE, DIA, HAY_CLAVE, PRO, UNA_HORA, stripe, unaVuelta } from './stripe-de-prueba.ts';

/**
 * **Estook contra el Stripe de prueba de verdad** (0222): alta con días gratis, cobro, más locales,
 * tarjeta rechazada, Pausa, baja, vuelta, devolución y recibo. Subir y bajar, en
 * `stripe-de-prueba-sube-y-baja.prueba.ts`, que va a la vez.
 *
 * Se lanza a mano, con `.\\estook.cmd stripe:probar`: sin su clave se salta, así que en GitHub no corre.
 * El tiempo lo mueve el reloj de pruebas de Stripe. Lo único que no se hace aquí es teclear la tarjeta
 * en la página de Stripe: la suscripción se crea con los mismos datos que manda esa página.
 */
const DE_GRUPO = porFraccion(centimos(PRO), 0.95);

vi.setConfig({ testTimeout: 240_000, hookTimeout: 240_000 });

describe.skipIf(!HAY_CLAVE)('Estook y el Stripe de prueba', () => {
  const v = unaVuelta('meses');
  beforeAll(v.montar);
  afterAll(v.quitar);

  it('se crean los productos, los precios, el IVA y el aviso, y se abre la página de pago', async () => {
    const { url } = losDatos<{ url: string }>(
      await v.ejecutar('empezar_a_pagar', { plan: 'pro', intervalo: 'mes' }),
    );
    expect(url).toMatch(/^https:\/\/checkout\.stripe\.com\//);

    const catalogo = await v.apuntarElCatalogo();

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
      `/webhook_endpoints/${v.aviso}`,
    );
    expect(elAviso.status).toBe('enabled');
    expect([...elAviso.enabled_events].sort()).toEqual([...AVISOS_QUE_SE_PIDEN].sort());
  });

  it('también con días gratis y con un descuento', async () => {
    const pagos = pagosDeStripe(CLAVE);
    const cupon = await pagos?.prepararElCupon({ porcentaje: 50, dura: 'una_vez' });
    expect(await pagos?.prepararElCupon({ porcentaje: 50, dura: 'una_vez' })).toBe(cupon);
    expect(await stripe('GET', `/coupons/${cupon ?? ''}`)).toMatchObject({
      percent_off: 50,
      duration: 'once',
    });
    await v.consulta(
      `update estook.suscripcion set dias_de_prueba = 14 where organizacion_id = $1`,
      [v.organizacion],
    );
    losDatos(await v.ejecutar('empezar_a_pagar', { plan: 'pro', intervalo: 'ano' }));
  });

  it('el alta con catorce días gratis abre la app sin cobrar', async () => {
    await v.abrirElReloj();
    await v.comoSiPagaraEnSuPagina(14);
    await v.queLleguenLosAvisos();
    expect(await v.laFila()).toMatchObject({
      estado: 'prueba',
      plan: 'pro',
      intervalo: 'mes',
      locales_pagados: 1,
      tarjeta: 'Visa ···· 4242',
    });
    expect(await v.losCobros()).toEqual([]);
  });

  it('al acabar los días, cobra la cuota más IVA, y hay recibo', async () => {
    await v.adelantar(11 * DIA + UNA_HORA);
    expect(await v.queLleguenLosAvisos()).toContain('customer.subscription.trial_will_end');
    await v.alSiguienteCobro();
    expect((await v.laFila()).estado).toBe('activa');
    const [cobro] = await v.losCobros();
    expect(cobro).toMatchObject({ importe: conIva(centimos(PRO), 0.21), sin_iva: PRO });

    const factura = await stripe('GET', `/invoices/${cobro?.id ?? ''}`);
    expect(factura).toMatchObject({ status: 'paid', currency: 'eur' });
    expect(factura['number']).toEqual(expect.any(String));
    expect(factura['invoice_pdf']).toEqual(expect.stringContaining('https://'));
  });

  it('dos locales más cambian la cuota, y desde tres va el precio de grupo', async () => {
    losDatos(await v.ejecutar('crear_local', { nombre: 'Primero' }));
    losDatos(await v.ejecutar('crear_local', { nombre: 'Segundo' }));
    losDatos(await v.ejecutar('crear_local', { nombre: 'Tercero' }));
    const { locales_pagados: cuantos } = await v.laFila();
    const [{ n } = { n: 0 }] = await v.consulta<{ n: number }>(
      `select count(*)::int as n from estook.local where organizacion_id = $1 and activo`,
      [v.organizacion],
    );
    expect(cuantos).toBe(n);
    const [cuota] = await v.consulta<{ importe: number }>(
      `select importe from plataforma.cuota_de_stripe where organizacion_id = $1`,
      [v.organizacion],
    );
    expect(cuota?.importe).toBe(DE_GRUPO * n);
    await v.queLleguenLosAvisos();
    expect(await v.laFila()).toMatchObject({ estado: 'activa', locales_pagados: n });
  });

  it('una tarjeta rechazada deja la cuenta en impago, y al cobrar vuelve sola', async () => {
    await v.conLaTarjeta('pm_card_chargeCustomerFail');
    const avisos = await v.alSiguienteCobro();
    expect(avisos).toContain('invoice.payment_failed');
    expect((await v.laFila()).estado).toBe('impago');

    await v.conLaTarjeta('pm_card_visa');
    const { data } = await stripe<{ data: { id: string }[] }>('GET', '/invoices', {
      customer: v.cliente,
      status: 'open',
    });
    for (const factura of data) await stripe('POST', `/invoices/${factura.id}/pay`);
    await v.queLleguenLosAvisos();
    expect((await v.laFila()).estado).toBe('activa');
  });

  it('la Pausa empieza al acabar lo pagado, y se vuelve de ella cuando se quiere', async () => {
    losDatos(await v.ejecutar('cambiar_de_plan', { plan: 'pausa', intervalo: 'mes' }));
    await v.queLleguenLosAvisos();
    expect(await v.laFila()).toMatchObject({ estado: 'activa', plan: 'pro' });
    await v.alSiguienteCobro();
    expect(await v.laFila()).toMatchObject({ estado: 'activa', plan: 'pausa' });
    expect(elFallo(await v.ejecutar('crear_local', { nombre: 'En pausa' }))).toBe(
      'cuenta_en_solo_lectura',
    );
    losDatos(await v.ejecutar('cambiar_de_plan', { plan: 'pro', intervalo: 'mes' }));
    await v.queLleguenLosAvisos();
    expect(await v.laFila()).toMatchObject({ estado: 'activa', plan: 'pro' });
  });

  it('una devolución se resta de lo cobrado', async () => {
    const [primero] = await v.losCobros();
    const { data } = await stripe<{ data: { payment: { payment_intent?: string } }[] }>(
      'GET',
      '/invoice_payments',
      { invoice: primero?.id },
    );
    await stripe('POST', '/refunds', { payment_intent: data[0]?.payment.payment_intent });
    await v.queLleguenLosAvisos();
    const [{ total } = { total: 0 }] = await v.consulta<{ total: number }>(
      `select coalesce(sum(importe), 0)::int as total from plataforma.devolucion where organizacion_id = $1`,
      [v.organizacion],
    );
    expect(total).toBe(primero?.importe);
  });

  it('el portal de la tarjeta y los recibos se abre', async () => {
    const { url } = losDatos<{ url: string }>(await v.ejecutar('abrir_el_portal', {}));
    expect(url).toMatch(/^https:\/\/billing\.stripe\.com\//);
  });

  it('cancelar, arrepentirse, cancelar otra vez y llegar al final', async () => {
    losDatos(await v.ejecutar('cancelar_la_suscripcion', {}));
    expect((await v.laFila()).cancela_al_acabar).toBe(true);
    losDatos(await v.ejecutar('reanudar_la_suscripcion', {}));
    expect((await v.laFila()).cancela_al_acabar).toBe(false);
    losDatos(await v.ejecutar('cancelar_la_suscripcion', {}));
    const avisos = await v.alSiguienteCobro();
    expect(avisos).toContain('customer.subscription.deleted');
    expect((await v.laFila()).estado).toBe('solo_lectura');
  });

  it('quien se fue vuelve a contratar, sin días gratis otra vez', async () => {
    losDatos(await v.ejecutar('empezar_a_pagar', { plan: 'pro', intervalo: 'mes' }));
    await v.comoSiPagaraEnSuPagina(null);
    await v.queLleguenLosAvisos();
    expect(await v.laFila()).toMatchObject({ estado: 'activa', plan: 'pro' });
  });
});
