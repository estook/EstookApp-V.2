/* eslint-disable @typescript-eslint/require-await -- imita a Glovo, que es asíncrono: no espera nada. */
import { GlovoNoContesta, laClaveEsDeGlovo, type Glovo, type MotivoDeCancelar } from './glovo.ts';

/**
 * **Glovo de mentira** (M29 · Glovo · 1, decisión 0184), para la API de pruebas y sus e2e: no sale a
 * internet y apunta lo que le dicen.
 *
 * Glovo no tiene «traer el pedido»: **lo manda entero en el aviso**. Así que las e2e avisan como
 * Glovo, a `/api/glovo/pedido`, con la clave de pruebas en `Authorization` y el pedido que da
 * `unPedidoDeGlovo` (el de la maqueta: «A M», dos platos y su alergia).
 */
export const CLAVE_DE_GLOVO_DE_MENTIRA = 'la-clave-de-glovo-de-mentira';

export interface LoQueApuntaGlovo {
  readonly aceptados: string[];
  readonly cancelados: { pedido: string; motivo: MotivoDeCancelar }[];
  readonly listos: string[];
  readonly horas: { pedido: string; hora: string }[];
  readonly enReparto: string[];
  readonly entregados: string[];
  readonly recogidosPorElCliente: string[];
  /** La tienda y hasta cuándo, o «abierta». */
  readonly cierres: { tienda: string; hasta: string }[];
  noContesta: boolean;
}

/**
 * Un pedido como lo manda Glovo (su _Order model_), con los nombres de sus campos. El de siempre, el
 * de la maqueta; `cambios` pisa lo que haga falta.
 */
export function unPedidoDeGlovo(
  id: string,
  tienda: string,
  cambios: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    order_id: id,
    store_id: tienda,
    order_time: '2026-12-12 21:30:00',
    estimated_pickup_time: '2026-12-12 21:52:00',
    utc_offset_minutes: '60',
    payment_method: 'DELAYED',
    currency: 'EUR',
    order_code: 'BA7DWBUL',
    allergy_info: 'Soy alérgica a los frutos secos',
    estimated_total_price: 3080,
    delivery_fee: null,
    minimum_basket_surcharge: null,
    customer_cash_payment_amount: null,
    courier: { name: 'Flash', phone_number: '+34600000000' },
    customer: {
      name: 'A M',
      phone_number: 'N/A',
      hash: '11111111-2222-3333-4444-555555555555',
      invoicing_details: null,
    },
    products: [
      {
        id: 'hamburguesa',
        purchased_product_id: 'A1',
        quantity: 2,
        price: 1250,
        name: 'Hamburguesa IKATZ',
        attributes: [{ id: 'queso', quantity: 1, price: 150, name: 'Extra de queso' }],
      },
      {
        id: 'bravas',
        purchased_product_id: 'A2',
        quantity: 1,
        price: 430,
        name: 'Patatas bravas',
        attributes: [],
      },
    ],
    delivery_address: null,
    bundled_orders: null,
    pick_up_code: '433',
    is_picked_up_by_customer: false,
    cutlery_requested: true,
    partner_discounts_products: 0,
    partner_discounted_products_total: 3080,
    total_customer_to_pay: null,
    service_fee: null,
    ...cambios,
  };
}

export function glovoDeMentira(clave = CLAVE_DE_GLOVO_DE_MENTIRA): {
  readonly glovo: Glovo;
  readonly lo: LoQueApuntaGlovo;
} {
  const lo: LoQueApuntaGlovo = {
    aceptados: [],
    cancelados: [],
    listos: [],
    horas: [],
    enReparto: [],
    entregados: [],
    recogidosPorElCliente: [],
    cierres: [],
    noContesta: false,
  };
  function siNoContesta() {
    if (lo.noContesta) throw new GlovoNoContesta(null, 'de mentira');
  }
  const glovo: Glovo = {
    entorno: 'pruebas',
    laClaveEsSuya: (cabecera) => laClaveEsDeGlovo(cabecera, clave),
    aceptar: async (_tienda, id) => {
      siNoContesta();
      lo.aceptados.push(id);
    },
    cancelar: async (_tienda, pedido, motivo) => {
      siNoContesta();
      lo.cancelados.push({ pedido, motivo });
    },
    listo: async (_tienda, id) => {
      siNoContesta();
      lo.listos.push(id);
    },
    moverLaHora: async (_tienda, pedido, hora) => {
      siNoContesta();
      lo.horas.push({ pedido, hora: hora.toISOString() });
    },
    enReparto: async (_tienda, id) => {
      siNoContesta();
      lo.enReparto.push(id);
    },
    entregado: async (_tienda, id) => {
      siNoContesta();
      lo.entregados.push(id);
    },
    recogidoPorElCliente: async (_tienda, id) => {
      siNoContesta();
      lo.recogidosPorElCliente.push(id);
    },
    cerrar: async (tienda, hasta) => {
      siNoContesta();
      lo.cierres.push({ tienda, hasta: hasta.toISOString() });
    },
    abrir: async (tienda) => {
      siNoContesta();
      lo.cierres.push({ tienda, hasta: 'abierta' });
    },
  };
  return { glovo, lo };
}
