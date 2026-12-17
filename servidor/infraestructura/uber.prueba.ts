import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  centimosDeE5,
  cuerpoDeLaPausa,
  cuerpoDelAlta,
  cuerpoDelRechazo,
  cuerpoDelRetraso,
  cuerpoDelTiempo,
  DOMINIOS_DE_UBER,
  elPedidoDeUber,
  entornoDeUber,
  firmarComoUber,
  laFirmaEsDeUber,
  laIntegracionEstaActiva,
  lasTiendasDelDueno,
  lasTiendasDeUber,
  laTiendaDelLocal,
  leerElAvisoDeUber,
  MOTIVOS_DE_RECHAZO,
  UberNoContesta,
  UberNoLoAcepta,
  uberDeVerdad,
} from './uber.ts';

/** El aviso de ejemplo de la referencia («Order Webhook Event Types», `orders.notification`). */
const AVISO = JSON.stringify({
  event_id: 'a7a26ff2-e851-45b6-9634-d595f45458b7',
  event_type: 'orders.notification',
  event_time: 1729651095000,
  resource_href: 'https://api.uber.com/v1/delivery/order/1676a555-1a6f-4d49-be91-c9bb8f94af49',
  meta: {
    user_id: 'a169451c-8525-4352-b8ca-070dd449a1a5',
    resource_id: '4d5215ed-38bb-48ed-879a-fdb9ca58522f',
    status: 'pos',
  },
  webhook_meta: {
    client_id: '5b3fa7ba-57d3-4017-a65b-d57dcd2db643',
    webhook_config_id: 'eats-restaurant-order-experience.order-webhooks',
    webhook_msg_timestamp: 1729651095,
    webhook_msg_uuid: 'b667bd06-2753-44ae-8f60-26df8d351d0f',
  },
});

/** El pedido de ejemplo de la referencia (`GetOrder`, «For Restaurants»), con lo que se usa. */
const PEDIDO = {
  order: {
    id: 'bd1ed236-ee79-11ed-a05b-0242ac12A003',
    display_id: '2A003',
    external_id: 'UBER_EATS_ORDER_1',
    state: 'CREATED',
    status: 'ACTIVE',
    preparation_status: 'PREPARING',
    ordering_platform: 'UBER_EATS',
    fulfillment_type: 'DELIVERY_BY_UBER',
    customers: [
      {
        id: '9ae8779e-1cd7-5322-86b6-d7955afd051b',
        name: { display_name: 'Uber L', first_name: 'Uber', last_name: 'L' },
        contact: { phone: { number: '+1-800-999-9999', pin_code: '888 52 337' } },
        is_primary_customer: true,
      },
    ],
    carts: [
      {
        id: 'string',
        items: [
          {
            id: 'pizza_cheese',
            title: 'Cheese Pizza 18',
            quantity: { amount: 1 },
            customer_request: {
              allergy: { allergens: ['PEANUTS'], instructions: 'I am allergic to peanuts.' },
              special_instructions: 'Add extra sauce',
            },
            selected_modifier_groups: [
              {
                id: '18_pizza_toppings',
                title: 'Pizza Toppings for 18"',
                selected_items: [
                  { id: 'pepperoni', title: 'Pepperoni', quantity: { amount: 2 } },
                  { id: 'olives', title: 'Olives', quantity: { amount: 1 } },
                ],
                removed_items: [],
              },
            ],
          },
        ],
        special_instructions: 'Please add extra sauce.',
      },
    ],
    payment: {
      payment_detail: {
        order_total: {
          gross: { amount_e5: 750000, currency_code: 'USD', formatted: '$7.50' },
        },
      },
    },
    store_instructions: 'add example ketchup',
    preparation_time: {
      ready_for_pickup_time_secs: 500,
      source: 'PREDICTED_BY_UBER',
      ready_for_pickup_time: '2016-09-01T10:11:12.123456-0500',
    },
    failure_info: { reason: 'POS_DENIED' },
  },
};

describe('la firma de los avisos de Uber (0183)', () => {
  const secreto = 'secreto-de-prueba';

  it('es la de su guía: HMAC-SHA256 del cuerpo con el secreto del cliente, en hex y minúsculas', async () => {
    const suya = createHmac('sha256', secreto).update(AVISO).digest('hex');
    expect(await laFirmaEsDeUber(AVISO, suya, secreto)).toBe(true);
    expect(await firmarComoUber(AVISO, secreto)).toBe(suya);
  });

  it('no vale con otro secreto, con otro cuerpo, en mayúsculas ni sin cabecera', async () => {
    const buena = await firmarComoUber(AVISO, secreto);
    expect(await laFirmaEsDeUber(AVISO, buena, 'otro')).toBe(false);
    expect(await laFirmaEsDeUber(`${AVISO} `, buena, secreto)).toBe(false);
    expect(await laFirmaEsDeUber(AVISO, buena.toUpperCase(), secreto)).toBe(false);
    expect(await laFirmaEsDeUber(AVISO, null, secreto)).toBe(false);
    expect(await laFirmaEsDeUber(AVISO, buena, '')).toBe(false);
  });
});

describe('el aviso, leído', () => {
  it('saca su id, su tipo, el pedido de `meta.resource_id` y la tienda de `meta.user_id`', () => {
    const aviso = leerElAvisoDeUber(AVISO);
    expect(aviso).toMatchObject({
      id: 'a7a26ff2-e851-45b6-9634-d595f45458b7',
      tipo: 'orders.notification',
      seAtiende: true,
      recurso: '4d5215ed-38bb-48ed-879a-fdb9ca58522f',
      tienda: 'a169451c-8525-4352-b8ca-070dd449a1a5',
    });
    expect(aviso?.momento?.toISOString()).toBe('2024-10-23T02:38:15.000Z');
  });

  it('un tipo que no se atiende se lee igual, pero no se atiende', () => {
    const aviso = leerElAvisoDeUber(
      JSON.stringify({ event_id: 'x', event_type: 'delivery.state_changed', meta: {} }),
    );
    expect(aviso).toMatchObject({ seAtiende: false, recurso: null });
  });

  it('sin id o sin tipo, o sin ser JSON, no es un aviso', () => {
    expect(leerElAvisoDeUber('{"event_type":"orders.notification"}')).toBeNull();
    expect(leerElAvisoDeUber('{"event_id":"x"}')).toBeNull();
    expect(leerElAvisoDeUber('no es json')).toBeNull();
  });
});

describe('el pedido, traducido', () => {
  it('lleva el código, el cliente, los platos con sus opciones, notas y alergias, y el total', () => {
    const p = elPedidoDeUber(PEDIDO);
    expect(p).toMatchObject({
      id: 'bd1ed236-ee79-11ed-a05b-0242ac12A003',
      codigo: '2A003',
      programado: false,
      paraCuando: null,
      entrega: 'DELIVERY_BY_UBER',
      cliente: 'Uber L',
      totalCentimos: 750,
      porQueFallo: 'POS_DENIED',
    });
    expect(p?.platos).toEqual([
      {
        // Su id en la carta y lo elegido, para unirlo a su plato de Estook (0193).
        id: 'pizza_cheese',
        elegidas: [
          { id: 'pepperoni', cantidad: 2 },
          { id: 'olives', cantidad: 1 },
        ],
        nombre: 'Cheese Pizza 18',
        cantidad: 1,
        opciones: ['2 × Pepperoni', 'Olives'],
        nota: 'Add extra sauce',
        alergia: 'I am allergic to peanuts.',
      },
    ]);
    expect(p?.notas).toBe('Please add extra sauce. · add example ketchup');
    expect(p?.listoA?.toISOString()).toBe('2016-09-01T15:11:12.123Z');
  });

  it('el programado lleva para cuándo', () => {
    const programado = {
      order: {
        ...PEDIDO.order,
        status: 'SCHEDULED',
        scheduled_order_target_delivery_time_range: {
          start_time: '2026-12-12T20:30:00+01:00',
          end_time: '2026-12-12T20:45:00+01:00',
        },
      },
    };
    const p = elPedidoDeUber(programado);
    expect(p?.programado).toBe(true);
    expect(p?.paraCuando?.toISOString()).toBe('2026-12-12T19:30:00.000Z');
  });

  it('sin id no es un pedido; sin nada más, se lee con lo que hay', () => {
    expect(elPedidoDeUber({ order: {} })).toBeNull();
    expect(elPedidoDeUber(null)).toBeNull();
    expect(elPedidoDeUber({ order: { id: 'abcdefgh' } })).toMatchObject({
      codigo: 'ABCDE',
      cliente: null,
      platos: [],
      notas: null,
      totalCentimos: null,
    });
  });

  it('`amount_e5` es el importe por 100 000', () => {
    expect(centimosDeE5(750000)).toBe(750);
    expect(centimosDeE5(1234567)).toBe(1235);
    expect(centimosDeE5('750000')).toBeNull();
  });
});

describe('lo que se manda a Uber', () => {
  it('los cuatro motivos de la maqueta, con su tipo de la lista de Uber', () => {
    expect(MOTIVOS_DE_RECHAZO).toEqual({
      falta_un_plato: 'ITEM_ISSUE',
      cocina_a_tope: 'RESTAURANT_TOO_BUSY',
      vamos_a_cerrar: 'KITCHEN_CLOSED',
      otro: 'OTHER',
    });
    expect(cuerpoDelRechazo('cocina_a_tope').deny_reason.type).toBe('RESTAURANT_TOO_BUSY');
  });

  it('el tiempo, en segundos y hasta 3 horas; el retraso, hasta 30 minutos', () => {
    expect(cuerpoDelTiempo(15)).toEqual({ default_prep_time: 900 });
    expect(cuerpoDelTiempo(500)).toEqual({ default_prep_time: 10_800 });
    const hasta = new Date('2026-12-12T21:00:00Z');
    expect(cuerpoDelRetraso(20, hasta)).toEqual({
      delay_config: { delay_until: '2026-12-12T21:00:00.000Z', delay_duration: 1200 },
    });
    expect(cuerpoDelRetraso(45, hasta).delay_config.delay_duration).toBe(1800);
  });

  it('pausar lleva siempre hasta cuándo', () => {
    const hasta = new Date('2026-12-12T21:00:00Z');
    expect(cuerpoDeLaPausa(hasta)).toMatchObject({
      status: 'OFFLINE',
      is_offline_until: '2026-12-12T21:00:00.000Z',
    });
  });

  it('el alta hace a Estook el que acepta, sin aceptar a mano en Uber, con los avisos 1.0.0', () => {
    expect(cuerpoDelAlta('local-1')).toMatchObject({
      integrator_store_id: 'local-1',
      is_order_manager: true,
      require_manual_acceptance: false,
      webhooks_config: { webhooks_version: '1.0.0' },
    });
  });
});

describe('la tienda del local', () => {
  const tiendas = lasTiendasDeUber({
    data: [
      {
        id: 't1',
        name: 'IKATZ',
        location: {
          street_address_line_one: 'Calle Mayor 12',
          city: 'Bilbao',
          postal_code: '48001',
        },
      },
      {
        id: 't2',
        name: 'IKATZ',
        location: { street_address_line_one: 'Gran Vía 3', city: 'Bilbao', postal_code: '48009' },
      },
      { name: 'sin id' },
    ],
  });

  it('se leen las que traen su id', () => {
    expect(tiendas.map((t) => t.id)).toEqual(['t1', 't2']);
  });

  it('se propone la de la misma calle y el mismo código postal, nunca por el nombre', () => {
    expect(laTiendaDelLocal(tiendas, { calle: 'calle mayor, 12', codigoPostal: '48001' })).toBe(
      't1',
    );
    expect(
      laTiendaDelLocal(tiendas, { calle: 'Calle Mayor 12', codigoPostal: '28001' }),
    ).toBeNull();
    expect(laTiendaDelLocal(tiendas, { calle: null, codigoPostal: null })).toBeNull();
  });

  it('con una sola tienda y el local sin dirección, se propone esa', () => {
    expect(laTiendaDelLocal(tiendas.slice(0, 1), { calle: null, codigoPostal: null })).toBe('t1');
  });
});

describe('el de verdad', () => {
  it('sin las dos claves no hay Uber, y el entorno es «pruebas» de fábrica', () => {
    expect(uberDeVerdad('', 'x')).toBeNull();
    expect(uberDeVerdad('x', undefined)).toBeNull();
    expect(uberDeVerdad('id', 'secreto', undefined)?.entorno).toBe('pruebas');
    expect(entornoDeUber('real')).toBe('real');
    expect(entornoDeUber('produccion')).toBe('pruebas');
  });

  it('manda al dueño a entrar en Uber con su alcance, la vuelta y el estado', () => {
    const uber = uberDeVerdad('mi-id', 'secreto', 'pruebas');
    const direccion = new URL(uber?.direccionParaConectar('https://x.test/vuelta', 'e1') ?? '');
    expect(direccion.origin).toBe(DOMINIOS_DE_UBER.pruebas.autorizar);
    expect(direccion.searchParams.get('scope')).toBe('eats.pos_provisioning');
    expect(direccion.searchParams.get('client_id')).toBe('mi-id');
    expect(direccion.searchParams.get('redirect_uri')).toBe('https://x.test/vuelta');
    expect(direccion.searchParams.get('state')).toBe('e1');
    // Que pida la cuenta aunque el navegador recuerde otra (0189; referencia «Get User Authorization»).
    expect(direccion.searchParams.get('prompt')).toBe('login');
  });

  it('lee si Estook ya está integrado en la tienda, con el nombre de hoy y el de antes (0189)', () => {
    expect(laIntegracionEstaActiva({ store_id: 't', integration_enabled: true })).toBe(true);
    expect(laIntegracionEstaActiva({ pos_integration_enabled: true })).toBe(true);
    expect(laIntegracionEstaActiva({ integration_enabled: false })).toBe(false);
    expect(laIntegracionEstaActiva(null)).toBe(false);
  });
});

describe('las tiendas del dueño (0187)', () => {
  const API = 'https://test-api.uber.com';
  const unaTienda = (id: string) => ({
    store_id: id,
    name: `Tienda ${id}`,
    location: { address: 'Calle Mayor 12', city: 'Bilbao', postal_code: '48001' },
  });

  it('primero las de la guía del alta (/v1/eats/stores), por páginas', async () => {
    const pedidas: string[] = [];
    const tiendas = await lasTiendasDelDueno((direccion) => {
      pedidas.push(direccion);
      return Promise.resolve(
        direccion.includes('start_key=sigue')
          ? { stores: [unaTienda('t2')] }
          : { next_key: 'sigue', stores: [unaTienda('t1')] },
      );
    }, API);
    expect(tiendas.map((t) => t.id)).toEqual(['t1', 't2']);
    expect(tiendas[0]?.calle).toBe('Calle Mayor 12');
    expect(pedidas).toEqual([`${API}/v1/eats/stores`, `${API}/v1/eats/stores?start_key=sigue`]);
  });

  it('si esa no trae ninguna, las de /v1/delivery/stores: antes solo se miraba esta', async () => {
    const tiendas = await lasTiendasDelDueno(
      (direccion) =>
        Promise.resolve(
          direccion.endsWith('/v1/eats/stores')
            ? { stores: [] }
            : { data: [{ id: 'd1', name: 'IKATZ', location: {} }] },
        ),
      API,
    );
    expect(tiendas.map((t) => t.id)).toEqual(['d1']);
  });

  it('si Uber rechaza una, se mira la otra; si rechaza las dos, se dice el primer rechazo', async () => {
    const rechazo = new UberNoLoAcepta(403, 'unauthorized', 'scope');
    const deLaOtra = await lasTiendasDelDueno(
      (direccion) =>
        direccion.includes('/eats/')
          ? Promise.reject(rechazo)
          : Promise.resolve({ data: [{ id: 'd1', name: 'IKATZ' }] }),
      API,
    );
    expect(deLaOtra.map((t) => t.id)).toEqual(['d1']);
    await expect(
      lasTiendasDelDueno(
        (direccion) =>
          Promise.reject(
            direccion.includes('/eats/') ? rechazo : new UberNoLoAcepta(404, null, 'no'),
          ),
        API,
      ),
    ).rejects.toBe(rechazo);
  });

  it('si Uber no contesta, no se sigue preguntando', async () => {
    let veces = 0;
    await expect(
      lasTiendasDelDueno(() => {
        veces += 1;
        return Promise.reject(new UberNoContesta(503, 'caído'));
      }, API),
    ).rejects.toBeInstanceOf(UberNoContesta);
    expect(veces).toBe(1);
  });
});
