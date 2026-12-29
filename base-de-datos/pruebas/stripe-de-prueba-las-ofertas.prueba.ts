import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PLANES, centimos, conIva, conSuDescuento, type EscalonDeOferta } from '@estook/dominio';
import { elFallo, losDatos } from './despachador.ts';
import { DIA, HAY_CLAVE, UNA_HORA, laPantalla, stripe, unaVuelta } from './stripe-de-prueba.ts';

/**
 * **Las ofertas, contra el Stripe de prueba de verdad** (0245, 0247). Lo que la 0245 dejó por verificar:
 *
 *   · el descuento escalonado no se pisa con la bajada de plan, que también usa el calendario (0229)
 *   · subir cobra con el descuento de este mes, y si el banco no aprueba, no cambia nada
 *   · con días gratis, los meses cuentan desde el primer cobro
 */
vi.setConfig({ testTimeout: 240_000, hookTimeout: 240_000 });

const alMes = (plan: 'gestion' | 'pro') =>
  PLANES.find((p) => p.codigo === plan)?.alMesPorLocal ?? 0;
/** Un mes de un plan con ese descuento, con su IVA: lo que se cobra. */
const unMes = (plan: 'gestion' | 'pro', menos: number) =>
  conIva(centimos(conSuDescuento(alMes(plan), menos)), 0.21);
const FACTURA = { nif: '12345678Z', nombre: 'Prueba', direccion: 'Calle Mayor 1, Madrid' };

async function conUnCodigo(
  v: ReturnType<typeof unaVuelta>,
  tipo: string,
  escalones: readonly EscalonDeOferta[],
) {
  const [vendedor] = await v.consulta<{ id: string }>(
    `insert into plataforma.vendedor (nombre) values ('Prueba') returning id`,
  );
  await v.consulta(
    `insert into plataforma.codigo_de_vendedor (vendedor_id, codigo, tipo, escalones)
     values ($1, 'PRUEBA', $2, $3::text::jsonb)`,
    [vendedor?.id, tipo, JSON.stringify(escalones)],
  );
  losDatos(await v.ejecutar('poner_mi_codigo', { codigo: 'PRUEBA' }));
}
const puesto = async (v: ReturnType<typeof unaVuelta>) => {
  const { stripe_suscripcion: id } = await v.laFila();
  const s = await stripe<{ discounts: { source: { coupon: string } }[] }>(
    'GET',
    `/subscriptions/${id ?? ''}`,
    { expand: ['discounts'] },
  );
  return s.discounts.map((d) => d.source.coupon);
};

describe.skipIf(!HAY_CLAVE)('un escalonado que sube y baja de plan', () => {
  const v = unaVuelta('escalonado');
  const p = laPantalla(v);
  beforeAll(v.montar);
  afterAll(v.quitar);

  it('el primer mes, el primer escalón, y ya lleva puesto el del segundo', async () => {
    await conUnCodigo(v, 'escalonado', [
      { meses: 1, menos: { gestion: 50, esencial: 50, pro: 50, pay: 50 } },
      { meses: 2, menos: { gestion: 30, esencial: 20, pro: 20, pay: 20 } },
      { meses: 1, menos: { gestion: 12.5, esencial: 10, pro: 10, pay: 10 } },
    ]);
    await p.empezar('mes', 'gestion', 'estook-rebaja-50-1');
    expect((await v.losCobros()).map((c) => c.importe)).toEqual([unMes('gestion', 50)]);
    expect(await puesto(v)).toEqual(['estook-rebaja-30-siempre']);
  });

  it('sube a mitad de mes: se cobra con el descuento de este mes, y lo que se enseñó', async () => {
    await v.adelantar(10 * DIA);
    const visto = await p.cambiarA('pro', 'mes', FACTURA);
    // Lo que queda del mes: Pro con su 50 % menos lo pagado de Gestión, que también llevaba el 50 %.
    const entero = unMes('pro', 50) - unMes('gestion', 50);
    expect(visto.hoy).toBeGreaterThan(entero * 0.55);
    expect(visto.hoy).toBeLessThan(entero * 0.75);
    expect(visto.siguiente?.importe).toBe(unMes('pro', 20));
    expect(await puesto(v)).toEqual(['estook-rebaja-20-siempre']);
  });

  it('el segundo mes, el segundo escalón; pide bajar, y entra el tercero con su descuento', async () => {
    expect(await p.losNuevos(() => v.alSiguienteCobro())).toEqual([unMes('pro', 20)]);
    const visto = await p.cambiarA('gestion', 'mes');
    expect(visto).toMatchObject({
      cuando: 'al_acabar',
      hoy: 0,
      siguiente: { importe: unMes('gestion', 30) },
    });
    expect(await p.losNuevos(() => v.alSiguienteCobro())).toEqual([unMes('gestion', 30)]);
    expect((await v.laFila()).plan).toBe('gestion');
  });

  it('recién entrada la bajada, los escalones siguen; y al acabar, el precio normal', async () => {
    expect(await puesto(v)).toEqual(['estook-rebaja-12_5-siempre']);
    expect(await p.losNuevos(() => v.alSiguienteCobro())).toEqual([unMes('gestion', 12.5)]);
    expect(await puesto(v)).toEqual([]);
    expect(await p.losNuevos(() => v.alSiguienteCobro())).toEqual([unMes('gestion', 0)]);
    await p.sinSaldo();
  });
});

describe.skipIf(!HAY_CLAVE)('un descuento fijo con días gratis, y el banco que no aprueba', () => {
  const v = unaVuelta('con-dias');
  const p = laPantalla(v);
  beforeAll(v.montar);
  afterAll(v.quitar);

  it('en los días gratis no se gasta: se pone al volver, para el primer cobro', async () => {
    await conUnCodigo(v, 'fijo', [
      { meses: 2, menos: { gestion: 20, esencial: 20, pro: 20, pay: 20 } },
    ]);
    await v.consulta(
      `update estook.suscripcion set dias_de_prueba = 10 where organizacion_id = $1`,
      [v.organizacion],
    );
    losDatos(await v.ejecutar('empezar_a_pagar', { plan: 'gestion', intervalo: 'mes' }));
    await v.apuntarElCatalogo();
    await v.abrirElReloj();
    await v.comoSiPagaraEnSuPagina(10, 'mes', 'gestion');
    await v.queLleguenLosAvisos();
    expect(await v.laFila()).toMatchObject({ estado: 'prueba', plan: 'gestion' });
    expect(await puesto(v)).toEqual(['estook-rebaja-20-siempre']);
    expect(await p.losNuevos(() => v.alSiguienteCobro())).toEqual([unMes('gestion', 20)]);
  });

  it('una subida que el banco no aprueba no cambia nada, y al pagarla entra con su descuento', async () => {
    await v.adelantar(5 * DIA);
    await v.conLaTarjeta('pm_card_chargeCustomerFail');
    expect(
      elFallo(
        await v.ejecutar('cambiar_de_plan', { plan: 'pro', intervalo: 'mes', factura: FACTURA }),
      ),
    ).toBe('pago_no_pasa');
    await v.queLleguenLosAvisos();
    expect((await v.laFila()).plan).toBe('gestion');
    // La factura sigue esperando: poner el descuento al día la habría anulado.
    const { data } = await stripe<{ data: { id: string }[] }>('GET', '/invoices', {
      customer: v.cliente,
      status: 'open',
    });
    expect(data).toHaveLength(1);
    await v.conLaTarjeta('pm_card_visa');
    await stripe('POST', `/invoices/${data[0]?.id ?? ''}/pay`);
    await v.adelantar(UNA_HORA);
    await v.queLleguenLosAvisos();
    expect((await v.laFila()).plan).toBe('pro');
    expect(await puesto(v)).toEqual(['estook-rebaja-20-siempre']);
    // El segundo mes, rebajado; el tercero, ya no.
    expect(await p.losNuevos(() => v.alSiguienteCobro())).toEqual([unMes('pro', 20)]);
    expect(await p.losNuevos(() => v.alSiguienteCobro())).toEqual([unMes('pro', 0)]);
    await p.sinSaldo();
  });
});
