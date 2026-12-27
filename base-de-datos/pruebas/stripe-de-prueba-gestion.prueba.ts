import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PLANES, centimos, conIva } from '@estook/dominio';
import { elFallo, losDatos } from './despachador.ts';
import { HAY_CLAVE, laPantalla, stripe, unaVuelta } from './stripe-de-prueba.ts';

/**
 * **El plan de gestión, contra el Stripe de prueba de verdad** (0232): se contrata sin NIF, se pasa a Pro
 * poniéndolo y pagando hoy la diferencia, y se vuelve al acabar lo pagado, sin saldo y sin perder nada.
 */
vi.setConfig({ testTimeout: 240_000, hookTimeout: 240_000 });

const precioDe = (plan: string) => PLANES.find((p) => p.codigo === plan)?.alMesPorLocal ?? 0;
const conSuIva = (importe: number) => conIva(centimos(importe), 0.21);
const FACTURA = { nif: 'B12345674', nombre: 'Casa Pura SL', direccion: 'Calle Mayor 1, Madrid' };

describe.skipIf(!HAY_CLAVE)('Gestión, con el Stripe de prueba', () => {
  const v = unaVuelta('gestion');
  const p = laPantalla(v);
  beforeAll(v.montar);
  afterAll(v.quitar);

  it('se contrata sin NIF, y se cobran 14,99 € más IVA', async () => {
    await p.empezar('mes', 'gestion');
    const [cobro] = await v.losCobros();
    expect(cobro).toMatchObject({ importe: conSuIva(1499), sin_iva: 1499 });
    expect(elFallo(await v.consultar('la_cocina'))).toBe('estook_tpv_es_de_pro');
  });

  it('pasar a Pro pide el NIF antes de cobrar nada', async () => {
    const visto = await p.cuanto({ que: 'plan', plan: 'pro', intervalo: 'mes' });
    expect(visto).toMatchObject({ cuando: 'hoy', pideElNif: true });
    // Los renglones suman lo que se cobra: lo nuevo, menos lo ya pagado, más el IVA.
    const { nuevo = 0, descontado = 0, iva = 0 } = visto.desglose ?? {};
    expect(nuevo - descontado + iva).toBe(visto.hoy);
    expect(descontado).toBeGreaterThan(1400);
    const nuevos = await p.losNuevos(async () => {
      expect(elFallo(await v.ejecutar('cambiar_de_plan', { plan: 'pro', intervalo: 'mes' }))).toBe(
        'faltan_datos',
      );
    });
    expect(nuevos).toEqual([]);
    expect(await p.laMia()).toMatchObject({ plan: 'gestion' });
  });

  it('con su NIF entra hoy, cobra lo que se enseñó, y Estook TPV se abre', async () => {
    await p.cambiarA('pro', 'mes', FACTURA);
    expect(await p.laMia()).toMatchObject({ plan: 'pro', pide: null });
    const { data } = await stripe<{ data: { value: string }[] }>(
      'GET',
      `/customers/${v.cliente}/tax_ids`,
    );
    expect(data.map((t) => t.value).join()).toContain('B12345674');
    expect(JSON.stringify(await v.consultar('la_cocina'))).not.toContain('estook_tpv_es_de_pro');
  });

  it('volver a Gestión espera a que acabe lo pagado; ese día se cobran 14,99 € y no sobra saldo', async () => {
    expect(await p.cambiarA('gestion', 'mes')).toMatchObject({ cuando: 'al_acabar', hoy: 0 });
    expect(await p.laMia()).toMatchObject({ plan: 'pro', pide: { plan: 'gestion' } });
    expect(await p.losNuevos(() => v.alSiguienteCobro())).toEqual([conSuIva(precioDe('gestion'))]);
    expect(await p.laMia()).toMatchObject({ plan: 'gestion', pide: null });
    expect(elFallo(await v.consultar('la_cocina'))).toBe('estook_tpv_es_de_pro');
    await p.sinSaldo();
  });

  it('Gestión no tiene Pausa', async () => {
    expect(elFallo(await v.ejecutar('cambiar_de_plan', { plan: 'pausa', intervalo: 'mes' }))).toBe(
      'faltan_datos',
    );
    losDatos(await v.ejecutar('cancelar_la_suscripcion', {}));
    expect(await p.laMia()).toMatchObject({ cancelaAlAcabar: true });
  });
});
