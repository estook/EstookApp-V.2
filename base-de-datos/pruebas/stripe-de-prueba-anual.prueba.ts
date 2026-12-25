import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PLANES, centimos, conIva } from '@estook/dominio';
import { elFallo, losDatos } from './despachador.ts';
import { HAY_CLAVE, stripe, unaVuelta } from './stripe-de-prueba.ts';

/**
 * **Lo anual, contra el Stripe de prueba de verdad** (0223): a anual se cobra al momento, un local más
 * también, lo que sobra al volver a mensual queda a favor, la Pausa y volver de ella, y qué pasa si el
 * banco no lo aprueba. La pantalla enseña antes **la misma cifra** que después cobra Stripe.
 */
vi.setConfig({ testTimeout: 240_000, hookTimeout: 240_000 });

const AL_ANO = PLANES.find((p) => p.codigo === 'pro')?.alAnoPorLocal ?? 0;
const conSuIva = (importe: number) => conIva(centimos(importe), 0.21);

interface Cuanto {
  hoy: number;
  siguiente: { importe: number; dia: string | null } | null;
  aFavor: number;
  momento: number;
}

describe.skipIf(!HAY_CLAVE)('pagar Estook por años, con el Stripe de prueba', () => {
  const v = unaVuelta('anual');
  beforeAll(v.montar);
  afterAll(v.quitar);

  const cuanto = async (que: Record<string, string>) => {
    const costaria = losDatos<Cuanto | null>(await v.consultar('cuanto_se_cobra', que));
    if (costaria === null) throw new Error('No ha dicho cuánto se cobra');
    return costaria;
  };
  const elSaldo = async () =>
    losDatos<{ aFavor: number }>(await v.consultar('mi_saldo_a_favor')).aFavor;
  /** Enseñarlo, confirmarlo y ver que se cobra eso mismo. Devuelve lo enseñado. */
  async function cambiarA(plan: string, intervalo: 'mes' | 'ano'): Promise<Cuanto> {
    const antes = await v.losCobros();
    const visto = await cuanto({ que: 'plan', plan, intervalo });
    losDatos(await v.ejecutar('cambiar_de_plan', { plan, intervalo, momento: visto.momento }));
    await v.queLleguenLosAvisos();
    const nuevos = (await v.losCobros()).filter((c) => !antes.some((a) => a.id === c.id));
    expect(nuevos.map((c) => c.importe)).toEqual(visto.hoy === 0 ? [] : [visto.hoy]);
    return visto;
  }

  it('empieza pagando por meses, y ya se le ha cobrado el primero', async () => {
    losDatos(await v.ejecutar('empezar_a_pagar', { plan: 'pro', intervalo: 'mes' }));
    await v.apuntarElCatalogo();
    await v.abrirElReloj();
    await v.comoSiPagaraEnSuPagina(null);
    await v.queLleguenLosAvisos();
    expect(await v.laFila()).toMatchObject({ estado: 'activa', plan: 'pro', intervalo: 'mes' });
    expect(await v.losCobros()).toHaveLength(1);
  });

  it('de mensual a anual cobra al momento lo que se ha enseñado', async () => {
    const visto = await cambiarA('pro', 'ano');
    expect(visto.hoy).toBeGreaterThan(conSuIva(AL_ANO) * 0.9);
    expect(visto.hoy).toBeLessThan(conSuIva(AL_ANO));
    expect(await v.laFila()).toMatchObject({ estado: 'activa', intervalo: 'ano' });
  });

  it('un local más pagando por años se cobra al momento', async () => {
    const antes = (await v.losCobros()).length;
    const visto = await cuanto({ que: 'un_local_mas' });
    expect(visto.hoy).toBe(conSuIva(AL_ANO));
    losDatos(await v.ejecutar('crear_local', { nombre: 'Segundo' }));
    await v.queLleguenLosAvisos();
    const cobros = await v.losCobros();
    expect(cobros).toHaveLength(antes + 1);
    expect(cobros.map((c) => c.importe)).toContain(visto.hoy);
    expect((await v.laFila()).locales_pagados).toBe(2);
  });

  it('si el banco no aprueba el pago, no se crea el local ni cambia nada; al pagarlo, ya está pagado', async () => {
    await v.conLaTarjeta('pm_card_chargeCustomerFail');
    const antes = (await v.losCobros()).length;
    // Dos veces: el segundo intento anula la factura del primero, y nunca se pagan las dos.
    for (let vez = 0; vez < 2; vez += 1) {
      expect(elFallo(await v.ejecutar('crear_local', { nombre: 'Tercero' }))).toBe('pago_no_pasa');
    }
    await v.queLleguenLosAvisos();
    expect(await v.laFila()).toMatchObject({ estado: 'activa', locales_pagados: 2 });
    expect(await v.losCobros()).toHaveLength(antes);

    // Lo que hace en «Tarjeta y facturas»: pagar la factura pendiente con otra tarjeta.
    await v.conLaTarjeta('pm_card_visa');
    const { data } = await stripe<{ data: { id: string }[] }>('GET', '/invoices', {
      customer: v.cliente,
      status: 'open',
    });
    expect(data).toHaveLength(1);
    await stripe('POST', `/invoices/${data[0]?.id ?? ''}/pay`);
    await v.queLleguenLosAvisos();
    expect(await v.laFila()).toMatchObject({ estado: 'activa', locales_pagados: 3 });
    const cobrados = (await v.losCobros()).length;
    losDatos(await v.ejecutar('crear_local', { nombre: 'Tercero' }));
    await v.queLleguenLosAvisos();
    expect(await v.losCobros()).toHaveLength(cobrados);
  });

  it('la Pausa y volver de ella: lo del año que no se usa queda a favor, y se gasta al volver', async () => {
    const pausa = await cambiarA('pausa', 'mes');
    expect(pausa.hoy).toBe(0);
    expect(pausa.aFavor).toBeGreaterThan(0);
    expect(await elSaldo()).toBe(pausa.aFavor);
    const volver = await cambiarA('pro', 'ano');
    expect(volver.hoy).toBeLessThan(conSuIva(AL_ANO));
    expect(await v.laFila()).toMatchObject({ plan: 'pro', intervalo: 'ano' });
  });

  it('de anual a mensual no se cobra nada, y la cuota siguiente sale de lo que hay a favor', async () => {
    const visto = await cambiarA('pro', 'mes');
    expect(visto.hoy).toBe(0);
    expect(await elSaldo()).toBe(visto.aFavor);
    const antes = (await v.losCobros()).length;
    await v.alSiguienteCobro();
    expect(await v.laFila()).toMatchObject({ estado: 'activa', intervalo: 'mes' });
    expect(await v.losCobros()).toHaveLength(antes);
    expect(await elSaldo()).toBeLessThan(visto.aFavor);
  });
});
