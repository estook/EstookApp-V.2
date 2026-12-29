import { expect } from 'vitest';
import { PLANES, claveDelPrecio } from '@estook/dominio';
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
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * Lo común de las dos vueltas de `stripe:probar` (0222, 0223): Estook entero contra el Stripe de prueba
 * de verdad, cada una con su base, su cliente y su reloj, para que vayan a la vez.
 */
export const CLAVE = (variable('STRIPE_CLAVE_DE_PRUEBA') ?? '').trim();
export const HAY_CLAVE = /^(sk|rk)_test_/.test(CLAVE);

type Objeto = Record<string, unknown>;
export const DIA = 86_400;
export const UNA_HORA = 3_600;
export const PRO = PLANES.find((p) => p.codigo === 'pro')?.alMesPorLocal ?? 0;

/** Hablar con Stripe a pelo, para lo que en la vida real hacen el cliente, el banco y el calendario. */
export async function stripe<T = Objeto>(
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

/** Una vuelta: `montar` antes, `quitar` después. `nombre` la separa de la otra en Stripe. */
export function unaVuelta(nombre: string) {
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

  /** El reloj de Stripe y su cliente: lo que en la vida real son el calendario y quien paga. */
  async function abrirElReloj(): Promise<void> {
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
  }

  /** Lo que el código ha creado en Stripe para esta vuelta: para firmar sus avisos y quitarlo al final. */
  async function apuntarElCatalogo() {
    const [catalogo] = await consulta<{
      precios: Record<string, string>;
      iva: string;
      portal: string;
      aviso: string;
      aviso_secreto: string;
    }>(`select precios, iva, portal, aviso, aviso_secreto from plataforma.stripe`);
    if (catalogo === undefined) throw new Error('No se ha guardado el catálogo');
    ({ aviso, portal, aviso_secreto: secreto } = catalogo);
    return catalogo;
  }

  /**
   * Adelantar el reloj de Stripe y esperar a que haga lo suyo. Un año va por partes: de una vez, Stripe
   * no deja pasar de dos periodos del precio más corto, que es el mensual de lo programado.
   */
  async function adelantar(segundos: number): Promise<void> {
    const DE_UNA_VEZ = 55 * DIA;
    if (segundos > DE_UNA_VEZ) {
      await adelantar(DE_UNA_VEZ);
      await adelantar(segundos - DE_UNA_VEZ);
      return;
    }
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
  async function comoSiPagaraEnSuPagina(
    diasGratis: number | null,
    intervalo: 'mes' | 'ano' = 'mes',
    plan: 'gestion' | 'pro' = 'pro',
    /** El que llevaba puesto su página de pago (0247). */
    cupon: string | null = null,
  ): Promise<void> {
    const [catalogo] = await consulta<{ precios: Record<string, string>; iva: string }>(
      `select precios, iva from plataforma.stripe where modo = 'prueba'`,
    );
    const tarjeta = await stripe<{ id: string }>('POST', '/payment_methods/pm_card_visa/attach', {
      customer: cliente,
    });
    const clave = losPreciosDeEstook().find(
      (p) => p.clave === claveDelPrecio(plan, intervalo),
    )?.clave;
    await stripe('POST', '/subscriptions', {
      customer: cliente,
      items: [{ price: catalogo?.precios[clave ?? ''], quantity: 1 }],
      default_tax_rates: [catalogo?.iva],
      default_payment_method: tarjeta.id,
      metadata: { organizacion_id: organizacion },
      ...(cupon === null ? {} : { discounts: [{ coupon: cupon }] }),
      ...(diasGratis === null
        ? {}
        : {
            trial_period_days: diasGratis,
            trial_settings: { end_behavior: { missing_payment_method: 'cancel' } },
          }),
    });
  }

  async function montar(): Promise<void> {
    // Una dirección que no es la de Estook: nunca se toca el aviso de la API de verdad.
    process.env['API_PUBLICA'] = `https://estook.com/comprobacion-${String(empezo)}-${nombre}`;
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
        contrasena: 'Una frase que me sé, 1',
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
  }

  async function quitar(): Promise<void> {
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
  }

  return {
    montar,
    quitar,
    consulta,
    laFila,
    queLleguenLosAvisos,
    abrirElReloj,
    apuntarElCatalogo,
    adelantar,
    alSiguienteCobro,
    losCobros,
    conLaTarjeta,
    comoSiPagaraEnSuPagina,
    ejecutar: (comando: string, entrada: Record<string, unknown>) =>
      api.ejecutar(token, comando, entrada),
    consultar: (que: string, entrada: Record<string, string> = {}) =>
      api.consultar(token, que, entrada),
    get cliente() {
      return cliente;
    },
    get aviso() {
      return aviso;
    },
    get organizacion() {
      return organizacion;
    },
  };
}

interface Cuanto {
  cuando: 'hoy' | 'al_acabar';
  hoy: number;
  siguiente: { importe: number; dia: string | null } | null;
  quita: string | null;
  momento: number;
  pideElNif: boolean;
  desglose: { nuevo: number; descontado: number; iva: number } | null;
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
export function laPantalla(v: ReturnType<typeof unaVuelta>) {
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
    async cambiarA(
      plan: string,
      intervalo: 'mes' | 'ano',
      factura?: { nif: string; nombre: string; direccion: string },
    ): Promise<Cuanto> {
      const visto = await cuanto({ que: 'plan', plan, intervalo });
      const nuevos = await losNuevos(async () =>
        losDatos(
          await v.ejecutar('cambiar_de_plan', {
            plan,
            intervalo,
            momento: visto.momento,
            ...(factura === undefined ? {} : { factura }),
          }),
        ),
      );
      expect(nuevos).toEqual(visto.hoy === 0 ? [] : [visto.hoy]);
      return visto;
    },
    async empezar(
      intervalo: 'mes' | 'ano' = 'mes',
      plan: 'gestion' | 'pro' = 'pro',
      cupon: string | null = null,
    ) {
      losDatos(await v.ejecutar('empezar_a_pagar', { plan, intervalo: 'mes' }));
      await v.apuntarElCatalogo();
      await v.abrirElReloj();
      await v.comoSiPagaraEnSuPagina(null, intervalo, plan, cupon);
      await v.queLleguenLosAvisos();
      expect(await v.laFila()).toMatchObject({ estado: 'activa', plan, intervalo });
      expect(await v.losCobros()).toHaveLength(1);
    },
    async sinSaldo() {
      const { balance } = await stripe<{ balance: number }>('GET', `/customers/${v.cliente}`);
      expect(balance).toBe(0);
    },
  };
}
