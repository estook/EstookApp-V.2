import { afterEach, describe, expect, it, vi } from 'vitest';
import { losPreciosDeEstook } from '../aplicacion/pago.ts';
import {
  CLAVES_POR_BUSQUEDA,
  aFormulario,
  enTandas,
  firmarComoStripe,
  laFirmaEsDeStripe,
  pagosDeStripe,
  traducirCobro,
  traducirSuscripcion,
} from './stripe.ts';

describe('la firma de los avisos de Stripe (0048)', () => {
  const cuerpo = '{"id":"evt_1","type":"invoice.paid"}';
  const secreto = 'whsec_prueba';
  const ahora = 1_790_000_000;

  it('vale la de Stripe, con su secreto y a tiempo', async () => {
    const firma = await firmarComoStripe(cuerpo, secreto, ahora);
    expect(await laFirmaEsDeStripe(cuerpo, firma, secreto, ahora + 60)).toBe(true);
  });

  it('no vale con otro secreto, con el cuerpo tocado, ni pasados cinco minutos', async () => {
    const firma = await firmarComoStripe(cuerpo, secreto, ahora);
    expect(await laFirmaEsDeStripe(cuerpo, firma, 'whsec_otro', ahora)).toBe(false);
    expect(await laFirmaEsDeStripe(`${cuerpo} `, firma, secreto, ahora)).toBe(false);
    expect(await laFirmaEsDeStripe(cuerpo, firma, secreto, ahora + 301)).toBe(false);
  });

  it('ignora lo que no sea v1: el v0 de pruebas es el camino de un ataque de degradación', async () => {
    const buena = await firmarComoStripe(cuerpo, secreto, ahora);
    const soloV0 = buena.replace('v1=', 'v0=');
    expect(await laFirmaEsDeStripe(cuerpo, soloV0, secreto, ahora)).toBe(false);
    // Y con varias firmas (cuando se cambia el secreto), basta con que una valga.
    expect(await laFirmaEsDeStripe(cuerpo, `${buena},v1=${'0'.repeat(64)}`, secreto, ahora)).toBe(
      true,
    );
  });

  it('sin cabecera o sin secreto, no', async () => {
    expect(await laFirmaEsDeStripe(cuerpo, null, secreto, ahora)).toBe(false);
    expect(await laFirmaEsDeStripe(cuerpo, 't=1,v1=ab', '', ahora)).toBe(false);
  });
});

describe('el formulario de Stripe', () => {
  it('aplana objetos y listas, y no manda lo que no hay', () => {
    const formulario = aFormulario({
      mode: 'subscription',
      line_items: [{ price: 'price_1', quantity: 2 }],
      subscription_data: { metadata: { organizacion_id: 'org' }, trial_period_days: undefined },
      allow_promotion_codes: true,
      nada: null,
    });
    expect([...formulario.entries()]).toEqual([
      ['mode', 'subscription'],
      ['line_items[0][price]', 'price_1'],
      ['line_items[0][quantity]', '2'],
      ['subscription_data[metadata][organizacion_id]', 'org'],
      ['allow_promotion_codes', 'true'],
    ]);
  });
});

describe('la suscripción de Stripe, traducida', () => {
  it('el fin del periodo sale de su línea (desde 2025), y la tarjeta se escribe como se lee', () => {
    const traducida = traducirSuscripcion({
      id: 'sub_1',
      status: 'trialing',
      customer: 'cus_1',
      metadata: { organizacion_id: 'org-1' },
      items: {
        data: [
          {
            id: 'si_1',
            quantity: 2,
            current_period_end: 1_791_000_000,
            price: { id: 'price_1', lookup_key: 'estook-cadena-mes-v1' },
          },
        ],
      },
      trial_end: 1_791_000_000,
      cancel_at_period_end: false,
      cancel_at: null,
      default_payment_method: { card: { brand: 'mastercard', last4: '4444' } },
    });
    expect(traducida).toMatchObject({
      organizacionId: 'org-1',
      lineas: [{ id: 'si_1', clave: 'estook-cadena-mes-v1', cantidad: 2 }],
      periodoHasta: new Date(1_791_000_000_000).toISOString(),
      cancelaAlAcabar: false,
      tarjeta: 'Mastercard ···· 4444',
    });
    expect(traducida.pruebaHasta).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('lo que se le pide a Stripe (0223)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Lo que se manda en una llamada, con un Stripe que contesta lo mínimo. */
  async function loQueSeManda(
    hacer: (pagos: NonNullable<ReturnType<typeof pagosDeStripe>>) => Promise<unknown>,
    contesta: Record<string, unknown> = {},
  ): Promise<{ camino: string; campos: Record<string, string> }> {
    let visto = { camino: '', campos: {} as Record<string, string> };
    vi.stubGlobal(
      'fetch',
      vi.fn((direccion: string, opciones: { body?: string }) => {
        visto = {
          camino: new URL(direccion).pathname,
          campos: Object.fromEntries(new URLSearchParams(opciones.body)),
        };
        return Promise.resolve(new Response(JSON.stringify({ id: 'x', ...contesta })));
      }),
    );
    const pagos = pagosDeStripe('sk_test_prueba');
    if (pagos === null) throw new Error('sin pagos');
    await hacer(pagos);
    return visto;
  }

  it('subir se cobra hoy, al mes o al año, y no se cambia si no se paga; en los días gratis, nada', async () => {
    const sube = await loQueSeManda((p) =>
      p.cambiarSuscripcion('sub_1', {
        lineas: [{ id: 'si_1', cantidad: 2 }],
        momento: 1_800_000_000,
      }),
    );
    expect(sube.campos).toMatchObject({
      proration_behavior: 'always_invoice',
      payment_behavior: 'pending_if_incomplete',
      proration_date: '1800000000',
    });
    const gratis = await loQueSeManda((p) =>
      p.cambiarSuscripcion('sub_1', {
        lineas: [{ id: 'si_1', cantidad: 2 }],
        sinCobrar: true,
        momento: 1,
      }),
    );
    expect(gratis.campos['proration_behavior']).toBe('none');
    expect(gratis.campos['payment_behavior']).toBeUndefined();
    expect(gratis.campos['proration_date']).toBeUndefined();
  });

  it('el reloj cambia aunque no se cobre; con algo programado o con el IVA, o pasa o no se hace', async () => {
    const elPago = async (mas: { siNoPasa?: 'impago' | 'nada'; iva?: string }) =>
      (
        await loQueSeManda((p) =>
          p.cambiarSuscripcion('sub_1', { lineas: [{ id: 'si_1', cantidad: 2 }], ...mas }),
        )
      ).campos['payment_behavior'];
    expect(await elPago({ siNoPasa: 'impago' })).toBe('allow_incomplete');
    expect(await elPago({ siNoPasa: 'nada' })).toBe('error_if_incomplete');
    expect(await elPago({ iva: 'txr_1' })).toBe('error_if_incomplete');
  });

  it('lo que se enseña se calcula con lo mismo que se va a cambiar', async () => {
    let cuanto: unknown;
    const { camino, campos } = await loQueSeManda(
      async (p) => {
        cuanto = await p.loQueSeCobraria('sub_1', {
          lineas: [{ id: 'si_1', precio: 'price_m', cantidad: 1 }],
          momento: 1_800_000_000,
        });
      },
      { amount_due: 83_490 },
    );
    expect(camino).toBe('/v1/invoices/create_preview');
    expect(campos).toEqual({
      subscription: 'sub_1',
      'subscription_details[items][0][id]': 'si_1',
      'subscription_details[items][0][price]': 'price_m',
      'subscription_details[items][0][quantity]': '1',
      'subscription_details[proration_behavior]': 'always_invoice',
      'subscription_details[proration_date]': '1800000000',
    });
    expect(cuanto).toEqual({ total: 83_490, desglose: null });
  });

  it('el desglose de lo de hoy sale de los renglones de Stripe, y solo si suman (0232)', async () => {
    const leer = async (factura: Record<string, unknown>) => {
      let dicho: unknown = null;
      await loQueSeManda(async (p) => {
        dicho = await p.loQueSeCobraria('sub_1', {
          lineas: [{ id: 'si_1', precio: 'price_m', cantidad: 1 }],
        });
      }, factura);
      return dicho;
    };
    // Lo de la lámina 11: 40,06 − 8,70 + 6,59 de IVA = 37,95 €.
    const lines = { data: [{ amount: -870 }, { amount: 4_006 }], has_more: false };
    expect(await leer({ amount_due: 3_795, total_excluding_tax: 3_136, lines })).toEqual({
      total: 3_795,
      desglose: { nuevo: 4_006, descontado: 870, iva: 659 },
    });
    // Con un descuento puesto los renglones no suman: solo se dice el total.
    expect(await leer({ amount_due: 3_000, total_excluding_tax: 2_479, lines })).toEqual({
      total: 3_000,
      desglose: null,
    });
  });

  /** Una suscripción de Stripe con un calendario de dos fases: hoy al año, después al mes. */
  const conCalendario = (ahora: { start_date: number; end_date: number }) => ({
    id: 'sub_1',
    status: 'active',
    customer: 'cus_1',
    items: {
      data: [
        {
          id: 'si_1',
          quantity: 1,
          current_period_end: 2_000,
          price: { id: 'price_ano', lookup_key: 'estook-pro-ano-v4' },
        },
      ],
    },
    schedule: {
      id: 'sub_sched_1',
      status: 'active',
      current_phase: ahora,
      phases: [
        {
          start_date: 1_000,
          end_date: 2_000,
          items: [{ price: { id: 'price_ano' }, quantity: 1 }],
        },
        {
          start_date: 2_000,
          end_date: 3_000,
          items: [{ price: { id: 'price_mes', lookup_key: 'estook-pro-mes-v4' }, quantity: 2 }],
        },
      ],
    },
  });

  it('lo programado se lee del calendario, y el periodo siguiente ya no hay nada por llegar', () => {
    expect(
      traducirSuscripcion(conCalendario({ start_date: 1_000, end_date: 2_000 })),
    ).toMatchObject({
      lineas: [{ precio: 'price_ano' }],
      calendario: 'sub_sched_1',
      programado: {
        lineas: [{ clave: 'estook-pro-mes-v4', cantidad: 2 }],
        el: new Date(2_000_000).toISOString(),
      },
    });
    expect(
      traducirSuscripcion(conCalendario({ start_date: 2_000, end_date: 3_000 })),
    ).toMatchObject({
      calendario: 'sub_sched_1',
      programado: null,
    });
  });

  it('programar repite la fase de hoy entera, con su IVA y su descuento, y no cobra ni devuelve', async () => {
    const llamadas: { metodo: string; camino: string; campos: Record<string, string> }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((direccion: string, opciones: { method: string; body?: string }) => {
        const camino = new URL(direccion).pathname;
        llamadas.push({
          metodo: opciones.method,
          camino,
          campos: Object.fromEntries(new URLSearchParams(opciones.body)),
        });
        const contesta = camino.includes('/subscriptions/')
          ? conCalendario({ start_date: 1_000, end_date: 2_000 })
          : {
              id: 'sub_sched_1',
              current_phase: { start_date: 1_000, end_date: 2_000 },
              phases: [
                {
                  start_date: 1_000,
                  end_date: 2_000,
                  items: [{ price: 'price_ano', quantity: 1 }],
                  default_tax_rates: [{ id: 'txr_de_antes' }],
                  discounts: [{ coupon: null, discount: 'di_1', promotion_code: null }],
                },
              ],
            };
        return Promise.resolve(new Response(JSON.stringify(contesta)));
      }),
    );
    const pagos = pagosDeStripe('sk_test_prueba');
    const s = {
      ...traducirSuscripcion(conCalendario({ start_date: 1_000, end_date: 2_000 })),
      calendario: null,
    };
    await pagos?.programar(s, {
      lineas: [{ precio: 'price_mes', cantidad: 2 }],
      intervalo: 'month',
      iva: 'txr_1',
    });
    expect(llamadas.map((l) => `${l.metodo} ${l.camino}`)).toEqual([
      'POST /v1/subscription_schedules',
      'POST /v1/subscription_schedules/sub_sched_1',
      'GET /v1/subscriptions/sub_1',
    ]);
    expect(llamadas[0]?.campos).toEqual({ from_subscription: 'sub_1' });
    expect(llamadas[1]?.campos).toEqual({
      end_behavior: 'release',
      proration_behavior: 'none',
      'phases[0][items][0][price]': 'price_ano',
      'phases[0][items][0][quantity]': '1',
      'phases[0][start_date]': '1000',
      'phases[0][end_date]': '2000',
      'phases[0][default_tax_rates][0]': 'txr_de_antes',
      'phases[0][discounts][0][discount]': 'di_1',
      'phases[0][proration_behavior]': 'none',
      'phases[1][items][0][price]': 'price_mes',
      'phases[1][items][0][quantity]': '2',
      'phases[1][duration][interval]': 'month',
      'phases[1][duration][interval_count]': '1',
      'phases[1][default_tax_rates][0]': 'txr_1',
      'phases[1][discounts][0][discount]': 'di_1',
      'phases[1][proration_behavior]': 'none',
    });
  });

  const alContratar = async (pideElNif: boolean) =>
    (
      await loQueSeManda((p) =>
        p.crearPago({
          cliente: 'cus_1',
          lineas: [{ precio: 'price_1', cantidad: 1 }],
          diasDePrueba: null,
          organizacionId: 'org',
          iva: 'txr_1',
          exito: 'https://x',
          cancelar: 'https://x',
          aviso: 'x',
          cupon: null,
          conOferta: false,
          pideElNif,
          conSuFactura: false,
        }),
      )
    ).campos;

  it('cada local en su plan (0286): una línea por plan, y quitar una no espera al banco', async () => {
    const { campos } = await loQueSeManda((p) =>
      p.cambiarSuscripcion('sub_1', {
        lineas: [
          { id: 'si_1', cantidad: 2 },
          { precio: 'price_g', cantidad: 1 },
          { id: 'si_2', quitar: true },
        ],
      }),
    );
    expect(campos).toMatchObject({
      'items[0][id]': 'si_1',
      'items[0][quantity]': '2',
      'items[1][price]': 'price_g',
      'items[1][quantity]': '1',
      'items[2][id]': 'si_2',
      'items[2][deleted]': 'true',
      payment_behavior: 'error_if_incomplete',
    });
    expect(campos['items[1][id]']).toBeUndefined();
  });

  it('una factura con dos planes dice cuánto es de cada uno; lo que se abona no cuenta (0286)', () => {
    const linea = (amount: number, product: string) => ({
      amount,
      quantity: 1,
      period: { start: 1, end: 2 },
      pricing: { price_details: { product } },
    });
    const factura = (...data: unknown[]) =>
      traducirCobro({ id: 'in_1', customer: 'cus_1', amount_paid: 100, lines: { data } });
    expect(factura(linea(6_900, 'estook-pro'), linea(1_499, 'estook-gestion'))).toMatchObject({
      producto: 'estook-pro',
      partes: [
        { producto: 'estook-pro', locales: 1, importe: 6_900 },
        { producto: 'estook-gestion', locales: 1, importe: 1_499 },
      ],
    });
    expect(factura(linea(-800, 'estook-gestion'), linea(4_006, 'estook-pro'))?.partes).toEqual([]);
  });

  it('al contratar, el NIF es obligatorio', async () => {
    expect(await alContratar(true)).toMatchObject({
      'tax_id_collection[enabled]': 'true',
      'tax_id_collection[required]': 'if_supported',
      'customer_update[name]': 'auto',
    });
  });

  it('en Gestión no se pide: ni el NIF ni la dirección entera (0231)', async () => {
    const campos = await alContratar(false);
    expect(Object.keys(campos).filter((c) => c.startsWith('tax_id'))).toEqual([]);
    expect(campos).toMatchObject({ billing_address_collection: 'auto' });
  });

  it('el NIF de la factura cambia al de antes, y primero se pone el nuevo (0231)', async () => {
    const pasos: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((direccion: string, opciones: { method: string; body?: string }) => {
        const campos = new URLSearchParams(opciones.body);
        pasos.push(
          [
            opciones.method,
            new URL(direccion).pathname.replace('/v1/customers/cus_1', ''),
            campos.get('type') ?? '',
            campos.get('value') ?? campos.get('name') ?? '',
          ]
            .filter((x) => x !== '')
            .join(' '),
        );
        const hay = { id: 'txi_viejo', value: 'A11111111' };
        return Promise.resolve(new Response(JSON.stringify({ data: [hay] })));
      }),
    );
    await pagosDeStripe('sk_test_prueba')?.ponerLaFactura('cus_1', {
      nif: 'B12345674',
      nombre: 'Bar Sol, S. L.',
      linea: 'Calle Mayor 1',
      codigoPostal: '28013',
      municipio: 'Madrid',
      provincia: 'Madrid',
    });
    expect(pasos).toEqual([
      'GET /tax_ids',
      'POST /tax_ids es_cif B12345674',
      'DELETE /tax_ids/txi_viejo',
      'POST Bar Sol, S. L.',
    ]);
  });
});

describe('el catálogo de Stripe, con todos los precios por hacer (10-dic)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('enTandas parte la lista sin perder ni repetir nada', () => {
    expect(enTandas([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(enTandas([], 10)).toEqual([]);
  });

  it('busca los precios de diez en diez, que es lo más que deja Stripe, y los crea todos', async () => {
    const hacenFalta = losPreciosDeEstook();
    // Lo que había pasado: más de diez precios por hacer a la vez.
    expect(hacenFalta.length).toBeGreaterThan(CLAVES_POR_BUSQUEDA);
    const busquedas: number[] = [];
    const creados: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((direccion: string, opciones: { method: string; body?: string }) => {
        const url = new URL(direccion);
        const responder = (cuerpo: unknown, estado = 200) =>
          Promise.resolve(new Response(JSON.stringify(cuerpo), { status: estado }));
        if (opciones.method === 'GET' && url.pathname === '/v1/prices') {
          const claves = [...url.searchParams.keys()].filter((k) => k.startsWith('lookup_keys'));
          busquedas.push(claves.length);
          if (claves.length > CLAVES_POR_BUSQUEDA)
            return responder({ error: { message: 'too many lookup_keys' } }, 400);
          return responder({ data: [] });
        }
        if (opciones.method === 'POST' && url.pathname === '/v1/prices') {
          const clave = new URLSearchParams(opciones.body).get('lookup_key') ?? '';
          creados.push(clave);
          return responder({ id: `price_${clave}` });
        }
        if (opciones.method === 'GET') return responder({ data: [] });
        return responder({ id: 'algo', secret: 'whsec_x', url: 'https://x' });
      }),
    );
    const pagos = pagosDeStripe('sk_test_prueba');
    if (pagos === null) throw new Error('sin pagos');
    const catalogo = await pagos.prepararCatalogo(
      null,
      {
        aviso: 'https://api/stripe/aviso',
        privacidad: 'https://estook.com/privacidad/',
        condiciones: 'https://estook.com/condiciones/',
        vuelta: 'https://app/#/ajustes/suscripcion',
      },
      hacenFalta,
    );
    expect(busquedas.every((n) => n <= CLAVES_POR_BUSQUEDA)).toBe(true);
    expect(busquedas.reduce((a, b) => a + b, 0)).toBe(hacenFalta.length);
    expect(creados.sort()).toEqual(hacenFalta.map((p) => p.clave).sort());
    expect(Object.keys(catalogo.precios).sort()).toEqual(creados);
  });
});
