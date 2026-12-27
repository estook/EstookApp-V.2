import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PLANES, centimos, conIva } from '@estook/dominio';
import { elFallo, losDatos } from './despachador.ts';
import { HAY_CLAVE, stripe, unaVuelta } from './stripe-de-prueba.ts';

/**
 * **Subir y bajar, contra el Stripe de prueba de verdad** (0223, 0227). Subir entra hoy y cobra hoy; bajar
 * lo guarda Stripe para el día en que acaba lo pagado, y ese día lo hace él. La pantalla enseña antes **la
 * misma cifra** que después se cobra, y al final de todo no ha sobrado ni un céntimo de saldo.
 */
vi.setConfig({ testTimeout: 240_000, hookTimeout: 240_000 });

const PRO = PLANES.find((p) => p.codigo === 'pro');
const AL_ANO = PRO?.alAnoPorLocal ?? 0;
const AL_MES = PRO?.alMesPorLocal ?? 0;
const conSuIva = (importe: number) => conIva(centimos(importe), 0.21);

interface Cuanto {
  cuando: 'hoy' | 'al_acabar';
  hoy: number;
  siguiente: { importe: number; dia: string | null } | null;
  quita: string | null;
  momento: number;
}
interface LoMio {
  plan: string;
  intervalo: string;
  locales: number;
  cancelaAlAcabar: boolean;
  periodoHasta: string;
  pide: { plan: string; intervalo: string; locales: number; el: string } | null;
}

/** Lo que hace la pantalla: enseñarlo, confirmarlo y ver que se cobra eso mismo. */
function laPantalla(v: ReturnType<typeof unaVuelta>) {
  const cuanto = async (que: Record<string, string>) => {
    const costaria = losDatos<Cuanto | null>(await v.consultar('cuanto_se_cobra', que));
    if (costaria === null) throw new Error('No ha dicho cuánto se cobra');
    return costaria;
  };
  const losNuevos = async (hacer: () => Promise<unknown>) => {
    const antes = new Set((await v.losCobros()).map((c) => c.id));
    await hacer();
    await v.queLleguenLosAvisos();
    return (await v.losCobros()).filter((c) => !antes.has(c.id)).map((c) => c.importe);
  };
  return {
    cuanto,
    losNuevos,
    laMia: async () => losDatos<LoMio>(await v.consultar('mi_suscripcion')),
    async cambiarA(plan: string, intervalo: 'mes' | 'ano'): Promise<Cuanto> {
      const visto = await cuanto({ que: 'plan', plan, intervalo });
      const nuevos = await losNuevos(async () =>
        losDatos(await v.ejecutar('cambiar_de_plan', { plan, intervalo, momento: visto.momento })),
      );
      expect(nuevos).toEqual(visto.hoy === 0 ? [] : [visto.hoy]);
      return visto;
    },
    async empezar(intervalo: 'mes' | 'ano' = 'mes') {
      losDatos(await v.ejecutar('empezar_a_pagar', { plan: 'pro', intervalo: 'mes' }));
      await v.apuntarElCatalogo();
      await v.abrirElReloj();
      await v.comoSiPagaraEnSuPagina(null, intervalo);
      await v.queLleguenLosAvisos();
      expect(await v.laFila()).toMatchObject({ estado: 'activa', plan: 'pro', intervalo });
      expect(await v.losCobros()).toHaveLength(1);
    },
    async sinSaldo() {
      const { balance } = await stripe<{ balance: number }>('GET', `/customers/${v.cliente}`);
      expect(balance).toBe(0);
    },
  };
}

describe.skipIf(!HAY_CLAVE)('subir de plan, con el Stripe de prueba', () => {
  const v = unaVuelta('subir');
  const p = laPantalla(v);
  beforeAll(v.montar);
  afterAll(v.quitar);

  it('empieza pagando por meses, y ya se le ha cobrado el primero', () => p.empezar());

  it('pide la Pausa y se arrepiente subiendo: la subida cobra hoy y quita la Pausa pedida', async () => {
    const pausa = await p.cambiarA('pausa', 'mes');
    expect(pausa).toMatchObject({ cuando: 'al_acabar', hoy: 0 });
    expect(await p.laMia()).toMatchObject({ plan: 'pro', pide: { plan: 'pausa' } });

    const visto = await p.cambiarA('pro', 'ano');
    expect(visto).toMatchObject({ cuando: 'hoy', quita: 'lo_pedido' });
    expect(visto.hoy).toBeGreaterThan(conSuIva(AL_ANO) * 0.9);
    expect(visto.hoy).toBeLessThan(conSuIva(AL_ANO));
    expect(await p.laMia()).toMatchObject({ plan: 'pro', intervalo: 'ano', pide: null });
  });

  it('un local más pagando por años se cobra al momento', async () => {
    const visto = await p.cuanto({ que: 'un_local_mas' });
    expect(visto.hoy).toBe(conSuIva(AL_ANO));
    const nuevos = await p.losNuevos(async () =>
      losDatos(await v.ejecutar('crear_local', { nombre: 'Segundo' })),
    );
    expect(nuevos).toEqual([visto.hoy]);
    expect((await v.laFila()).locales_pagados).toBe(2);
  });

  it('un local más con una bajada pedida: cobra hoy, y la bajada sigue con los tres', async () => {
    await p.cambiarA('pro', 'mes');
    const visto = await p.cuanto({ que: 'un_local_mas' });
    const nuevos = await p.losNuevos(async () =>
      losDatos(await v.ejecutar('crear_local', { nombre: 'Tercero' })),
    );
    expect(nuevos).toEqual([visto.hoy]);
    expect(await p.laMia()).toMatchObject({
      intervalo: 'ano',
      locales: 3,
      pide: { intervalo: 'mes', locales: 3 },
    });
  });

  it('con la bajada pedida y la tarjeta que falla: no se crea el local y la bajada sigue', async () => {
    await v.conLaTarjeta('pm_card_chargeCustomerFail');
    const nuevos = await p.losNuevos(async () => {
      expect(elFallo(await v.ejecutar('crear_local', { nombre: 'Cuarto' }))).toBe('pago_no_pasa');
    });
    expect(nuevos).toEqual([]);
    expect(await p.laMia()).toMatchObject({ locales: 3, pide: { intervalo: 'mes', locales: 3 } });
    losDatos(await v.ejecutar('quitar_el_cambio_pedido', {}));
    expect((await p.laMia()).pide).toBeNull();
  });

  it('si el banco no aprueba el pago, no cambia nada; al pagar la factura, el local ya está pagado', async () => {
    // Dos veces: el segundo intento anula la factura del primero, y nunca se pagan las dos.
    const sinPasar = await p.losNuevos(async () => {
      for (let vez = 0; vez < 2; vez += 1) {
        expect(elFallo(await v.ejecutar('crear_local', { nombre: 'Cuarto' }))).toBe('pago_no_pasa');
      }
    });
    expect(sinPasar).toEqual([]);
    expect(await v.laFila()).toMatchObject({ estado: 'activa', locales_pagados: 3 });

    // Lo que hace en «Tarjeta y facturas»: pagar la factura pendiente con otra tarjeta.
    await v.conLaTarjeta('pm_card_visa');
    const abiertas = () =>
      stripe<{ data: { id: string }[] }>('GET', '/invoices', {
        customer: v.cliente,
        status: 'open',
      });
    const { data } = await abiertas();
    expect(data).toHaveLength(1);
    await stripe('POST', `/invoices/${data[0]?.id ?? ''}/pay`);
    await v.queLleguenLosAvisos();
    expect(await v.laFila()).toMatchObject({ estado: 'activa', locales_pagados: 4 });
    expect(
      await p.losNuevos(async () =>
        losDatos(await v.ejecutar('crear_local', { nombre: 'Cuarto' })),
      ),
    ).toEqual([]);

    // Y si en vez de pagarla pide una bajada, la factura que esperaba se anula.
    await v.conLaTarjeta('pm_card_chargeCustomerFail');
    expect(elFallo(await v.ejecutar('crear_local', { nombre: 'Quinto' }))).toBe('pago_no_pasa');
    losDatos(await v.ejecutar('cambiar_de_plan', { plan: 'pro', intervalo: 'mes' }));
    expect((await abiertas()).data).toEqual([]);
    expect(await p.laMia()).toMatchObject({ locales: 4, pide: { intervalo: 'mes', locales: 4 } });
    await p.sinSaldo();
  });
});

describe.skipIf(!HAY_CLAVE)('bajar de plan, con el Stripe de prueba', () => {
  const v = unaVuelta('bajar');
  const p = laPantalla(v);
  beforeAll(v.montar);
  afterAll(v.quitar);

  it('empieza pagando por años', () => p.empezar('ano'));

  it('de año a mes: hoy no se cobra, se ve el día, y se puede quitar', async () => {
    const visto = await p.cambiarA('pro', 'mes');
    const mia = await p.laMia();
    expect(visto).toMatchObject({ cuando: 'al_acabar', hoy: 0 });
    expect(mia).toMatchObject({
      intervalo: 'ano',
      pide: { intervalo: 'mes', el: mia.periodoHasta },
    });
    losDatos(await v.ejecutar('quitar_el_cambio_pedido', {}));
    await v.queLleguenLosAvisos();
    expect((await p.laMia()).pide).toBeNull();
  });

  it('la baja quita la bajada pedida, y pedir la bajada quita la baja', async () => {
    await p.cambiarA('pro', 'mes');
    losDatos(await v.ejecutar('cancelar_la_suscripcion', {}));
    expect(await p.laMia()).toMatchObject({ cancelaAlAcabar: true, pide: null });
    expect((await p.cambiarA('pro', 'mes')).quita).toBe('la_baja');
    expect(await p.laMia()).toMatchObject({ cancelaAlAcabar: false, pide: { intervalo: 'mes' } });
  });

  it('el día que acaba el año entra sola: se cobra un mes, y no ha sobrado nada', async () => {
    expect(await p.losNuevos(() => v.alSiguienteCobro())).toEqual([conSuIva(AL_MES)]);
    expect(await p.laMia()).toMatchObject({ plan: 'pro', intervalo: 'mes', pide: null });
    await p.sinSaldo();
    // Recién entrada, cancelar y seguir funciona igual.
    losDatos(await v.ejecutar('cancelar_la_suscripcion', {}));
    losDatos(await v.ejecutar('reanudar_la_suscripcion', {}));
    expect(await p.laMia()).toMatchObject({ cancelaAlAcabar: false });
  });

  it('la tarjeta que falla el día de la bajada: queda en impago con el plan nuevo', async () => {
    await p.cambiarA('pausa', 'mes');
    await v.conLaTarjeta('pm_card_chargeCustomerFail');
    await v.alSiguienteCobro();
    expect(await v.laFila()).toMatchObject({ estado: 'impago', plan: 'pausa' });
  });
});
