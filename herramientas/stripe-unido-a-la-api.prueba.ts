import { describe, expect, it } from 'vitest';
import { estaUnidoALaApi } from './stripe-unido-a-la-api.mjs';

describe('stripe:probar no corre contra el Stripe de la app (0223)', () => {
  it('se niega si ese Stripe avisa a la API de verdad, aunque tenga más avisos', () => {
    expect(
      estaUnidoALaApi([
        { url: 'https://estook.com/comprobacion-1-meses/stripe/aviso' },
        { url: 'https://algo.supabase.co/functions/v1/api/stripe/aviso' },
      ]),
    ).toBe(true);
  });

  it('uno vacío, o con lo que dejó otra comprobación, sí vale', () => {
    expect(estaUnidoALaApi([])).toBe(false);
    expect(estaUnidoALaApi([{ url: 'https://estook.com/comprobacion-1-anual/stripe/aviso' }])).toBe(
      false,
    );
  });
});
