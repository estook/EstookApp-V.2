import { describe, expect, it } from 'vitest';
import {
  conOtroPlan,
  empezandoPor,
  enUnoSinEmpezar,
  losDeLaCuota,
  losSinEmpezar,
  sumaDeLaCuota,
  type UnoDeLaCuota,
} from './cada-local-su-plan.ts';
import {
  aQuePasa,
  elCorreoDeLosSinEmpezar,
  cuandoEntraElCambio,
  cuantosDeCada,
  laCuota,
  laCuotaDe,
  loQueSePagaPor,
  losDeCadaPlan,
  porQueNoSePuedePausar,
  unoPorUno,
  type LoQuePaga,
} from './suscripcion.ts';
import type { CodigoDePlan } from './registro.ts';
import type { FechaOperativa } from './tiempo.ts';

/** Cada local con su plan, en una sola factura (0286). */
const pagan = (...planes: CodigoDePlan[]): LoQuePaga => {
  const p = loQueSePagaPor(planes, 'mes');
  if (p === null) throw new Error('sin locales');
  return p;
};

describe('lo que se paga con cada local en su plan', () => {
  it('con todos en el mismo es lo de siempre, sin nada nuevo que guardar', () => {
    expect(pagan('pro', 'pro')).toEqual({
      plan: 'pro',
      intervalo: 'mes',
      locales: 2,
      porPlan: null,
    });
    expect(laCuotaDe(pagan('pro', 'pro'))).toBe(laCuota('pro', 'mes', 2));
    expect(loQueSePagaPor([], 'mes')).toBeNull();
  });

  it('con dos planes, suma cada uno; y el de la cuenta es el mayor', () => {
    const dos = pagan('gestion', 'pro');
    expect(dos).toEqual({
      plan: 'pro',
      intervalo: 'mes',
      locales: 2,
      porPlan: { gestion: 1, pro: 1 },
    });
    // 69 + 14,99 €: lo que enseña la maqueta.
    expect(laCuotaDe(dos)).toBe(8399);
    expect(losDeCadaPlan(dos)).toEqual([
      { plan: 'pro', locales: 1 },
      { plan: 'gestion', locales: 1 },
    ]);
    expect(unoPorUno(dos)).toEqual(['pro', 'gestion']);
    expect(cuantosDeCada(dos)).toBe('1 local en Pro y 1 en Gestión');
    expect(cuantosDeCada(pagan('pro', 'pro'))).toBe('2 locales en Pro');
  });

  it('el 5 % de los grupos lo dan tres locales juntos, sean del plan que sean', () => {
    const [pro, gestion] = [laCuota('pro', 'mes', 3) ?? 0, laCuota('gestion', 'mes', 3) ?? 0];
    expect(laCuotaDe(pagan('pro', 'gestion', 'gestion'))).toBe(pro / 3 + (gestion / 3) * 2);
  });
});

describe('cuándo entra un cambio de un solo local', () => {
  const de = pagan('pro', 'gestion');
  it('lo que sube, hoy: otro plan mayor, un local más, o volver uno de la Pausa', () => {
    for (const a of [pagan('pro', 'pro'), pagan('pro', 'gestion', 'gestion')]) {
      expect(cuandoEntraElCambio(de, a), cuantosDeCada(a)).toBe('hoy');
    }
    expect(cuandoEntraElCambio(pagan('pro', 'pausa'), pagan('pro', 'pro'))).toBe('hoy');
  });
  it('lo que baja, al acabar lo pagado: un plan menor, pausar uno o cerrarlo', () => {
    for (const a of [pagan('gestion', 'gestion'), pagan('pausa', 'gestion'), pagan('pro')]) {
      expect(cuandoEntraElCambio(de, a), cuantosDeCada(a)).toBe('al_acabar');
    }
  });
  it('uno que sube y otro que baja, esperan los dos; y lo mismo es lo mismo', () => {
    expect(cuandoEntraElCambio(pagan('pro', 'gestion', 'gestion'), pagan('pro', 'pro'))).toBe(
      'al_acabar',
    );
    expect(cuandoEntraElCambio(de, pagan('gestion', 'pro'))).toBe('igual');
    expect(cuandoEntraElCambio(de, pagan('gestion', 'gestion'), true)).toBe('hoy');
  });
  it('se dice con lo que queda en cada plan', () => {
    expect(aQuePasa(de, pagan('gestion', 'gestion'))).toBe('2 locales en Gestión');
    expect(aQuePasa(pagan('pro', 'pro'), de)).toBe('1 local en Pro y 1 en Gestión');
    expect(aQuePasa(de, { ...de, intervalo: 'ano' })).toBe('1 local en Pro y 1 en Gestión, al año');
  });
});

it('un local suelto no se pausa pagando al año: la Pausa va al mes, y todo va en una factura', () => {
  const hoy = '2027-01-15' as FechaOperativa;
  expect(
    porQueNoSePuedePausar({ estado: 'activa', plan: 'pro', alAnoConOtros: true }, null, hoy)
      ?.porque,
  ).toBe('paga_al_ano');
  expect(porQueNoSePuedePausar({ estado: 'activa', plan: 'pro' }, null, hoy)).toBeNull();
});

describe('la cuota, local por local', () => {
  const MES = { hoy: 'mes', luego: 'mes' } as const;
  const local = (id: string, plan: CodigoDePlan | null, pide: CodigoDePlan | null = null) => ({
    id,
    plan,
    pide,
    seCierra: false,
  });
  const enCorto = (cuota: readonly UnoDeLaCuota[]) =>
    cuota.map((u) => `${u.localId ?? '·'} ${u.hoy}>${u.luego ?? 'cierra'}`);

  it('lo pagado y sin empezar sale de lo que se paga menos los locales que hay', () => {
    expect(
      enCorto(losDeLaCuota(pagan('pro', 'gestion', 'gestion'), null, [local('marina', 'pro')])),
    ).toEqual(['marina pro>pro', '· gestion>gestion', '· gestion>gestion']);
    // Con todos en el mismo plan, el local no lleva el suyo apuntado.
    expect(enCorto(losDeLaCuota(pagan('pro', 'pro'), null, [local('marina', null)]))).toEqual([
      'marina pro>pro',
      '· pro>pro',
    ]);
  });

  it('subir uno hoy no toca la bajada pedida de otro', () => {
    const cuota = losDeLaCuota(pagan('pro', 'gestion'), pagan('gestion', 'gestion'), [
      local('marina', 'pro', 'gestion'),
      local('quiosco', 'gestion'),
    ]);
    const sube = conOtroPlan(cuota, { localId: 'quiosco' }, 'pro', false);
    expect(enCorto(sube)).toEqual(['marina pro>gestion', 'quiosco pro>pro']);
    expect(sumaDeLaCuota(sube, MES)).toEqual({
      hoy: pagan('pro', 'pro'),
      luego: pagan('pro', 'gestion'),
    });
  });

  it('bajar o pausar uno espera; elegir el que tiene quita lo pedido; y en los días gratis, todo hoy', () => {
    const cuota = losDeLaCuota(pagan('pro', 'gestion'), null, [
      local('marina', 'pro'),
      local('quiosco', 'gestion'),
    ]);
    const pausa = conOtroPlan(cuota, { localId: 'marina' }, 'pausa', false);
    expect(sumaDeLaCuota(pausa, MES)).toEqual({
      hoy: pagan('pro', 'gestion'),
      luego: pagan('pausa', 'gestion'),
    });
    expect(sumaDeLaCuota(conOtroPlan(pausa, { localId: 'marina' }, 'pro', false), MES)).toEqual({
      hoy: pagan('pro', 'gestion'),
      luego: null,
    });
    expect(sumaDeLaCuota(conOtroPlan(cuota, { localId: 'marina' }, 'gestion', true), MES)).toEqual({
      hoy: pagan('gestion', 'gestion'),
      luego: null,
    });
  });

  it('el que se cierra se paga hasta su día, y ese día deja de contar', () => {
    const cuota = losDeLaCuota(pagan('pro', 'gestion'), pagan('gestion'), [
      { ...local('marina', 'pro'), seCierra: true },
      local('quiosco', 'gestion'),
    ]);
    expect(enCorto(cuota)).toEqual(['marina pro>cierra', 'quiosco gestion>gestion']);
    expect(sumaDeLaCuota(cuota, MES)).toEqual({
      hoy: pagan('pro', 'gestion'),
      luego: pagan('gestion'),
    });
  });

  it('uno pagado y sin empezar también cambia de plan', () => {
    const cuota = losDeLaCuota(pagan('pro', 'gestion'), null, [local('marina', 'pro')]);
    expect(enCorto(conOtroPlan(cuota, { sinEmpezar: 'gestion' }, 'pro', false))).toEqual([
      'marina pro>pro',
      '· pro>pro',
    ]);
  });

  it('preparar uno pagado coge su sitio, y no se paga otra vez', () => {
    const cuota = losDeLaCuota(pagan('pro', 'gestion', 'gestion'), null, [local('marina', 'pro')]);
    expect(losSinEmpezar(cuota)).toEqual(['gestion', 'gestion']);
    const conOtro = enUnoSinEmpezar(cuota, 'quiosco', null);
    expect(enCorto(conOtro ?? [])).toEqual([
      'marina pro>pro',
      'quiosco gestion>gestion',
      '· gestion>gestion',
    ]);
    expect(enUnoSinEmpezar(cuota, 'quiosco', 'pro')).toBeNull();
  });

  it('empezar por el otro cambia los planes de sitio y se paga lo mismo', () => {
    const cuota = losDeLaCuota(pagan('pro', 'gestion'), null, [local('marina', 'pro')]);
    const alReves = empezandoPor(cuota, 'marina', 'gestion');
    expect(enCorto(alReves ?? [])).toEqual(['marina gestion>gestion', '· pro>pro']);
    expect(sumaDeLaCuota(alReves ?? [], MES)).toEqual(sumaDeLaCuota(cuota, MES));
    expect(empezandoPor(cuota, 'marina', 'pay')).toBeNull();
  });
});

describe('el correo de una semana antes del cobro', () => {
  const sin = { nombre: 'La Marina', cobroEl: '2027-02-01' as FechaOperativa };
  const correo = (sinCrear: number, aMedias: readonly string[], hoy = '2027-01-25') =>
    elCorreoDeLosSinEmpezar({ ...sin, sinCrear, aMedias }, hoy as FechaOperativa);

  it('sale siete días antes, una vez por cobro, y dice qué hacer', () => {
    expect(correo(1, [], '2027-01-24')).toBeNull();
    const uno = correo(1, []);
    expect(uno).toMatchObject({
      tipo: 'sin_empezar',
      clave: '2027-02-01',
      asunto: 'La Marina: tienes un restaurante pagado y sin empezar',
    });
    expect(uno?.parrafos[0]).toBe(
      'Tienes un restaurante pagado y sin empezar, y el 1 de febrero de 2027 se renueva tu suscripción con él.',
    );
    expect(correo(1, [], '2027-02-01')).toBeNull();
  });

  it('el que está a medias, por su nombre; varios, juntos; y sin ninguno, nada', () => {
    expect(correo(0, ['El Quiosco'])?.asunto).toBe('La Marina: El Quiosco sigue a medias');
    expect(correo(2, ['El Quiosco'])?.asunto).toBe(
      'La Marina: tienes 3 restaurantes pagados y sin empezar',
    );
    expect(correo(0, [])).toBeNull();
  });
});
