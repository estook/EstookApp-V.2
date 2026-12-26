import { describe, expect, it } from 'vitest';
import {
  DIAS_DE_GRACIA,
  aQuePasa,
  claveDelPrecio,
  cuandoAcabaLaPausa,
  cuandoEntraElCambio,
  masMeses,
  porQueNoSePausaEnLetra,
  porQueNoSePuedePausar,
  tocaVolverDeLaPausa,
  comoEstaLaCuenta,
  dejaEscribir,
  dejaMirar,
  elCorreoDeHoy,
  elEstadoDeStripe,
  elPrecioPorLocal,
  laCuota,
  llevaDescuentoDeGrupo,
  llevaEstookTpv,
  type LaSuscripcion,
  type LoQuePaga,
} from './suscripcion.ts';
import type { FechaOperativa } from './tiempo.ts';

const HOY = '2026-09-25' as FechaOperativa;
const AHORA = new Date('2026-09-25T10:00:00Z');

function una(cambios: Partial<LaSuscripcion> = {}): LaSuscripcion {
  return {
    estado: 'activa',
    plan: 'esencial',
    pruebaHasta: null,
    impagoDesde: null,
    deLaCasa: false,
    esEjemplo: false,
    conStripe: true,
    conTarjetaDePrueba: false,
    ...cambios,
  };
}

const haceDias = (n: number) => new Date(AHORA.getTime() - n * 86_400_000);

describe('cómo está la cuenta (0048)', () => {
  it('pendiente de pago: sin pagar, y sin pagar no se mira ni se escribe', () => {
    const cuenta = comoEstaLaCuenta(una({ estado: 'pendiente_de_pago' }), AHORA, HOY);
    expect(cuenta.como).toBe('sin_pagar');
    expect(dejaMirar(cuenta.como)).toBe(false);
    expect(dejaEscribir(cuenta.como)).toBe(false);
  });

  it('de la casa y los ejemplos, al día, digan lo que digan', () => {
    expect(
      comoEstaLaCuenta(una({ estado: 'pendiente_de_pago', deLaCasa: true }), AHORA, HOY).como,
    ).toBe('al_dia');
    expect(comoEstaLaCuenta(una({ estado: 'impago', esEjemplo: true }), AHORA, HOY).como).toBe(
      'al_dia',
    );
  });

  it('pagada con una tarjeta de prueba y el cobro ya de verdad: sin pagar (0222)', () => {
    for (const estado of ['activa', 'prueba', 'impago', 'solo_lectura'] as const) {
      const suya = una({ estado, conTarjetaDePrueba: true });
      expect(comoEstaLaCuenta(suya, AHORA, HOY).como).toBe('sin_pagar');
    }
    const deCasa = una({ conTarjetaDePrueba: true, deLaCasa: true });
    expect(comoEstaLaCuenta(deCasa, AHORA, HOY).como).toBe('al_dia');
  });

  it('una prueba con tarjeta sigue lo que diga Stripe; una vieja sin tarjeta, al acabar, a pagar', () => {
    const vieja = una({
      estado: 'prueba',
      conStripe: false,
      pruebaHasta: '2026-09-18' as FechaOperativa,
    });
    expect(comoEstaLaCuenta(vieja, AHORA, HOY).como).toBe('sin_pagar');

    const viva = una({
      estado: 'prueba',
      conStripe: false,
      pruebaHasta: '2026-09-28' as FechaOperativa,
    });
    expect(comoEstaLaCuenta(viva, AHORA, HOY).como).toBe('prueba');

    const conTarjeta = una({ estado: 'prueba', pruebaHasta: '2026-09-24' as FechaOperativa });
    expect(comoEstaLaCuenta(conTarjeta, AHORA, HOY).como).toBe('prueba');
  });

  it('impago: siete días trabajando, con los que quedan, y el octavo solo lectura', () => {
    const primerDia = comoEstaLaCuenta(
      una({ estado: 'impago', impagoDesde: haceDias(0) }),
      AHORA,
      HOY,
    );
    expect(primerDia).toEqual({ como: 'impago', diasQuedan: DIAS_DE_GRACIA });
    expect(dejaEscribir(primerDia.como)).toBe(true);

    const ultimoDia = comoEstaLaCuenta(
      una({ estado: 'impago', impagoDesde: haceDias(6) }),
      AHORA,
      HOY,
    );
    expect(ultimoDia).toEqual({ como: 'impago', diasQuedan: 1 });

    const octavo = comoEstaLaCuenta(
      una({ estado: 'impago', impagoDesde: haceDias(7) }),
      AHORA,
      HOY,
    );
    expect(octavo.como).toBe('solo_lectura');
    expect(dejaMirar(octavo.como)).toBe(true);
    expect(dejaEscribir(octavo.como)).toBe(false);
  });

  it('en Pausa se paga menos y se mira, pero no se escribe', () => {
    expect(comoEstaLaCuenta(una({ plan: 'pausa' }), AHORA, HOY).como).toBe('solo_lectura');
  });
});

describe('lo que cuesta, por los locales (0160)', () => {
  it('desde tres locales, un 5 % menos cada uno, en cualquier plan', () => {
    expect(llevaDescuentoDeGrupo(2)).toBe(false);
    expect(llevaDescuentoDeGrupo(3)).toBe(true);
    expect(elPrecioPorLocal(6_900, 2)).toBe(6_900);
    expect(elPrecioPorLocal(6_900, 3)).toBe(6_555);
    expect(elPrecioPorLocal(7_900, 4)).toBe(7_505);
    expect(elPrecioPorLocal(3_900, 3)).toBe(3_705);
    expect(elPrecioPorLocal(69_000, 3)).toBe(65_550);
  });

  it('la cuota es el precio de cada local por los locales', () => {
    expect(laCuota('esencial', 'mes', 1)).toBe(3_900);
    expect(laCuota('pro', 'mes', 2)).toBe(13_800);
    expect(laCuota('pro', 'mes', 3)).toBe(19_665);
    expect(laCuota('pay', 'mes', 1)).toBe(7_900);
    expect(laCuota('pro', 'ano', 1)).toBe(75_900);
    expect(laCuota('pausa', 'ano', 1)).toBeNull();
  });

  it('crecer nunca sube el precio de cada local', () => {
    for (let locales = 1; locales < 12; locales += 1) {
      const ahora = (laCuota('pro', 'mes', locales) ?? 0) / locales;
      const conUnoMas = (laCuota('pro', 'mes', locales + 1) ?? 0) / (locales + 1);
      expect(conUnoMas).toBeLessThanOrEqual(ahora);
    }
  });

  it('cada precio tiene su nombre en Stripe, el de grupo aparte, y estrenan versión', () => {
    expect(claveDelPrecio('pro', 'ano')).toBe('estook-pro-ano-v4');
    expect(claveDelPrecio('pro', 'mes', 2)).toBe('estook-pro-mes-v4');
    expect(claveDelPrecio('pro', 'mes', 3)).toBe('estook-pro-mes-grupo-v4');
    expect(claveDelPrecio('pay', 'mes')).toBe('estook-pay-mes-v1');
    expect(claveDelPrecio('esencial', 'mes')).toBe('estook-esencial-mes-v3');
    expect(claveDelPrecio('pausa', 'mes')).toBe('estook-pausa-mes-v3');
  });
});

describe('lo que dice Stripe', () => {
  it('se traduce a los estados de siempre', () => {
    expect(elEstadoDeStripe('trialing')).toBe('prueba');
    expect(elEstadoDeStripe('active')).toBe('activa');
    expect(elEstadoDeStripe('past_due')).toBe('impago');
    expect(elEstadoDeStripe('unpaid')).toBe('impago');
    expect(elEstadoDeStripe('canceled')).toBe('solo_lectura');
    expect(elEstadoDeStripe('incomplete')).toBe('pendiente_de_pago');
    expect(elEstadoDeStripe('lo-que-sea-nuevo')).toBe('pendiente_de_pago');
  });
});

describe('el correo de cada día', () => {
  const cuenta = (s: Partial<LaSuscripcion>) => ({
    nombre: 'IKATZ',
    suscripcion: una(s),
    cuota: 3_900,
  });

  it('en impago, uno cada día con los días que quedan y que no se pierde nada', () => {
    const correo = elCorreoDeHoy(
      cuenta({ estado: 'impago', impagoDesde: haceDias(2) }),
      AHORA,
      HOY,
    );
    expect(correo?.tipo).toBe('impago');
    expect(correo?.clave).toBe(HOY);
    expect(correo?.asunto).toContain('te quedan 5 días');
    expect(correo?.parrafos.join(' ')).toContain('No se pierde nada');
  });

  it('el último día lo dice como último día', () => {
    const correo = elCorreoDeHoy(
      cuenta({ estado: 'impago', impagoDesde: haceDias(6) }),
      AHORA,
      HOY,
    );
    expect(correo?.asunto).toContain('último día');
  });

  it('al pasar a solo lectura, uno, que no se repite cada día', () => {
    const desde = haceDias(9);
    const correo = elCorreoDeHoy(cuenta({ estado: 'impago', impagoDesde: desde }), AHORA, HOY);
    expect(correo?.tipo).toBe('solo_lectura');
    expect(correo?.clave).toBe(desde.toISOString().slice(0, 10));
  });

  it('la prueba avisa siete días antes de cobrar, con el importe', () => {
    const dentroDeSiete = elCorreoDeHoy(
      cuenta({ estado: 'prueba', pruebaHasta: '2026-10-02' as FechaOperativa }),
      AHORA,
      HOY,
    );
    expect(dentroDeSiete?.tipo).toBe('fin_de_prueba');
    expect(dentroDeSiete?.parrafos[0]).toContain('39,00 € más IVA');
    expect(dentroDeSiete?.parrafos[1]).toContain('no se te cobrará nada');

    const dentroDeOcho = elCorreoDeHoy(
      cuenta({ estado: 'prueba', pruebaHasta: '2026-10-03' as FechaOperativa }),
      AHORA,
      HOY,
    );
    expect(dentroDeOcho).toBeNull();
  });

  it('a la casa y a quien está al día, ninguno', () => {
    expect(elCorreoDeHoy(cuenta({ estado: 'impago', deLaCasa: true }), AHORA, HOY)).toBeNull();
    expect(elCorreoDeHoy(cuenta({}), AHORA, HOY)).toBeNull();
  });
});

describe('Estook TPV es de Pro (0120)', () => {
  it('Pro y Pay lo llevan; Esencial, Pausa y sin plan, no', () => {
    expect(llevaEstookTpv(una({ plan: 'pro' }))).toBe(true);
    expect(llevaEstookTpv(una({ plan: 'pay' }))).toBe(true);
    expect(llevaEstookTpv(una({ plan: 'esencial' }))).toBe(false);
    expect(llevaEstookTpv(una({ plan: 'pausa' }))).toBe(false);
    expect(llevaEstookTpv(una({ plan: null }))).toBe(false);
  });

  it('en la prueba vale el plan elegido', () => {
    expect(llevaEstookTpv(una({ estado: 'prueba', plan: 'pro' }))).toBe(true);
    expect(llevaEstookTpv(una({ estado: 'prueba', plan: 'esencial' }))).toBe(false);
  });

  it('la casa y los locales de ejemplo lo tienen todo', () => {
    expect(llevaEstookTpv(una({ plan: 'esencial', deLaCasa: true }))).toBe(true);
    expect(llevaEstookTpv(una({ plan: null, esEjemplo: true }))).toBe(true);
  });
});

describe('subir entra hoy, y bajar al acabar lo pagado (0227)', () => {
  const paga = (plan: LoQuePaga['plan'], intervalo: 'mes' | 'ano', locales = 1): LoQuePaga => ({
    plan,
    intervalo,
    locales,
  });

  it('sube: un plan mayor, un local más, de mes a año, y volver de la Pausa', () => {
    const pro = paga('pro', 'mes');
    for (const [de, a] of [
      [paga('esencial', 'mes'), pro],
      [paga('esencial', 'ano'), paga('pro', 'ano')],
      [pro, paga('pay', 'mes')],
      [pro, paga('pro', 'mes', 2)],
      // El tercero estrena el 5 % de grupo, pero son más: sube.
      [paga('pro', 'mes', 2), paga('pro', 'mes', 3)],
      [pro, paga('pro', 'ano')],
      [paga('esencial', 'mes'), paga('pro', 'ano')],
      [paga('pausa', 'mes'), pro],
      [paga('pausa', 'mes', 3), paga('pro', 'ano', 2)],
    ] as const) {
      expect(cuandoEntraElCambio(de, a), JSON.stringify([de, a])).toBe('hoy');
    }
  });

  it('baja: un plan menor, un local menos, de año a mes, y la Pausa', () => {
    const pro = paga('pro', 'ano', 3);
    for (const a of [
      paga('esencial', 'ano', 3),
      paga('pro', 'ano', 2),
      paga('pro', 'mes', 3),
      paga('pausa', 'mes', 3),
    ]) {
      expect(cuandoEntraElCambio(pro, a), JSON.stringify(a)).toBe('al_acabar');
    }
  });

  it('si sube por un lado y baja por otro, espera: hoy sobraría dinero', () => {
    expect(cuandoEntraElCambio(paga('esencial', 'ano'), paga('pro', 'mes'))).toBe('al_acabar');
    expect(cuandoEntraElCambio(paga('pro', 'mes'), paga('esencial', 'ano'))).toBe('al_acabar');
    expect(cuandoEntraElCambio(paga('esencial', 'mes', 3), paga('pro', 'mes', 1))).toBe(
      'al_acabar',
    );
  });

  it('en los días gratis, todo entra hoy; y quedarse igual no es un cambio', () => {
    expect(cuandoEntraElCambio(paga('pro', 'ano', 3), paga('esencial', 'mes'), true)).toBe('hoy');
    expect(cuandoEntraElCambio(paga('pro', 'mes'), paga('pro', 'mes'), true)).toBe('igual');
  });

  it('se dice con lo que cambia, y nada más', () => {
    const pro = paga('pro', 'ano', 3);
    expect(aQuePasa(pro, paga('pro', 'mes', 3))).toBe('pagar al mes');
    expect(aQuePasa(pro, paga('pro', 'mes', 1))).toBe('pagar al mes y por 1 local');
    expect(aQuePasa(pro, paga('esencial', 'ano', 3))).toBe('Esencial');
    expect(aQuePasa(pro, paga('esencial', 'mes', 3))).toBe('Esencial, al mes');
    expect(aQuePasa(pro, paga('pausa', 'mes', 3))).toBe('la Pausa');
  });

  it('a quien ha pedido la baja no se le avisa de un cobro que no va a llegar', () => {
    const alAcabarLaPrueba = (cancelaAlAcabar: boolean) =>
      elCorreoDeHoy(
        {
          nombre: 'Bar',
          suscripcion: una({ estado: 'prueba', pruebaHasta: '2026-09-28' as FechaOperativa }),
          cuota: 6_900,
          cancelaAlAcabar,
        },
        AHORA,
        HOY,
      );
    expect(alAcabarLaPrueba(false)?.tipo).toBe('fin_de_prueba');
    expect(alAcabarLaPrueba(true)).toBeNull();
  });
});

describe('la Pausa (0135)', () => {
  const activa = { estado: 'activa' as const, plan: 'pro' as const };
  const hoy = '2026-11-06' as FechaOperativa;

  it('seis meses desde que empieza; si el mes es más corto, su último día', () => {
    expect(cuandoAcabaLaPausa('2026-11-06' as FechaOperativa)).toBe('2027-05-06');
    expect(masMeses('2026-08-31' as FechaOperativa, 6)).toBe('2027-02-28');
    expect(masMeses('2027-08-31' as FechaOperativa, 6)).toBe('2028-02-29');
    expect(
      tocaVolverDeLaPausa('2026-11-06' as FechaOperativa, '2027-05-05' as FechaOperativa),
    ).toBe(false);
    expect(
      tocaVolverDeLaPausa('2026-11-06' as FechaOperativa, '2027-05-06' as FechaOperativa),
    ).toBe(true);
  });

  it('una vez cada doce meses, contados desde que empezó la anterior', () => {
    expect(porQueNoSePuedePausar(activa, null, hoy)).toBeNull();
    const no = porQueNoSePuedePausar(activa, '2026-03-01' as FechaOperativa, hoy);
    expect(no).toEqual({ porque: 'una_al_ano', desde: '2027-03-01' });
    expect(porQueNoSePausaEnLetra(no ?? { porque: 'una_al_ano', desde: null })).toContain(
      '1 de marzo de 2027',
    );
    expect(porQueNoSePuedePausar(activa, '2025-11-06' as FechaOperativa, hoy)).toBeNull();
  });

  it('ni en la prueba, ni debiendo, ni estando ya en Pausa', () => {
    expect(porQueNoSePuedePausar({ estado: 'prueba', plan: 'pro' }, null, hoy)?.porque).toBe(
      'en_prueba',
    );
    expect(porQueNoSePuedePausar({ estado: 'impago', plan: 'pro' }, null, hoy)?.porque).toBe(
      'sin_pagar',
    );
    expect(porQueNoSePuedePausar({ estado: 'activa', plan: 'pausa' }, null, hoy)?.porque).toBe(
      'ya_en_pausa',
    );
  });

  it('avisa por correo siete días antes de volver solo, una vez', () => {
    const enPausa = (dia: string) =>
      elCorreoDeHoy(
        {
          nombre: 'Chiringuito',
          suscripcion: una({ estado: 'activa', plan: 'pausa', conStripe: true }),
          cuota: 900,
          pausa: { empezo: '2026-04-02' as FechaOperativa, vuelveA: 'pro' },
        },
        AHORA,
        dia as FechaOperativa,
      );
    const correo = enPausa('2026-09-25');
    expect(correo?.tipo).toBe('fin_de_pausa');
    expect(correo?.clave).toBe('2026-10-02');
    expect(correo?.parrafos[0]).toContain('vuelves solo a Pro');
    expect(enPausa('2026-09-24')).toBeNull();
  });
});
