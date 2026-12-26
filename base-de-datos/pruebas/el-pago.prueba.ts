import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { masDias, masMeses, type FechaOperativa } from '@estook/dominio';
import { correoEnMemoria } from '../../servidor/infraestructura/correo.ts';
import {
  pagosDeMentira,
  SECRETO_DEL_AVISO_DE_MENTIRA,
} from '../../servidor/infraestructura/pagos-de-mentira.ts';
import { firmarComoStripe } from '../../servidor/infraestructura/stripe.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * El pago con Stripe (entrega E2 · decisión 0048), contra Postgres de verdad y con
 * el Stripe de mentira, que avisa firmado por la misma puerta que el de verdad.
 *
 * Lo que se comprueba es lo que no puede saltarse nadie, con pantalla o sin ella:
 *
 *   · sin pago no hay app: ni mirar ni escribir, salvo pagar y salir
 *   · pagar abre la app; la oferta de prueba se da con la tarjeta puesta
 *   · un aviso sin la firma de Stripe no toca nada, y uno repetido no se aplica dos veces
 *   · un cobro fallido: siete días trabajando, y el octavo solo lectura; cobrar lo arregla
 *   · un local más sube la cuota, y Pro con dos locales pasa a Cadena
 *   · cancelar y reanudar
 *   · el reloj: sin su secreto no late, y el correo del impago sale una vez al día
 *   · la Pausa (0135): al instante, se vuelve cuando se quiere, una al año, y a los seis
 *     meses vuelve sola, con su correo siete días antes
 */

let base: BaseDePrueba;
let api: ApiDePrueba;
let sinStripe: ApiDePrueba;
const correo = correoEnMemoria();
// La hora de verdad, y no un día fijo: la base apunta el primer cobro fallido con su
// `now()`, y con un día fijo «ocho días después» dejaba de serlo en cuanto pasaba un
// día de verdad (se cayó sola el 26-sep). Lo que depende de la hora, se mueve desde aquí.
let ahora = new Date(Date.now());
const pagos = pagosDeMentira('http://localhost/api', () => ahora.getTime());
const UN_DIA = 86_400_000;

async function comoDuena<T>(consulta: string, parametros: unknown[] = []): Promise<T[]> {
  const { rows } = await base.bd.query<T>(consulta, parametros);
  return rows;
}

const quien = () => ({ tokenDeSesion: null, correlacionId: crypto.randomUUID() });

let direccion = 0;

/** Una cuenta nueva de verdad, por el camino de crear cuenta, y su token. */
async function cuentaNueva(para: string, negocio: string): Promise<string> {
  direccion += 1;
  losDatos(
    await api.ejecutarDesde(`10.9.0.${String(direccion)}`, null, 'pedir_codigo_de_registro', {
      nombre: 'Lucía',
      negocio,
      correo: para,
      contrasena: 'Una frase que me sé, 1',
      aceptaCondiciones: true,
    }),
  );
  const ultimo = [...correo.mandados].reverse().find((c) => c.para === para);
  const codigo = ultimo?.asunto.match(/^(\d{6}) es tu código/)?.[1] ?? '';
  return losDatos<{ token: string }>(
    await api.ejecutar(null, 'confirmar_registro', { correo: para, codigo }),
  ).token;
}

async function suscripcionDe(para: string) {
  const [fila] = await comoDuena<{
    organizacion_id: string;
    estado: string;
    plan: string | null;
    locales_pagados: number | null;
    prueba_hasta: string | null;
    cancela_al_acabar: boolean;
    impago_desde: string | null;
  }>(
    `select s.organizacion_id, s.estado::text as estado, s.plan, s.locales_pagados,
            s.prueba_hasta::text as prueba_hasta, s.cancela_al_acabar, s.impago_desde::text as impago_desde
       from estook.suscripcion s
       join estook.membresia m on m.organizacion_id = s.organizacion_id
       join estook.persona p on p.id = m.persona_id
      where p.correo = $1`,
    [para],
  );
  if (fila === undefined) throw new Error(`${para} no tiene suscripción`);
  return fila;
}

/** Pagar como se paga: pedir la página de pago y abrirla (en el de mentira, abrirla es pagar). */
async function pagar(
  token: string,
  plan = 'pro',
  intervalo = 'mes',
  locales?: number,
): Promise<void> {
  const { url } = losDatos<{ url: string }>(
    await api.ejecutar(token, 'empezar_a_pagar', {
      plan,
      intervalo,
      ...(locales === undefined ? {} : { locales }),
    }),
  );
  const sesion = new URL(url).searchParams.get('sesion') ?? '';
  const vuelta = await pagos.pagar(sesion);
  expect(vuelta).toContain(`sesion=${sesion}`);
  // Lo que hace la app al volver de Stripe.
  losDatos(await api.ejecutar(token, 'volver_del_pago', { sesion }));
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { correo, pagos, ahora: () => ahora });
  sinStripe = montarLaApi(base.bd, { correo, ahora: () => ahora });
  pagos.enganchar((cuerpo, firma) => api.despachador.avisoDeStripe(quien(), cuerpo, firma));
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('sin pago no hay app (0048)', () => {
  it('una cuenta nueva no mira ni escribe nada, ni llamando a la API a pelo', async () => {
    const token = await cuentaNueva('sinpagar@correo-de-prueba.com', 'Bar Sin Pagar');

    const yo = losDatos<{ destino: string; cuenta: { como: string } }>(
      await api.consultar(token, 'quien_soy'),
    );
    expect(yo.destino).toBe('elegir_plan');
    expect(yo.cuenta.como).toBe('sin_pagar');

    expect(elFallo(await api.consultar(token, 'mis_productos'))).toBe('cuenta_sin_pagar');
    expect(elFallo(await api.consultar(token, 'almacen_hoy'))).toBe('cuenta_sin_pagar');
    expect(
      elFallo(
        await api.ejecutar(token, 'crear_producto', {
          nombre: 'Leche',
          unidad_de_uso: 'l',
          zona: 'cocina',
        }),
      ),
    ).toBe('cuenta_sin_pagar');

    // Lo que hace falta para pagar o irse, sí.
    const suya = losDatos<{ como: string; pagoAbierto: boolean }>(
      await api.consultar(token, 'mi_suscripcion'),
    );
    expect(suya).toMatchObject({ como: 'sin_pagar', pagoAbierto: true });
  });

  it('sin clave de Stripe, pagar dice que el pago no está abierto', async () => {
    const token = await cuentaNueva('sinclave@correo-de-prueba.com', 'Bar Sin Clave');
    expect(
      elFallo(
        await sinStripe.ejecutar(token, 'empezar_a_pagar', { plan: 'pro', intervalo: 'mes' }),
      ),
    ).toBe('pago_sin_abrir');
  });

  it('los ejemplos son de la casa: trabajan sin pagar', async () => {
    const rosa = await api.entrar('rosa@ejemplo.estook.com');
    losDatos(await api.consultar(rosa, 'mis_productos'));
  });
});

describe('pagar abre la app', () => {
  it('se paga en Stripe, el aviso llega firmado, y se entra', async () => {
    const para = 'paga@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Bar Que Paga');
    await pagar(token);

    const suya = await suscripcionDe(para);
    expect(suya).toMatchObject({ estado: 'activa', plan: 'pro', locales_pagados: 1 });

    const yo = losDatos<{ destino: string; cuenta: { como: string } }>(
      await api.consultar(token, 'quien_soy'),
    );
    expect(yo.destino).toBe('onboarding');
    expect(yo.cuenta.como).toBe('al_dia');
    losDatos(await api.consultar(token, 'mis_productos'));

    // Y pagar otra vez no abre una segunda suscripción.
    expect(
      elFallo(await api.ejecutar(token, 'empezar_a_pagar', { plan: 'pro', intervalo: 'mes' })),
    ).toBe('ya_hecho');
  });

  it('si el aviso llega antes que la persona, la sesión se pone al día sola', async () => {
    // Entró sin pagar, sin local. Paga, cierra la pestaña de Stripe y vuelve otro día:
    // no pasa por `volver_del_pago`. Sin ponerse al día, cada comando le decía «hay que
    // estar dentro de un local» (lo cazó esta batería, 25-sep).
    const token = await cuentaNueva('sinvolver@correo-de-prueba.com', 'Bar Sin Volver');
    const { url } = losDatos<{ url: string }>(
      await api.ejecutar(token, 'empezar_a_pagar', { plan: 'pro', intervalo: 'mes' }),
    );
    await pagos.pagar(new URL(url).searchParams.get('sesion') ?? '');

    const yo = losDatos<{ destino: string; local: { id: string } | null }>(
      await api.consultar(token, 'quien_soy'),
    );
    expect(yo.destino).toBe('onboarding');
    expect(yo.local).not.toBeNull();
    losDatos(
      await api.ejecutar(token, 'crear_producto', {
        nombre: 'Harina',
        unidad_de_uso: 'kg',
        zona: 'cocina',
      }),
    );
  });

  it('con la oferta encendida, la prueba empieza con la tarjeta puesta y no cobra hasta el final', async () => {
    await comoDuena(`update plataforma.oferta_de_prueba set activa = true, dias = 12`);
    const para = 'prueba@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Bar En Prueba');
    await comoDuena(`update plataforma.oferta_de_prueba set activa = false`);

    const antes = losDatos<{ diasDePrueba: number | null }>(
      await api.consultar(token, 'mi_suscripcion'),
    );
    expect(antes.diasDePrueba).toBe(12);

    await pagar(token);
    const suya = await suscripcionDe(para);
    expect(suya.estado).toBe('prueba');
    expect(suya.prueba_hasta).not.toBeNull();
    const yo = losDatos<{ cuenta: { como: string } }>(await api.consultar(token, 'quien_soy'));
    expect(yo.cuenta.como).toBe('prueba');
  });
});

describe('los avisos de Stripe', () => {
  it('uno sin la firma de Stripe no toca nada', async () => {
    const cuerpo = JSON.stringify({ id: 'evt_falso', type: 'invoice.paid', data: { object: {} } });
    const sinFirma = await api.despachador.avisoDeStripe(quien(), cuerpo, null);
    expect(sinFirma.firmaValida).toBe(false);
    const conOtra = await api.despachador.avisoDeStripe(
      quien(),
      cuerpo,
      await firmarComoStripe(cuerpo, 'whsec_de_otro', Math.floor(ahora.getTime() / 1000)),
    );
    expect(conOtra.firmaValida).toBe(false);
    const vieja = await api.despachador.avisoDeStripe(
      quien(),
      cuerpo,
      await firmarComoStripe(
        cuerpo,
        SECRETO_DEL_AVISO_DE_MENTIRA,
        Math.floor(ahora.getTime() / 1000) - 3600,
      ),
    );
    expect(vieja.firmaValida).toBe(false);
  });

  it('uno de una cuenta que ya no existe se contesta bien, y Stripe no lo repite (0223)', async () => {
    const para = 'se-fue@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Bar Que Se Borró');
    await pagar(token);
    const { organizacion_id: org } = await suscripcionDe(para);
    const [suya] = await comoDuena<{ id: string }>(
      `select stripe_suscripcion as id from estook.suscripcion where organizacion_id = $1`,
      [org],
    );
    await comoDuena(`delete from estook.suscripcion where organizacion_id = $1`, [org]);
    const cuerpo = JSON.stringify({
      id: 'evt_de_quien_se_fue',
      type: 'customer.subscription.updated',
      data: { object: { object: 'subscription', id: suya?.id } },
    });
    const firma = await firmarComoStripe(
      cuerpo,
      SECRETO_DEL_AVISO_DE_MENTIRA,
      Math.floor(ahora.getTime() / 1000),
    );
    expect(await api.despachador.avisoDeStripe(quien(), cuerpo, firma)).toEqual({
      firmaValida: true,
      resultado: 'sin_organizacion',
    });
  });

  it('y el mismo aviso dos veces se aplica una', async () => {
    const cuerpo = JSON.stringify({
      id: 'evt_repetido',
      type: 'invoice.paid',
      data: { object: { object: 'invoice' } },
    });
    const firma = await firmarComoStripe(
      cuerpo,
      SECRETO_DEL_AVISO_DE_MENTIRA,
      Math.floor(ahora.getTime() / 1000),
    );
    const primero = await api.despachador.avisoDeStripe(quien(), cuerpo, firma);
    const segundo = await api.despachador.avisoDeStripe(quien(), cuerpo, firma);
    expect(primero).toEqual({ firmaValida: true, resultado: 'sin_suscripcion' });
    expect(segundo).toEqual({ firmaValida: true, resultado: 'repetido' });
  });
});

describe('un cobro que falla', () => {
  it('siete días trabajando con el aviso, el octavo solo lectura, y cobrar lo arregla', async () => {
    const para = 'impago@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Bar Impago');
    await pagar(token);
    const { organizacion_id: org } = await suscripcionDe(para);

    await pagos.fallarElCobro(org);
    expect((await suscripcionDe(para)).estado).toBe('impago');
    const primerDia = losDatos<{ cuenta: { como: string; diasQuedan: number } }>(
      await api.consultar(token, 'quien_soy'),
    );
    expect(primerDia.cuenta).toEqual({
      como: 'impago',
      diasQuedan: 7,
      laLlevo: true,
      // Paga Pro: con Estook TPV (0120).
      conEstookTpv: true,
      enPausa: false,
    });
    losDatos(
      await api.ejecutar(token, 'crear_producto', {
        nombre: 'Aceite',
        unidad_de_uso: 'l',
        zona: 'cocina',
      }),
    );

    const antes = ahora;
    ahora = new Date(antes.getTime() + 8 * UN_DIA);
    try {
      const octavo = losDatos<{ cuenta: { como: string } }>(
        await api.consultar(token, 'quien_soy'),
      );
      expect(octavo.cuenta.como).toBe('solo_lectura');
      losDatos(await api.consultar(token, 'mis_productos'));
      expect(
        elFallo(
          await api.ejecutar(token, 'crear_producto', {
            nombre: 'Sal',
            unidad_de_uso: 'kg',
            zona: 'cocina',
          }),
        ),
      ).toBe('cuenta_en_solo_lectura');
      // Pagar sí se puede: el portal abre en solo lectura.
      losDatos(await api.ejecutar(token, 'abrir_el_portal', {}));

      await pagos.cobrar(org);
      expect((await suscripcionDe(para)).impago_desde).toBeNull();
      losDatos(
        await api.ejecutar(token, 'crear_producto', {
          nombre: 'Sal',
          unidad_de_uso: 'kg',
          zona: 'cocina',
        }),
      );
    } finally {
      ahora = antes;
    }
  });
});

describe('la cuota sigue a los locales', () => {
  it('un local más suma uno, y desde tres cada uno paga un 5 % menos (0160)', async () => {
    const para = 'grupo@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Grupo Que Crece');
    await pagar(token, 'pro', 'mes');
    expect(await suscripcionDe(para)).toMatchObject({ plan: 'pro', locales_pagados: 1 });

    // Dos locales en Pro, a 69 € cada uno: el plan no cambia por crecer.
    const conUno = losDatos<{ conUnLocalMas: { plan: string; cuota: number } }>(
      await api.consultar(token, 'mi_suscripcion'),
    );
    expect(conUno.conUnLocalMas).toEqual({ plan: 'pro', cuota: 13_800 });
    losDatos(await api.ejecutar(token, 'crear_local', { nombre: 'Segundo local' }));
    expect(await suscripcionDe(para)).toMatchObject({ plan: 'pro', locales_pagados: 2 });

    // Con el tercero, los tres a 65,55 € (el precio de grupo, lo prueba la 0142 de abajo).
    const conDos = losDatos<{ conUnLocalMas: { plan: string; cuota: number } }>(
      await api.consultar(token, 'mi_suscripcion'),
    );
    expect(conDos.conUnLocalMas).toEqual({ plan: 'pro', cuota: 19_665 });
  });
});

describe('los locales se dicen al pagar (0142)', () => {
  it('se pagan tres, crear el segundo no cambia la cuota, y «Solo tengo dos» la baja', async () => {
    const para = 'tres-locales@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Grupo De Tres');
    // Pro con tres sigue siendo Pro, con el precio de grupo (0160).
    await pagar(token, 'pro', 'mes', 3);
    const conTres = await suscripcionDe(para);
    expect(conTres).toMatchObject({ plan: 'pro', locales_pagados: 3 });
    // Stripe cobra el precio de grupo: tres a 65,55 €.
    const loDeStripe = async () =>
      (
        await comoDuena<{ importe: number }>(
          `select importe from plataforma.cuota_de_stripe where organizacion_id = $1`,
          [conTres.organizacion_id],
        )
      )[0]?.importe;
    expect(await loDeStripe()).toBe(19_665);

    // El segundo ya está pagado: la cuota no se mueve, y no se avisa de nada.
    const antes = losDatos<{ conUnLocalMas: unknown; cuota: number }>(
      await api.consultar(token, 'mi_suscripcion'),
    );
    expect(antes.conUnLocalMas).toBeNull();
    expect(antes.cuota).toBe(19_665);
    losDatos(await api.ejecutar(token, 'crear_local', { nombre: 'Segundo local' }));
    expect(await suscripcionDe(para)).toMatchObject({ plan: 'pro', locales_pagados: 3 });

    // Al final son dos: la cuota baja a los que hay, cuando lo pide quien paga.
    expect(
      losDatos<{ locales: number }>(
        await api.ejecutar(token, 'ajustar_mi_cuota_a_mis_locales', {}),
      ),
    ).toEqual({ locales: 2 });
    expect(await suscripcionDe(para)).toMatchObject({ plan: 'pro', locales_pagados: 2 });
    const despues = losDatos<{ cuota: number }>(await api.consultar(token, 'mi_suscripcion'));
    expect(despues.cuota).toBe(13_800);
    // Y Stripe vuelve al precio normal: dos a 69 €.
    expect(await loDeStripe()).toBe(13_800);
  });

  it('nunca se pagan menos de los que ya hay, ni más de diez', async () => {
    const para = 'diez@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Grupo Grande');
    expect(
      elFallo(
        await api.ejecutar(token, 'empezar_a_pagar', {
          plan: 'pro',
          intervalo: 'mes',
          locales: 11,
        }),
      ),
    ).toBe('faltan_datos');
    await pagar(token, 'pro', 'mes', 1);
    expect(await suscripcionDe(para)).toMatchObject({ plan: 'pro', locales_pagados: 1 });
  });
});

describe('Esencial y Pay, próximamente (0160)', () => {
  it('se ven, pero no se contratan ni se cambia a ellos', async () => {
    const para = 'pronto@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Bar Con Prisa');
    for (const plan of ['esencial', 'pay']) {
      expect(
        elFallo(await api.ejecutar(token, 'empezar_a_pagar', { plan, intervalo: 'mes' })),
      ).toBe('plan_proximamente');
    }
    await pagar(token, 'pro', 'mes');
    expect(
      elFallo(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pay', intervalo: 'mes' })),
    ).toBe('plan_proximamente');
    // A anual, en su mismo plan, sí.
    losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pro', intervalo: 'ano' }));
  });
});

describe('lo que toca a un plan anual se cobra hoy (0223)', () => {
  interface Cuanto {
    hoy: number;
    siguiente: { importe: number; dia: string | null } | null;
    aFavor: number;
    momento: number;
  }
  const cuanto = async (token: string, que: Record<string, string>) =>
    losDatos<Cuanto | null>(await api.consultar(token, 'cuanto_se_cobra', que));
  const losCobros = async (org: string) =>
    (
      await comoDuena<{ importe: number }>(
        `select importe from plataforma.cobro where organizacion_id = $1 order by cobrado_en, id`,
        [org],
      )
    ).map((c) => c.importe);
  const aAnual = { que: 'plan', plan: 'pro', intervalo: 'ano' };
  /** Los avisos del Stripe de mentira salen un momento después, como los de verdad. */
  const queLleguen = () => new Promise((listo) => setTimeout(listo, 150));

  it('a anual: se enseña lo que se cobra hoy, y se cobra eso', async () => {
    const para = 'a-anual@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Bar Que Pasa A Anual');
    await pagar(token);
    const { organizacion_id: org } = await suscripcionDe(para);

    const antes = await cuanto(token, aAnual);
    // 759 € menos los 69 € recién pagados, con su IVA.
    expect(antes).toMatchObject({ hoy: 83_490, siguiente: null, aFavor: 0 });
    // Mirarlo no cambia nada.
    expect(await losCobros(org)).toEqual([]);

    losDatos(
      await api.ejecutar(token, 'cambiar_de_plan', {
        plan: 'pro',
        intervalo: 'ano',
        momento: antes?.momento,
      }),
    );
    await queLleguen();
    expect(await losCobros(org)).toEqual([83_490]);

    // Un local más, pagando por años: también hoy.
    const otro = await cuanto(token, { que: 'un_local_mas' });
    expect(otro).toMatchObject({ hoy: 91_839 });
    losDatos(await api.ejecutar(token, 'crear_local', { nombre: 'Segundo' }));
    await queLleguen();
    expect(await losCobros(org)).toEqual([83_490, 91_839]);

    // Y de vuelta a mensual: hoy nada, y lo que sobra queda a su favor.
    const aMes = await cuanto(token, { que: 'plan', plan: 'pro', intervalo: 'mes' });
    expect(aMes?.hoy).toBe(0);
    expect(aMes?.aFavor).toBeGreaterThan(160_000);
    losDatos(
      await api.ejecutar(token, 'cambiar_de_plan', {
        plan: 'pro',
        intervalo: 'mes',
        momento: aMes?.momento,
      }),
    );
    expect(
      losDatos<{ aFavor: number }>(await api.consultar(token, 'mi_saldo_a_favor')).aFavor,
    ).toBe(aMes?.aFavor);
    await queLleguen();
  });

  it('de mes a mes hoy no se cobra: va en la siguiente factura, y se dice cuánto', async () => {
    const para = 'mes-a-mes@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Bar Mes A Mes');
    await pagar(token);
    const uno = await cuanto(token, { que: 'un_local_mas' });
    expect(uno?.hoy).toBe(0);
    expect(uno?.siguiente?.importe).toBeGreaterThan(0);
    expect(uno?.siguiente?.dia).not.toBeNull();
    // Con los locales que ya se pagan, no hay nada que decir.
    expect(await cuanto(token, { que: 'solo_estos' })).toBeNull();
  });

  it('si el banco no lo aprueba, ni cambia el plan ni se crea el local; al pagarlo, sí', async () => {
    const para = 'banco-que-no@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Bar Sin Saldo');
    await pagar(token);
    const { organizacion_id: org } = await suscripcionDe(para);
    pagos.laTarjetaPasa(org, false);
    expect(
      elFallo(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pro', intervalo: 'ano' })),
    ).toBe('pago_no_pasa');
    const intervalo = async () =>
      (
        await comoDuena<{ intervalo: string }>(
          `select intervalo from estook.suscripcion where organizacion_id = $1`,
          [org],
        )
      )[0]?.intervalo;
    expect(await intervalo()).toBe('mes');
    expect((await suscripcionDe(para)).estado).toBe('activa');

    // Lo paga en «Tarjeta y facturas», y el cambio entra solo con el aviso.
    await pagos.pagarElCambio(org);
    expect(await intervalo()).toBe('ano');

    expect(elFallo(await api.ejecutar(token, 'crear_local', { nombre: 'El otro' }))).toBe(
      'pago_no_pasa',
    );
    const [{ n } = { n: 0 }] = await comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.local where organizacion_id = $1`,
      [org],
    );
    expect(n).toBe(1);
    expect(await suscripcionDe(para)).toMatchObject({ estado: 'activa', locales_pagados: 1 });

    // Y si cambia de tarjeta y lo vuelve a intentar, entra y se cobra una sola vez.
    pagos.laTarjetaPasa(org, true);
    const antes = (await losCobros(org)).length;
    losDatos(await api.ejecutar(token, 'crear_local', { nombre: 'El otro' }));
    await queLleguen();
    expect(await suscripcionDe(para)).toMatchObject({ estado: 'activa', locales_pagados: 2 });
    expect(await losCobros(org)).toHaveLength(antes + 1);
  });

  it('la cifra solo la ve quien lleva la facturación', async () => {
    const sara = await api.entrar('sara@ejemplo.estook.com');
    expect(elFallo(await api.consultar(sara, 'cuanto_se_cobra', aAnual))).toBe('sin_permiso');
    expect(elFallo(await api.consultar(sara, 'mi_saldo_a_favor'))).toBe('sin_permiso');
  });
});

describe('cancelar y reanudar', () => {
  it('se cancela al acabar lo pagado, y se puede deshacer', async () => {
    const para = 'cancela@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Bar Que Cancela');
    await pagar(token);

    losDatos(await api.ejecutar(token, 'cancelar_la_suscripcion', {}));
    expect((await suscripcionDe(para)).cancela_al_acabar).toBe(true);
    // Hasta el final de lo pagado, todo sigue igual.
    losDatos(
      await api.ejecutar(token, 'crear_producto', {
        nombre: 'Café',
        unidad_de_uso: 'kg',
        zona: 'cocina',
      }),
    );

    losDatos(await api.ejecutar(token, 'reanudar_la_suscripcion', {}));
    expect((await suscripcionDe(para)).cancela_al_acabar).toBe(false);
  });

  it('quien se fue y volvió no se queda sin app por un aviso tardío de la de antes (0212)', async () => {
    const para = 'vuelve@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Bar Que Vuelve');
    await pagar(token);
    const { organizacion_id } = await suscripcionDe(para);
    const laDeAntes = await pagos.acabar(organizacion_id);
    expect((await suscripcionDe(para)).estado).toBe('solo_lectura');

    // Vuelve a contratar: paga otra vez, y la app se abre.
    await pagar(token);
    expect((await suscripcionDe(para)).estado).toBe('activa');

    // Stripe reintenta un aviso hasta tres días: llega otro de la que ya se acabó.
    await laDeAntes.otraVez();
    expect((await suscripcionDe(para)).estado).toBe('activa');
    losDatos(
      await api.ejecutar(token, 'crear_producto', {
        nombre: 'Té',
        unidad_de_uso: 'kg',
        zona: 'cocina',
      }),
    );
    // Y la de ahora sí manda: si se acaba, solo lectura.
    await pagos.acabar(organizacion_id);
    expect((await suscripcionDe(para)).estado).toBe('solo_lectura');
  });

  it('dos páginas de pago abiertas y pagadas: se queda la primera, y se avisa de la otra (0212)', async () => {
    const para = 'dos-veces@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Bar Que Paga Dos Veces');
    const abrir = async () => {
      const { url } = losDatos<{ url: string }>(
        await api.ejecutar(token, 'empezar_a_pagar', { plan: 'pro', intervalo: 'mes' }),
      );
      return new URL(url).searchParams.get('sesion') ?? '';
    };
    const [una, otra] = [await abrir(), await abrir()];
    await pagos.pagar(una);
    const { organizacion_id } = await suscripcionDe(para);
    const laDeLaCuenta = async () =>
      (
        await comoDuena<{ id: string }>(
          'select stripe_suscripcion as id from estook.suscripcion where organizacion_id = $1',
          [organizacion_id],
        )
      )[0]?.id;
    const primera = await laDeLaCuenta();
    await pagos.pagar(otra);
    expect(await laDeLaCuenta()).toBe(primera);
    expect((await suscripcionDe(para)).estado).toBe('activa');
  });

  it('quien no lleva la facturación no puede ni mirarla', async () => {
    const sara = await api.entrar('sara@ejemplo.estook.com');
    expect(elFallo(await api.consultar(sara, 'mi_suscripcion'))).toBe('sin_permiso');
    expect(elFallo(await api.ejecutar(sara, 'cancelar_la_suscripcion', {}))).toBe('sin_permiso');
  });
});

describe('el reloj', () => {
  const SECRETO = 'el-secreto-del-reloj-de-las-pruebas';

  beforeAll(async () => {
    await comoDuena(
      `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
      [SECRETO],
    );
  });

  it('sin su secreto no late', async () => {
    expect(await api.despachador.latir(quien(), null)).toBeNull();
    expect(await api.despachador.latir(quien(), 'otro')).toBeNull();
  });

  it('no baja la cuota de quien pagó locales que aún no ha creado (0142)', async () => {
    const para = 'tres-y-uno@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Grupo Que Va Poco A Poco');
    await pagar(token, 'pro', 'ano', 3);
    const antes = ahora;
    try {
      // Pasadas las ocho de Madrid, sea la hora que sea.
      ahora = new Date(Date.now());
      ahora.setUTCHours(10, 10, 0, 0);
      expect(await api.despachador.latir(quien(), SECRETO)).toMatchObject({ diario: true });
      expect((await suscripcionDe(para)).locales_pagados).toBe(3);
    } finally {
      ahora = antes;
    }
  }, 30_000);

  it('antes de las ocho solo late; después, manda el correo del impago una vez al día', async () => {
    const para = 'reloj@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Bar Del Reloj');
    await pagar(token);
    const { organizacion_id: org } = await suscripcionDe(para);
    await pagos.fallarElCobro(org);

    // Mañana, contado desde hoy de verdad: con un día fijo, la prueba caducaba sola.
    // Las horas en UTC caen antes y después de las ocho de Madrid en verano y en invierno.
    const manana = new Date(Date.now() + UN_DIA).toISOString().slice(0, 10);
    const antes = ahora;
    try {
      ahora = new Date(`${manana}T04:30:00Z`); // 06:30 en Madrid (05:30 en invierno)
      expect(await api.despachador.latir(quien(), SECRETO)).toMatchObject({ diario: false });

      ahora = new Date(`${manana}T07:10:00Z`); // 09:10 en Madrid (08:10 en invierno)
      const cuantosAntes = correo.mandados.filter((c) => c.para === para).length;
      const hecho = await api.despachador.latir(quien(), SECRETO);
      expect(hecho).toMatchObject({ diario: true, fallos: 0 });
      const suyos = correo.mandados.filter((c) => c.para === para);
      expect(suyos.length).toBe(cuantosAntes + 1);
      expect(suyos.at(-1)?.asunto).toContain('no hemos podido cobrar tu suscripción');
      expect(suyos.at(-1)?.texto).toContain('No se pierde nada');

      // El latido de la hora siguiente no lo repite.
      ahora = new Date(`${manana}T08:10:00Z`);
      expect(await api.despachador.latir(quien(), SECRETO)).toMatchObject({ diario: false });
      expect(correo.mandados.filter((c) => c.para === para).length).toBe(cuantosAntes + 1);

      const [reloj] = await comoDuena<{ ultimo_latido: string | null }>(
        `select ultimo_latido::text from plataforma.reloj`,
      );
      expect(reloj?.ultimo_latido).not.toBeNull();
    } finally {
      ahora = antes;
    }
    // Tres latidos del reloj entero, por cada cuenta de esta base: sola tarda 1,6 s, pero
    // con todas las pruebas a la vez pasó de los 5 s de fábrica (la semana entera, 18-oct).
    // Lo que mide es qué hace cada latido, no cuánto tarda.
  }, 30_000);
});

describe('la Pausa (0135)', () => {
  const SECRETO = 'el-secreto-del-reloj-de-las-pruebas';
  /** Un día a partir de hoy, en «2026-11-08». */
  const dentroDe = (dias: number) =>
    new Date(Date.now() + dias * UN_DIA).toISOString().slice(0, 10) as FechaOperativa;

  async function laPausaDe(para: string) {
    const [fila] = await comoDuena<{
      plan: string | null;
      pausa_empezo: string | null;
      vuelve_a_plan: string | null;
    }>(
      `select s.plan, s.pausa_empezo::text as pausa_empezo, s.vuelve_a_plan
         from estook.suscripcion s
         join estook.membresia m on m.organizacion_id = s.organizacion_id
         join estook.persona p on p.id = m.persona_id
        where p.correo = $1`,
      [para],
    );
    return fila;
  }

  it('al instante, en solo lectura; se vuelve cuando se quiere, y una vez al año', async () => {
    const para = 'pausa@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Chiringuito Que Pausa');
    await pagar(token, 'pro', 'mes');

    losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pausa', intervalo: 'mes' }));
    const enPausa = await laPausaDe(para);
    expect(enPausa).toMatchObject({ plan: 'pausa', vuelve_a_plan: 'pro' });
    expect(enPausa?.pausa_empezo).not.toBeNull();
    const suya = losDatos<{ pausa: { vuelveA: string } | null; noPuedePausar: string | null }>(
      await api.consultar(token, 'mi_suscripcion'),
    );
    expect(suya.pausa?.vuelveA).toBe('pro');
    // El aviso de arriba de la app lo dice como Pausa, no como algo que se debe.
    expect(
      losDatos<{ cuenta: { como: string; enPausa: boolean } }>(
        await api.consultar(token, 'quien_soy'),
      ).cuenta,
    ).toMatchObject({ como: 'solo_lectura', enPausa: true });
    // En Pausa, la cuenta es de solo lectura: es lo que se paga.
    expect(
      elFallo(
        await api.ejecutar(token, 'crear_producto', {
          nombre: 'Hielo',
          unidad_de_uso: 'kg',
          zona: 'cocina',
        }),
      ),
    ).toBe('cuenta_en_solo_lectura');

    // Volver, cuando se quiera.
    losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pro', intervalo: 'mes' }));
    expect(await laPausaDe(para)).toMatchObject({ plan: 'pro', vuelve_a_plan: null });

    // Y otra vez no: una cada doce meses.
    const otra = await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pausa', intervalo: 'mes' });
    expect(elFallo(otra)).toBe('faltan_datos');
    expect(JSON.stringify(otra)).toContain('una vez al año');
    expect(
      losDatos<{ noPuedePausar: string | null }>(await api.consultar(token, 'mi_suscripcion'))
        .noPuedePausar,
    ).toContain('una vez al año');
  });

  it('en la prueba no se pausa: no se paga nada', async () => {
    const para = 'pausa-en-prueba@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Bar En Prueba');
    await pagar(token);
    const { organizacion_id: org } = await suscripcionDe(para);
    await comoDuena(
      `update estook.suscripcion set estado = 'prueba', prueba_hasta = current_date + 5
        where organizacion_id = $1`,
      [org],
    );
    const no = await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pausa', intervalo: 'mes' });
    expect(elFallo(no)).toBe('faltan_datos');
    expect(JSON.stringify(no)).toContain('En la prueba');
  });

  it('siete días antes de los seis meses avisa, y ese día vuelve sola al plan de antes', async () => {
    await comoDuena(
      `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
      [SECRETO],
    );
    const para = 'pausa-seis-meses@correo-de-prueba.com';
    const token = await cuentaNueva(para, 'Chiringuito De Invierno');
    await pagar(token, 'pro', 'mes');
    losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pausa', intervalo: 'mes' }));
    const { organizacion_id: org } = await suscripcionDe(para);
    const antes = ahora;
    try {
      // Dentro de dos días, a siete de cumplir los seis meses: el correo.
      const dia1 = dentroDe(2);
      await comoDuena(
        `update estook.suscripcion set pausa_empezo = $2 where organizacion_id = $1`,
        [org, masMeses(masDias(dia1, 7), -6)],
      );
      ahora = new Date(`${dia1}T07:10:00Z`);
      expect(await api.despachador.latir(quien(), SECRETO)).toMatchObject({ diario: true });
      expect(correo.mandados.filter((c) => c.para === para).at(-1)?.asunto).toContain(
        'tu Pausa acaba el',
      );

      // Dentro de tres, el día que se cumplen: vuelve sola a Pro.
      const dia2 = dentroDe(3);
      await comoDuena(
        `update estook.suscripcion set pausa_empezo = $2 where organizacion_id = $1`,
        [org, masMeses(dia2, -6)],
      );
      ahora = new Date(`${dia2}T07:10:00Z`);
      expect(await api.despachador.latir(quien(), SECRETO)).toMatchObject({ diario: true });
      expect(await laPausaDe(para)).toMatchObject({ plan: 'pro', vuelve_a_plan: null });
      // El Stripe de mentira avisa del cambio por su cuenta, como el de verdad: se le espera
      // para que no llegue con la base ya cerrada.
      await new Promise((listo) => setTimeout(listo, 300));
    } finally {
      ahora = antes;
    }
  }, 30_000);
});
