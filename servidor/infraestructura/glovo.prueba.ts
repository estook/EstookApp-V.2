import { afterEach, describe, expect, it, vi } from 'vitest';
import { unPedidoDeGlovo } from './glovo-de-mentira.ts';
import {
  GlovoNoContesta,
  GlovoNoLoAcepta,
  SERVIDORES_DE_GLOVO,
  cuerpoDeCancelar,
  cuerpoDeCerrar,
  elPedidoDeGlovo,
  entornoDeGlovo,
  enUtc,
  glovoDeVerdad,
  laCancelacionDeGlovo,
  laClaveEsDeGlovo,
  laHoraDeGlovo,
  leerElAviso,
} from './glovo.ts';

/** El ejemplo del _Order model_ de su referencia, con lo que importa aquí. */
const DEL_EJEMPLO = {
  order_id: '12345',
  store_id: 'your-store-id',
  order_time: '2018-06-08 14:24:53',
  estimated_pickup_time: '2018-06-08 14:45:44',
  utc_offset_minutes: '60',
  payment_method: 'CASH',
  currency: 'EUR',
  order_code: 'BA7DWBUL',
  allergy_info: 'I am allergic to tomato',
  estimated_total_price: 3080,
  partner_discounts_products: 1550,
  partner_discounted_products_total: 1530,
  customer: { name: 'Waldo', phone_number: 'N/A', hash: 'x', invoicing_details: null },
  products: [
    {
      id: 'pd1',
      purchased_product_id: 'A1',
      quantity: 2,
      price: 1000,
      name: 'Burger',
      attributes: [{ id: 'at1', quantity: 2, price: 300, name: 'Extra meat' }],
    },
  ],
  pick_up_code: '433',
  is_picked_up_by_customer: false,
  cutlery_requested: true,
  service_fee: null,
  un_campo_que_glovo_anade_manana: { lo: 'que sea' },
};

describe('Glovo · la clave', () => {
  it('la de Estook, tal cual y sin «Bearer», y en tiempo constante', () => {
    expect(laClaveEsDeGlovo('la-clave', 'la-clave')).toBe(true);
    expect(laClaveEsDeGlovo(' la-clave ', 'la-clave')).toBe(true);
    expect(laClaveEsDeGlovo('Bearer la-clave', 'la-clave')).toBe(false);
    expect(laClaveEsDeGlovo('la-clavf', 'la-clave')).toBe(false);
    expect(laClaveEsDeGlovo(null, 'la-clave')).toBe(false);
    // Sin clave puesta, nada pasa por suyo.
    expect(laClaveEsDeGlovo('', '')).toBe(false);
  });

  it('el servidor de pruebas es lo de fábrica', () => {
    expect(entornoDeGlovo(undefined)).toBe('pruebas');
    expect(entornoDeGlovo('real')).toBe('real');
    expect(SERVIDORES_DE_GLOVO.pruebas).toBe('https://stageapi.glovoapp.com');
    expect(SERVIDORES_DE_GLOVO.real).toBe('https://api.glovoapp.com');
  });
});

describe('Glovo · el pedido', () => {
  it('lee el ejemplo de su referencia, y lo que no conoce no lo rompe', () => {
    const p = elPedidoDeGlovo(DEL_EJEMPLO);
    expect(p).not.toBeNull();
    expect(p?.id).toBe('12345');
    expect(p?.tienda).toBe('your-store-id');
    expect(p?.codigo).toBe('BA7DWBUL');
    expect(p?.codigoDeRecogida).toBe('433');
    expect(p?.quienLoLleva).toBe('glovo');
    expect(p?.pagaElRepartidor).toBe(true);
    expect(p?.alergia).toBe('I am allergic to tomato');
    expect(p?.cubiertos).toBe(true);
    // Lo que vende el local: los productos y sus extras menos lo que descuenta él (3.080 − 1.550).
    expect(p?.totalCentimos).toBe(1530);
    expect(p?.platos).toEqual([
      {
        id: 'pd1',
        nombre: 'Burger',
        cantidad: 2,
        precio: 1000,
        extras: [{ nombre: 'Extra meat', cantidad: 2, precio: 300 }],
        dentro: [],
      },
    ]);
    // Con su repartidor no hay dirección ni teléfono que guardar.
    expect(p?.direccion).toBeNull();
    expect(p?.telefono).toBeNull();
  });

  it('las horas van en la del local, con su diferencia aparte', () => {
    expect(laHoraDeGlovo('2018-06-08 14:45:44', '60')?.toISOString()).toBe(
      '2018-06-08T13:45:44.000Z',
    );
    expect(laHoraDeGlovo('2026-07-01 21:52:00', '120')?.toISOString()).toBe(
      '2026-07-01T19:52:00.000Z',
    );
    // Sin la diferencia no se supone ninguna.
    expect(laHoraDeGlovo('2018-06-08 14:45:44', undefined)).toBeNull();
    expect(laHoraDeGlovo('mañana', '60')).toBeNull();
  });

  it('sin `order_id` o sin `store_id` no es un pedido', () => {
    expect(elPedidoDeGlovo({ ...DEL_EJEMPLO, order_id: undefined })).toBeNull();
    expect(elPedidoDeGlovo({ ...DEL_EJEMPLO, store_id: '' })).toBeNull();
    expect(elPedidoDeGlovo(null)).toBeNull();
    expect(leerElAviso('no es json')).toBeNull();
  });

  it('el reparto del local trae su dirección, su teléfono y lo que paga el cliente', () => {
    const p = elPedidoDeGlovo({
      ...DEL_EJEMPLO,
      delivery_address: { label: 'Calle Mayor 1, Bilbao', latitude: 43.2, longitude: -2.9 },
      customer: { name: 'Waldo Pérez', phone_number: '+34666666666' },
      total_customer_to_pay: 1830,
      customer_cash_payment_amount: 5000,
    });
    expect(p?.quienLoLleva).toBe('local');
    expect(p?.direccion).toBe('Calle Mayor 1, Bilbao');
    expect(p?.telefono).toBe('+34666666666');
    expect(p?.pagaElClienteCentimos).toBe(1830);
    expect(p?.pagaConCentimos).toBe(5000);
  });

  it('lo recoge el cliente, y la alergia vacía no se enseña', () => {
    const p = elPedidoDeGlovo({ ...DEL_EJEMPLO, is_picked_up_by_customer: true, allergy_info: '' });
    expect(p?.quienLoLleva).toBe('cliente');
    expect(p?.alergia).toBeNull();
  });

  it('la ventana para mover la hora, solo si Glovo la da', () => {
    const p = elPedidoDeGlovo({
      ...DEL_EJEMPLO,
      preparation_time_adjustments: {
        min_preparation_time: '2026-12-03 09:00:00',
        max_preparation_time: '2026-12-03 10:00:00',
      },
    });
    expect(p?.ventana?.desde.toISOString()).toBe('2026-12-03T08:00:00.000Z');
    expect(p?.ventana?.hasta.toISOString()).toBe('2026-12-03T09:00:00.000Z');
    expect(elPedidoDeGlovo(DEL_EJEMPLO)?.ventana).toBeNull();
  });

  it('el de mentira es el mismo modelo que el de verdad', () => {
    const p = elPedidoDeGlovo(unPedidoDeGlovo('987', 'EST-7K2QX9'));
    expect(p?.tienda).toBe('EST-7K2QX9');
    expect(p?.codigoDeRecogida).toBe('433');
    expect(p?.pagaElRepartidor).toBe(false);
  });
});

describe('Glovo · lo que cancela', () => {
  it('con su motivo y si paga los platos', () => {
    expect(
      laCancelacionDeGlovo({
        order_id: '12345',
        store_id: 'tienda',
        cancel_reason: 'USER_ERROR',
        payment_strategy: 'PAY_PRODUCTS',
      }),
    ).toEqual({ id: '12345', tienda: 'tienda', motivo: 'USER_ERROR', pagaLosPlatos: true });
    // Sin decir si paga, no se supone.
    expect(laCancelacionDeGlovo({ order_id: 1, store_id: 't' })?.pagaLosPlatos).toBeNull();
  });

  it('los motivos del local son los de su lista, y «Otro motivo» va sin motivo', () => {
    expect(cuerpoDeCancelar('falta_un_plato')).toEqual({ reason: 'ITEM_UNAVAILABLE' });
    expect(cuerpoDeCancelar('cocina_a_tope')).toEqual({ reason: 'TOO_BUSY' });
    expect(cuerpoDeCancelar('vamos_a_cerrar')).toEqual({ reason: 'CLOSED' });
    expect(cuerpoDeCancelar('otro')).toEqual({});
  });

  it('las horas que se le mandan, en UTC y con su diferencia', () => {
    const hora = new Date('2026-10-20T19:20:30.456Z');
    expect(enUtc(hora)).toBe('2026-10-20T19:20:30Z');
    expect(cuerpoDeCerrar(hora)).toEqual({ until: '2026-10-20T19:20:30+00:00' });
  });
});

describe('Glovo · las llamadas', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sin `GLOVO_TOKEN`, no hay Glovo', () => {
    expect(glovoDeVerdad('', undefined)).toBeNull();
  });

  it('la clave en `Authorization` y el código del local en su cabecera', async () => {
    const llamadas: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
      llamadas.push({ url, init });
      return Promise.resolve(new Response(null, { status: 204 }));
    });
    const glovo = glovoDeVerdad('la-clave', 'real', []);
    await glovo?.aceptar('EST-7K2QX9', '12345');
    await glovo?.cancelar('EST-7K2QX9', '12345', 'cocina_a_tope');
    await glovo?.cerrar('EST-7K2QX9', new Date('2026-12-12T21:00:00Z'));
    expect(llamadas.map((l) => `${String(l.init.method)} ${l.url}`)).toEqual([
      'PUT https://api.glovoapp.com/api/v0/integrations/orders/12345/accept',
      'PUT https://api.glovoapp.com/api/v1/integrations/orders/12345/cancel',
      'PUT https://api.glovoapp.com/webhook/stores/EST-7K2QX9/closing',
    ]);
    const cabeceras = llamadas[0]?.init.headers as Record<string, string>;
    expect(cabeceras['Authorization']).toBe('la-clave');
    expect(cabeceras['Glovo-Store-Address-External-Id']).toBe('EST-7K2QX9');
    expect(llamadas[1]?.init.body).toBe('{"reason":"TOO_BUSY"}');
    expect(llamadas[2]?.init.body).toBe('{"until":"2026-12-12T21:00:00+00:00"}');
  });

  it('con 503 lo repite; con un 4xx o un 429, no', async () => {
    const estados = [503, 503, 204];
    let veces = 0;
    vi.stubGlobal('fetch', () => {
      const estado = estados[veces] ?? 204;
      veces += 1;
      return Promise.resolve(new Response(null, { status: estado }));
    });
    const glovo = glovoDeVerdad('la-clave', 'pruebas', [0, 0]);
    await glovo?.listo('t', '1');
    expect(veces).toBe(3);

    veces = 0;
    vi.stubGlobal('fetch', () => {
      veces += 1;
      return Promise.resolve(
        new Response(JSON.stringify({ error: { message: 'Order not found', code: '404' } }), {
          status: 404,
        }),
      );
    });
    await expect(glovo?.listo('t', '1')).rejects.toBeInstanceOf(GlovoNoLoAcepta);
    expect(veces).toBe(1);

    veces = 0;
    vi.stubGlobal('fetch', () => {
      veces += 1;
      return Promise.resolve(new Response(null, { status: 429 }));
    });
    await expect(glovo?.listo('t', '1')).rejects.toBeInstanceOf(GlovoNoContesta);
    expect(veces).toBe(1);
  });
});
