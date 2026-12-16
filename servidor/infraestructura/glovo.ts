import { variable } from '@estook/utiles';

/**
 * Glovo, los pedidos (M29 · Glovo · 1 · decisión 0184).
 *
 * Como Uber Eats: un puerto y unas pocas llamadas `fetch` con los campos que dice la _Glovo Partners
 * API_ (su `definition.yaml`, leído el 12-dic-2026) y ninguno más. **Se enciende al poner
 * `GLOVO_TOKEN`** en los secretos de Supabase; sin él, Integraciones dice que Glovo todavía no está
 * abierto en vez de romperse. `GLOVO_ENTORNO` elige el servidor: «pruebas» (lo de fábrica) o «real».
 *
 * **Una sola clave**, la que da Glovo: va en `Authorization`, tal cual y sin «Bearer», en lo que
 * Estook le pide, y **Glovo la manda igual en sus avisos**, que es como se sabe que son suyos. Se
 * compara sin prisa (en tiempo constante). Sin firma ni IP fija: no la hay.
 *
 * Empieza por lo que no habla con nadie y se prueba solo: la clave, el aviso leído y el pedido
 * traducido a lo que enseña Estook. **El JSON no se valida a rajatabla** («Versioning»: Glovo añade
 * campos sin avisar): se lee lo que se necesita y lo demás se ignora.
 */

export type EntornoDeGlovo = 'pruebas' | 'real';

/** Sus dos servidores (`servers` de la especificación). */
export const SERVIDORES_DE_GLOVO: Readonly<Record<EntornoDeGlovo, string>> = {
  pruebas: 'https://stageapi.glovoapp.com',
  real: 'https://api.glovoapp.com',
};

export function entornoDeGlovo(valor: string | undefined): EntornoDeGlovo {
  return valor?.trim() === 'real' ? 'real' : 'pruebas';
}

// ── La clave ─────────────────────────────────────────────────────────────────

/** Igual o no, sin decir por el tiempo en qué letra se ha parado. */
function igualesSinPrisa(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let distinto = 0;
  for (let i = 0; i < a.length; i += 1) distinto |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return distinto === 0;
}

/** Si un aviso trae la clave de Estook en `Authorization`, como dice Glovo («securitySchemes»). */
export function laClaveEsDeGlovo(cabecera: string | null, clave: string): boolean {
  if (cabecera === null || clave.trim() === '') return false;
  return igualesSinPrisa(cabecera.trim(), clave.trim());
}

// ── Leer sin fiarse ──────────────────────────────────────────────────────────

function texto(valor: unknown, largo = 200): string | null {
  return typeof valor === 'string' && valor.trim() !== '' ? valor.trim().slice(0, largo) : null;
}

/** `order_id` es texto en el pedido, pero un número en la ruta: se aceptan los dos. */
function identificador(valor: unknown): string | null {
  if (typeof valor === 'number' && Number.isSafeInteger(valor) && valor > 0) return String(valor);
  const t = texto(valor, 40);
  return t !== null && /^\d{1,19}$/.test(t) ? t : null;
}

function objeto(valor: unknown): Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : {};
}

function lista(valor: unknown): readonly unknown[] {
  return Array.isArray(valor) ? valor : [];
}

/** Céntimos, que es como da Glovo todos los importes. Nulo si no es un entero de verdad. */
function centimos(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 0 ? valor : null;
}

function cantidad(valor: unknown): number {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor > 0
    ? Math.min(valor, 999)
    : 1;
}

/**
 * Una hora de Glovo: «yyyy-MM-dd HH:mm:ss» **en la hora del local**, con `utc_offset_minutes`
 * aparte (minutos que el local va por delante de UTC, en texto: «60»). Sin la diferencia no se
 * supone ninguna: nula.
 */
export function laHoraDeGlovo(valor: unknown, diferencia: unknown): Date | null {
  const t = texto(valor, 30);
  const m = t === null ? null : /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(t);
  const minutos =
    typeof diferencia === 'number'
      ? diferencia
      : typeof diferencia === 'string' && /^-?\d{1,4}$/.test(diferencia.trim())
        ? Number(diferencia.trim())
        : null;
  if (m === null || minutos === null) return null;
  const local = Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    Number(m[6] ?? '0'),
  );
  const hora = new Date(local - minutos * 60_000);
  return Number.isNaN(hora.getTime()) ? null : hora;
}

// ── El pedido, traducido ─────────────────────────────────────────────────────

export interface ExtraDeGlovo {
  readonly nombre: string;
  readonly cantidad: number;
  /** Por unidad, en céntimos. */
  readonly precio: number;
}

export interface PlatoDeGlovo {
  /** El del producto en la carta de Glovo (`id`): con Glovo · 2, el de Estook. */
  readonly id: string | null;
  readonly nombre: string;
  readonly cantidad: number;
  /** Por unidad y sin sus extras, en céntimos. */
  readonly precio: number;
  readonly extras: readonly ExtraDeGlovo[];
  /** Lo que lleva dentro, si es un combo («Menú: hamburguesa, patatas, refresco»). */
  readonly dentro: readonly string[];
}

/** Quién se lo lleva: su repartidor, el cliente en persona o el repartidor del local. */
export type QuienLoLlevaEnGlovo = 'glovo' | 'cliente' | 'local';

export interface PedidoDeGlovo {
  /** `order_id`: el de Glovo, único. */
  readonly id: string;
  /** `store_id`: el código del local en Glovo, que le dio Estook. */
  readonly tienda: string;
  /** `order_code`: el que sale en la factura y el que usa su soporte («BA7DWBUL»). */
  readonly codigo: string;
  /** `pick_up_code`: las tres cifras que dice el repartidor (o el cliente) al llegar. */
  readonly codigoDeRecogida: string | null;
  readonly quienLoLleva: QuienLoLlevaEnGlovo;
  /** `CASH`: su repartidor le paga el pedido al local al recogerlo, en efectivo o con tarjeta. */
  readonly pagaElRepartidor: boolean;
  /** Como lo enseña Glovo: con su repartidor, las iniciales («A M»). */
  readonly cliente: string | null;
  /** Solo con el repartidor del local, que tiene que llamar a la puerta. */
  readonly telefono: string | null;
  readonly direccion: string | null;
  /** `allergy_info`: nunca nula en Glovo; vacía, aquí nula. */
  readonly alergia: string | null;
  readonly notas: string | null;
  readonly cubiertos: boolean;
  readonly hechoEn: Date | null;
  /** `estimated_pickup_time`: cuándo llega su repartidor (o cuándo pasa el cliente). */
  readonly llegaEn: Date | null;
  /**
   * Lo que vende el local: `partner_discounted_products_total` (los productos y sus extras menos lo
   * que descuenta el propio local). Si no llega, `estimated_total_price`.
   */
  readonly totalCentimos: number;
  /** Con el repartidor del local: lo que paga el cliente en la puerta y con cuánto. */
  readonly pagaElClienteCentimos: number | null;
  readonly pagaConCentimos: number | null;
  readonly platos: readonly PlatoDeGlovo[];
  /** `preparation_time_adjustments`: la ventana en la que se puede mover la hora. Nula sin ella. */
  readonly ventana: { readonly desde: Date; readonly hasta: Date } | null;
}

function extrasDe(valor: unknown): ExtraDeGlovo[] {
  return lista(valor).flatMap((x) => {
    const e = objeto(x);
    const nombre = texto(e['name'], 120);
    if (nombre === null) return [];
    return [{ nombre, cantidad: cantidad(e['quantity']), precio: centimos(e['price']) ?? 0 }];
  });
}

function platosDe(valor: unknown): PlatoDeGlovo[] {
  return lista(valor).flatMap((x) => {
    const p = objeto(x);
    const nombre = texto(p['name'], 120);
    if (nombre === null) return [];
    const dentro = lista(p['sub_products']).flatMap((s) => {
      const sub = objeto(s);
      const suyo = texto(sub['name'], 80);
      if (suyo === null) return [];
      const n = cantidad(sub['quantity']);
      return [n > 1 ? `${String(n)} × ${suyo}` : suyo];
    });
    return [
      {
        id: texto(p['id'], 80),
        nombre,
        cantidad: cantidad(p['quantity']),
        precio: centimos(p['price']) ?? 0,
        extras: extrasDe(p['attributes']),
        dentro,
      },
    ];
  });
}

/**
 * El pedido de un aviso de Glovo (el de pedido nuevo y el de recogido traen el mismo), o nulo si no
 * lo es: sin `order_id` o sin `store_id`.
 */
export function elPedidoDeGlovo(leido: unknown): PedidoDeGlovo | null {
  const p = objeto(leido);
  const id = identificador(p['order_id']);
  const tienda = texto(p['store_id'], 60);
  if (id === null || tienda === null) return null;
  const cliente = objeto(p['customer']);
  const direccion = objeto(p['delivery_address']);
  const etiqueta = texto(direccion['label'], 300);
  // Reparte el local cuando Glovo manda la dirección: solo la manda en esos (_marketplace_).
  const quienLoLleva: QuienLoLlevaEnGlovo =
    p['is_picked_up_by_customer'] === true ? 'cliente' : etiqueta !== null ? 'local' : 'glovo';
  const diferencia = p['utc_offset_minutes'];
  const ajustes = objeto(p['preparation_time_adjustments']);
  const desde = laHoraDeGlovo(ajustes['min_preparation_time'], diferencia);
  const hasta = laHoraDeGlovo(ajustes['max_preparation_time'], diferencia);
  const telefono = texto(cliente['phone_number'], 40);
  return {
    id,
    tienda,
    codigo: texto(p['order_code'], 20) ?? id.slice(-8),
    codigoDeRecogida: texto(p['pick_up_code'], 6),
    quienLoLleva,
    pagaElRepartidor: p['payment_method'] === 'CASH',
    cliente: texto(cliente['name'], 60),
    telefono: quienLoLleva === 'local' && telefono !== 'N/A' ? telefono : null,
    direccion: quienLoLleva === 'local' ? etiqueta : null,
    alergia: texto(p['allergy_info'], 300),
    notas: texto(p['special_requirements'], 300),
    cubiertos: p['cutlery_requested'] === true,
    hechoEn: laHoraDeGlovo(p['order_time'], diferencia),
    llegaEn: laHoraDeGlovo(p['estimated_pickup_time'], diferencia),
    totalCentimos:
      centimos(p['partner_discounted_products_total']) ?? centimos(p['estimated_total_price']) ?? 0,
    pagaElClienteCentimos: quienLoLleva === 'local' ? centimos(p['total_customer_to_pay']) : null,
    pagaConCentimos: quienLoLleva === 'local' ? centimos(p['customer_cash_payment_amount']) : null,
    platos: platosDe(p['products']),
    ventana: desde !== null && hasta !== null && desde <= hasta ? { desde, hasta } : null,
  };
}

/** Por qué lo canceló Glovo (`cancel_reason`) y si paga los platos al local (`payment_strategy`). */
export interface CancelacionDeGlovo {
  readonly id: string;
  readonly tienda: string;
  readonly motivo: string | null;
  /** `PAY_PRODUCTS`: Glovo le paga al local los platos. Sin decirlo, no se supone. */
  readonly pagaLosPlatos: boolean | null;
}

export function laCancelacionDeGlovo(leido: unknown): CancelacionDeGlovo | null {
  const c = objeto(leido);
  const id = identificador(c['order_id']);
  const tienda = texto(c['store_id'], 60);
  if (id === null || tienda === null) return null;
  const estrategia = c['payment_strategy'];
  return {
    id,
    tienda,
    motivo: texto(c['cancel_reason'], 40),
    pagaLosPlatos:
      estrategia === 'PAY_PRODUCTS' ? true : estrategia === 'PAY_NOTHING' ? false : null,
  };
}

/** El JSON de un aviso, o nulo si no lo es. */
export function leerElAviso(cuerpo: string): unknown {
  try {
    return JSON.parse(cuerpo) as unknown;
  } catch {
    return null;
  }
}

// ── Lo que se le dice ────────────────────────────────────────────────────────

/**
 * Por qué cancela el local (los cuatro de la maqueta). Glovo admite más (`CancelOrder.reason`);
 * «Otro motivo» va sin motivo, que su referencia permite. `CLOSED` puede cerrar la tienda un rato.
 */
export const MOTIVOS_DE_CANCELAR = {
  falta_un_plato: 'ITEM_UNAVAILABLE',
  cocina_a_tope: 'TOO_BUSY',
  vamos_a_cerrar: 'CLOSED',
  otro: null,
} as const;
export type MotivoDeCancelar = keyof typeof MOTIVOS_DE_CANCELAR;

export function cuerpoDeCancelar(motivo: MotivoDeCancelar): Record<string, string> {
  const suyo = MOTIVOS_DE_CANCELAR[motivo];
  return suyo === null ? {} : { reason: suyo };
}

/** Una hora para Glovo, en UTC y sin milésimas: `2026-10-20T19:20:30Z`. */
export function enUtc(hora: Date): string {
  return `${hora.toISOString().slice(0, 19)}Z`;
}

/** «Cerrar un rato»: hasta una hora con su diferencia con UTC, como pide su ejemplo. */
export function cuerpoDeCerrar(hasta: Date): { until: string } {
  return { until: `${hasta.toISOString().slice(0, 19)}+00:00` };
}

// ── El puerto ────────────────────────────────────────────────────────────────

/** Glovo no contesta, contesta un 5xx o pide calma (429): se puede reintentar luego. */
export class GlovoNoContesta extends Error {
  // Sin `readonly` en el constructor: la API de pruebas corre con Node quitando solo los tipos.
  readonly estado: number | null;
  constructor(estado: number | null, porque: string) {
    super(`Glovo no contesta (${estado === null ? 'sin respuesta' : String(estado)}): ${porque}`);
    this.name = 'GlovoNoContesta';
    this.estado = estado;
  }
}

/** Glovo dice que no (un 4xx): repetirlo igual no lo arregla («Retry guidance»). */
export class GlovoNoLoAcepta extends Error {
  readonly estado: number;
  readonly codigo: string | null;
  /** Lo que dice Glovo, tal cual. */
  readonly porque: string;
  constructor(estado: number, codigo: string | null, porque: string) {
    super(
      `Glovo no lo acepta (${String(estado)}${codigo === null ? '' : ` ${codigo}`}): ${porque}`,
    );
    this.name = 'GlovoNoLoAcepta';
    this.estado = estado;
    this.codigo = codigo;
    this.porque = porque;
  }
}

export interface Glovo {
  readonly entorno: EntornoDeGlovo;
  /** Si un aviso trae la clave de Estook. */
  laClaveEsSuya(cabecera: string | null): boolean;
  /** `PUT /api/v0/integrations/orders/{id}/accept`, sin hora prometida (0184, apartado 4). */
  aceptar(tienda: string, pedidoId: string): Promise<void>;
  /** `PUT /api/v1/integrations/orders/{id}/cancel`: definitivo, y solo antes de aceptar. */
  cancelar(tienda: string, pedidoId: string, motivo: MotivoDeCancelar): Promise<void>;
  /** `PUT /api/v0/integrations/orders/{id}/ready_for_pickup`: solo con su repartidor. */
  listo(tienda: string, pedidoId: string): Promise<void>;
  /** `PUT /api/v1/integrations/orders/{id}/adjust_preparation_time`: hasta que un repartidor lo coja. */
  moverLaHora(tienda: string, pedidoId: string, hora: Date): Promise<void>;
  /** `PUT /api/v0/integrations/orders/{id}/out_for_delivery`: sale el repartidor del local. */
  enReparto(tienda: string, pedidoId: string): Promise<void>;
  /** `PUT /api/v1/integrations/orders/{id}/delivered`: lo entregó el repartidor del local. */
  entregado(tienda: string, pedidoId: string): Promise<void>;
  /** `PUT /api/v0/integrations/orders/{id}/customer_picked_up`: lo recogió el cliente. */
  recogidoPorElCliente(tienda: string, pedidoId: string): Promise<void>;
  /** `PUT /webhook/stores/{tienda}/closing`: cerrada hasta esa hora. */
  cerrar(tienda: string, hasta: Date): Promise<void>;
  /** `DELETE /webhook/stores/{tienda}/closing`: vuelve a su horario. */
  abrir(tienda: string): Promise<void>;
}

/** Glovo espera respuesta a sus avisos en diez segundos; lo que le pide Estook, en ocho. */
const ESPERA_MAXIMA_MS = 8_000;

/** Con 500 o 503, unas pocas veces más y cada vez más espaciadas («Retry guidance»). */
export const ESPERAS_ANTES_DE_REPETIR_MS: readonly number[] = [300, 900];

const dormir = (ms: number) => new Promise<void>((listo) => setTimeout(listo, ms));

/**
 * El de verdad. **Nulo sin `GLOVO_TOKEN`**: entonces Glovo sale como «todavía no está abierto», en
 * vez de romperse.
 */
export function glovoDeVerdad(
  clavePuesta: string | undefined = variable('GLOVO_TOKEN'),
  entornoPuesto: string | undefined = variable('GLOVO_ENTORNO'),
  esperas: readonly number[] = ESPERAS_ANTES_DE_REPETIR_MS,
): Glovo | null {
  const clave = (clavePuesta ?? '').trim();
  if (clave === '') return null;
  const entorno = entornoDeGlovo(entornoPuesto);
  const servidor = SERVIDORES_DE_GLOVO[entorno];

  async function unaVez(
    metodo: 'PUT' | 'DELETE',
    ruta: string,
    tienda: string | null,
    cuerpo?: unknown,
  ): Promise<void> {
    let respuesta: Response;
    try {
      respuesta = await fetch(`${servidor}${ruta}`, {
        method: metodo,
        headers: {
          Authorization: clave,
          Accept: 'application/json',
          ...(tienda === null ? {} : { 'Glovo-Store-Address-External-Id': tienda }),
          ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
        signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
      });
    } catch (fallo) {
      throw new GlovoNoContesta(null, fallo instanceof Error ? fallo.name : 'sin respuesta');
    }
    if (respuesta.ok) return;
    const error = objeto(objeto(await respuesta.json().catch(() => null))['error']);
    const porque = texto(error['message'], 300) ?? '';
    if (respuesta.status >= 500 || respuesta.status === 429) {
      throw new GlovoNoContesta(respuesta.status, porque);
    }
    const codigo = error['code'];
    throw new GlovoNoLoAcepta(
      respuesta.status,
      typeof codigo === 'string' || typeof codigo === 'number' ? String(codigo).slice(0, 40) : null,
      porque,
    );
  }

  /** Con 500 o 503, se repite unas pocas veces; con un 4xx o un 429, no (se queda para el reloj). */
  async function pedir(
    metodo: 'PUT' | 'DELETE',
    ruta: string,
    tienda: string | null,
    cuerpo?: unknown,
  ): Promise<void> {
    for (let intento = 0; ; intento += 1) {
      try {
        await unaVez(metodo, ruta, tienda, cuerpo);
        return;
      } catch (fallo) {
        const repetible =
          fallo instanceof GlovoNoContesta && (fallo.estado === 500 || fallo.estado === 503);
        const espera = esperas[intento];
        if (!repetible || espera === undefined) throw fallo;
        await dormir(espera);
      }
    }
  }

  const pedido = (version: 'v0' | 'v1', id: string, que: string) =>
    `/api/${version}/integrations/orders/${encodeURIComponent(id)}/${que}`;
  const cierre = (tienda: string) => `/webhook/stores/${encodeURIComponent(tienda)}/closing`;

  return {
    entorno,
    laClaveEsSuya: (cabecera) => laClaveEsDeGlovo(cabecera, clave),
    aceptar: (tienda, id) => pedir('PUT', pedido('v0', id, 'accept'), tienda, {}),
    cancelar: (tienda, id, motivo) =>
      pedir('PUT', pedido('v1', id, 'cancel'), tienda, cuerpoDeCancelar(motivo)),
    listo: (tienda, id) => pedir('PUT', pedido('v0', id, 'ready_for_pickup'), tienda),
    moverLaHora: (tienda, id, hora) =>
      pedir('PUT', pedido('v1', id, 'adjust_preparation_time'), tienda, {
        expectedPickupAt: enUtc(hora),
      }),
    enReparto: (tienda, id) => pedir('PUT', pedido('v0', id, 'out_for_delivery'), tienda),
    entregado: (tienda, id) => pedir('PUT', pedido('v1', id, 'delivered'), tienda),
    recogidoPorElCliente: (tienda, id) =>
      pedir('PUT', pedido('v0', id, 'customer_picked_up'), tienda),
    cerrar: (tienda, hasta) => pedir('PUT', cierre(tienda), null, cuerpoDeCerrar(hasta)),
    abrir: (tienda) => pedir('DELETE', cierre(tienda), null),
  };
}
