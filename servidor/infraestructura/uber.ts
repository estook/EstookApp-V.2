import { desdeEuros, type Centimos } from '@estook/dominio';
import { variable } from '@estook/utiles';

/**
 * Uber Eats, los pedidos (M29 · 1 · 2 · decisión 0183).
 *
 * Como Tapaya: un puerto y unas pocas llamadas `fetch` con los campos que dice la referencia de
 * Uber (la _Order Fulfillment API_ 1.0.0, la _Store API_ 1.0.0 y la de alta de tiendas, leídas el
 * 12-dic-2026) y ninguno más. **Se enciende al poner `UBER_CLIENT_ID` y `UBER_CLIENT_SECRET`** en
 * los secretos de Supabase; sin ellos, Integraciones dice que Uber Eats todavía no está abierto en
 * vez de romperse. `UBER_ENTORNO` elige sus dominios: «pruebas» (lo de fábrica) o «real».
 *
 * Empieza por lo que no habla con nadie y se prueba solo: la firma de sus avisos, el aviso leído y
 * el pedido traducido a lo que enseña Estook.
 */

export type EntornoDeUber = 'pruebas' | 'real';

/**
 * Sus dominios. «Always match your token domain with your API domain» (guía de pruebas): el
 * token de pruebas no vale en la API de verdad, ni al revés.
 */
export const DOMINIOS_DE_UBER: Readonly<
  Record<
    EntornoDeUber,
    { readonly entrar: string; readonly autorizar: string; readonly api: string }
  >
> = {
  pruebas: {
    entrar: 'https://sandbox-login.uber.com',
    // [VERIFICAR con la tienda de prueba] La guía del alta solo da la de verdad (`login.uber.com`);
    // la de pruebas sigue la regla de los dominios a juego.
    autorizar: 'https://sandbox-login.uber.com',
    api: 'https://test-api.uber.com',
  },
  real: {
    entrar: 'https://auth.uber.com',
    autorizar: 'https://login.uber.com',
    api: 'https://api.uber.com',
  },
};

export function entornoDeUber(valor: string | undefined): EntornoDeUber {
  return valor?.trim() === 'real' ? 'real' : 'pruebas';
}

/** Lo que Estook pide con su propio token (credenciales de cliente). */
export const ALCANCES_DE_ESTOOK = ['eats.order', 'eats.store', 'eats.store.orders.read'] as const;

/** Lo que pide al dueño al conectar: solo dar de alta su tienda. */
export const ALCANCE_DEL_ALTA = 'eats.pos_provisioning';

// ── La firma de los avisos ───────────────────────────────────────────────────

function aHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Igual o no, sin decir por el tiempo en qué letra se ha parado. */
function igualesSinPrisa(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let distinto = 0;
  for (let i = 0; i < a.length; i += 1) distinto |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return distinto === 0;
}

async function hmac(secreto: string, texto: string): Promise<string> {
  const clave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secreto),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return aHex(await crypto.subtle.sign('HMAC', clave, new TextEncoder().encode(texto)));
}

/**
 * Si un aviso lo manda Uber de verdad («Webhook Security»): la cabecera `X-Uber-Signature` es
 * «a lowercased hexadecimal HMAC signature of the webhook HTTP request body, using the client
 * secret as a key and SHA256». Se firma el cuerpo **tal cual llega**: nada de leerlo antes.
 */
export async function laFirmaEsDeUber(
  cuerpo: string,
  cabecera: string | null,
  secreto: string,
): Promise<boolean> {
  if (cabecera === null || secreto.trim() === '') return false;
  const firma = cabecera.trim();
  if (!/^[0-9a-f]{64}$/.test(firma)) return false;
  return igualesSinPrisa(firma, await hmac(secreto, cuerpo));
}

/** Firma un aviso como lo firma Uber. Solo para las pruebas. */
export async function firmarComoUber(cuerpo: string, secreto: string): Promise<string> {
  return hmac(secreto, cuerpo);
}

// ── El aviso, leído ──────────────────────────────────────────────────────────

/** Los avisos que se atienden; los demás se apuntan y se dejan. */
export type TipoDeAvisoDeUber =
  | 'orders.notification'
  | 'orders.scheduled.notification'
  | 'orders.failure'
  | 'store.provisioned'
  | 'store.deprovisioned';

const TIPOS_QUE_SE_ATIENDEN: ReadonlySet<string> = new Set<TipoDeAvisoDeUber>([
  'orders.notification',
  'orders.scheduled.notification',
  'orders.failure',
  'store.provisioned',
  'store.deprovisioned',
]);

export interface AvisoDeUber {
  /** `event_id`: lo que hace que un aviso repetido no cree dos pedidos. */
  readonly id: string;
  readonly tipo: string;
  /** Si es uno de los que se atienden. */
  readonly seAtiende: boolean;
  /**
   * `meta.resource_id`: el pedido en los avisos de pedidos («The resource_id corresponds to the
   * order_id used in the Order API»). [VERIFICAR con la tienda de prueba] en los de tienda.
   */
  readonly recurso: string | null;
  /**
   * `meta.user_id`: la tienda («Unique identifier of the location (store_id) this event was
   * generated for», referencia de `orders.notification`, leída el 12-dic). Con ella se sabe de qué
   * local es el pedido.
   */
  readonly tienda: string | null;
  readonly momento: Date | null;
}

function texto(valor: unknown, largo = 200): string | null {
  return typeof valor === 'string' && valor.trim() !== '' ? valor.trim().slice(0, largo) : null;
}

/** El aviso, o nulo si no es un aviso de Uber (sin `event_id` o sin `event_type`). */
export function leerElAvisoDeUber(cuerpo: string): AvisoDeUber | null {
  let leido: unknown;
  try {
    leido = JSON.parse(cuerpo);
  } catch {
    return null;
  }
  if (typeof leido !== 'object' || leido === null) return null;
  const a = leido as {
    event_id?: unknown;
    event_type?: unknown;
    event_time?: unknown;
    meta?: unknown;
  };
  const id = texto(a.event_id, 80);
  const tipo = texto(a.event_type, 80);
  if (id === null || tipo === null) return null;
  const meta = (typeof a.meta === 'object' && a.meta !== null ? a.meta : {}) as {
    resource_id?: unknown;
    user_id?: unknown;
  };
  // `event_time` llega en milisegundos en su ejemplo (1729651095000).
  const momento =
    typeof a.event_time === 'number' && Number.isFinite(a.event_time)
      ? new Date(a.event_time > 1e12 ? a.event_time : a.event_time * 1000)
      : null;
  return {
    id,
    tipo,
    seAtiende: TIPOS_QUE_SE_ATIENDEN.has(tipo),
    recurso: texto(meta.resource_id, 80),
    tienda: texto(meta.user_id, 80),
    momento,
  };
}

// ── El pedido, traducido ─────────────────────────────────────────────────────

export interface PlatoDeUber {
  /**
   * Su identificador en la carta (`id`, «provided by the Partner»): el del plato de Estook, que es el
   * que sube «Subir a Uber Eats» (0192). Con él baja del almacén (0193). Nulo si no lo trae.
   */
  readonly id: string | null;
  /** El nombre tal como lo manda Uber (`title`). */
  readonly nombre: string;
  readonly cantidad: number;
  /** Lo elegido de sus opciones, con su cantidad si pasa de uno («2 × Queso»). */
  readonly opciones: readonly string[];
  /** Lo mismo por su identificador (el de la opción de Estook) y cuántas: lo que baja del almacén. */
  readonly elegidas: readonly { readonly id: string; readonly cantidad: number }[];
  readonly nota: string | null;
  /** Lo que el cliente dice de sus alergias, tal cual. */
  readonly alergia: string | null;
}

/** Un plato como se guardó: los pedidos de antes de la 0193 no traen su identificador. */
export type PlatoDeUberGuardado = Omit<PlatoDeUber, 'id' | 'elegidas'> &
  Partial<Pick<PlatoDeUber, 'id' | 'elegidas'>>;

export interface PedidoDeUber {
  readonly id: string;
  /** La tienda (`store.id`), por si el aviso no la trajo. */
  readonly tienda: string | null;
  /** El código corto que se canta (`display_id`). */
  readonly codigo: string;
  /** `OFFERED`, `ACCEPTED`, `HANDED_OFF`, `SUCCEEDED`, `FAILED` o `UNKNOWN`. */
  readonly estado: string;
  readonly programado: boolean;
  /** Para cuándo, si es programado (`scheduled_order_target_delivery_time_range.start_time`). */
  readonly paraCuando: Date | null;
  /** `DELIVERY_BY_UBER`, que reparta el local o que lo recoja el cliente. */
  readonly entrega: string | null;
  /** Como lo enseña Uber («Laura G.»), sin apellidos enteros. */
  readonly cliente: string | null;
  readonly platos: readonly PlatoDeUber[];
  /** Lo que el cliente pide a la tienda para todo el pedido. */
  readonly notas: string | null;
  /** Cuándo tiene que estar listo, si Uber lo da. */
  readonly listoA: Date | null;
  /** Lo que pagó el cliente con IVA, en céntimos (`order_total.gross`). */
  readonly totalCentimos: Centimos | null;
  /** Lo mismo sin impuestos (`order_total.net`), si Uber lo da (0193). */
  readonly sinIvaCentimos: Centimos | null;
  /** Por qué falló, si falló (`failure_info.reason`). */
  readonly porQueFallo: string | null;
}

function fecha(valor: unknown): Date | null {
  const t = texto(valor, 60);
  if (t === null) return null;
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : d;
}

function objeto(valor: unknown): Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : {};
}

function lista(valor: unknown): readonly unknown[] {
  return Array.isArray(valor) ? valor : [];
}

/** `amount_e5` es el importe por 100 000: 750000 son 7,50. A céntimos, redondeado. */
export function centimosDeE5(valor: unknown): Centimos | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? desdeEuros(valor / 100_000) : null;
}

function cantidadDe(valor: unknown): number {
  const amount = objeto(valor)['amount'];
  return typeof amount === 'number' && Number.isFinite(amount) && amount > 0
    ? Math.trunc(amount)
    : 1;
}

/** Lo elegido, por su identificador, también lo de dentro de una opción. */
function elegidasDe(item: Record<string, unknown>): { id: string; cantidad: number }[] {
  const elegidas: { id: string; cantidad: number }[] = [];
  for (const grupo of lista(item['selected_modifier_groups'])) {
    for (const elegido of lista(objeto(grupo)['selected_items'])) {
      const e = objeto(elegido);
      const id = texto(e['id'], 80);
      if (id !== null) elegidas.push({ id, cantidad: cantidadDe(e['quantity']) });
      elegidas.push(...elegidasDe(e));
    }
  }
  return elegidas;
}

function opcionesDe(item: Record<string, unknown>): string[] {
  const opciones: string[] = [];
  for (const grupo of lista(item['selected_modifier_groups'])) {
    for (const elegido of lista(objeto(grupo)['selected_items'])) {
      const e = objeto(elegido);
      const nombre = texto(e['title'], 120);
      if (nombre === null) continue;
      const cuantas = cantidadDe(e['quantity']);
      opciones.push(cuantas > 1 ? `${String(cuantas)} × ${nombre}` : nombre);
      // Una opción puede tener las suyas (el tamaño de la bebida del menú).
      opciones.push(...opcionesDe(e).map((o) => `${nombre}: ${o}`));
    }
  }
  return opciones;
}

/**
 * El pedido de `GET /v1/delivery/order/{id}` (con `expand=carts,deliveries,payment`), solo lo que
 * enseña Estook. Nulo si no trae ni su identificador: entonces no es un pedido.
 */
export function elPedidoDeUber(respuesta: unknown): PedidoDeUber | null {
  const o = objeto(objeto(respuesta)['order']);
  const id = texto(o['id'], 80);
  if (id === null) return null;

  const clientes = lista(o['customers']).map(objeto);
  const principal = clientes.find((c) => c['is_primary_customer'] === true) ?? clientes[0] ?? {};
  const nombre = objeto(principal['name']);

  const platos: PlatoDeUber[] = [];
  const notas: string[] = [];
  for (const carrito of lista(o['carts']).map(objeto)) {
    const nota = texto(carrito['special_instructions'], 400);
    if (nota !== null) notas.push(nota);
    for (const item of lista(carrito['items']).map(objeto)) {
      const pide = objeto(item['customer_request']);
      platos.push({
        id: texto(item['id'], 80),
        nombre: texto(item['title'], 160) ?? 'Plato sin nombre',
        cantidad: cantidadDe(item['quantity']),
        opciones: opcionesDe(item),
        elegidas: elegidasDe(item),
        nota: texto(pide['special_instructions'], 400),
        alergia: texto(objeto(pide['allergy'])['instructions'], 400),
      });
    }
  }
  const tienda = texto(o['store_instructions'], 400);
  if (tienda !== null) notas.push(tienda);

  const programado = texto(o['status'], 20) === 'SCHEDULED';
  const pago = objeto(objeto(o['payment'])['payment_detail']);
  return {
    id,
    tienda: texto(objeto(o['store'])['id'], 80),
    codigo: texto(o['display_id'], 20) ?? id.slice(0, 5).toUpperCase(),
    estado: texto(o['state'], 20) ?? 'UNKNOWN',
    programado,
    paraCuando: programado
      ? fecha(objeto(o['scheduled_order_target_delivery_time_range'])['start_time'])
      : null,
    entrega: texto(o['fulfillment_type'], 40),
    cliente: texto(nombre['display_name'], 80) ?? texto(nombre['first_name'], 80),
    platos,
    notas: notas.length > 0 ? notas.join(' · ').slice(0, 800) : null,
    listoA: fecha(objeto(o['preparation_time'])['ready_for_pickup_time']),
    totalCentimos: centimosDeE5(objeto(objeto(pago['order_total'])['gross'])['amount_e5']),
    sinIvaCentimos: centimosDeE5(objeto(objeto(pago['order_total'])['net'])['amount_e5']),
    porQueFallo: texto(objeto(o['failure_info'])['reason'], 60),
  };
}

// ── Rechazar ─────────────────────────────────────────────────────────────────

/** Los cuatro motivos de la maqueta («Rechazar el pedido»), con el tipo de Uber de cada uno. */
export const MOTIVOS_DE_RECHAZO = {
  falta_un_plato: 'ITEM_ISSUE',
  cocina_a_tope: 'RESTAURANT_TOO_BUSY',
  vamos_a_cerrar: 'KITCHEN_CLOSED',
  otro: 'OTHER',
} as const;

export type MotivoDeRechazo = keyof typeof MOTIVOS_DE_RECHAZO;

/** Lo que se le cuenta a Uber (`deny_reason.info`), en su idioma de trabajo. */
const INFO_DEL_MOTIVO: Readonly<Record<MotivoDeRechazo, string>> = {
  falta_un_plato: 'An item is not available',
  cocina_a_tope: 'Kitchen is too busy',
  vamos_a_cerrar: 'Kitchen is closing',
  otro: 'Denied by the restaurant',
};

export function cuerpoDelRechazo(motivo: MotivoDeRechazo) {
  return { deny_reason: { type: MOTIVOS_DE_RECHAZO[motivo], info: INFO_DEL_MOTIVO[motivo] } };
}

// ── La tienda ────────────────────────────────────────────────────────────────

/** Hasta 3 horas (`default_prep_time`, «Maximum 10800»). */
export const TIEMPO_MAXIMO_S = 10_800;
/** El retraso, hasta 30 minutos (`delay_duration`, «max 1,800»). */
export const RETRASO_MAXIMO_S = 1_800;

export function cuerpoDelTiempo(minutos: number) {
  return { default_prep_time: Math.min(Math.max(Math.trunc(minutos * 60), 60), TIEMPO_MAXIMO_S) };
}

export function cuerpoDelRetraso(minutos: number, hasta: Date) {
  return {
    delay_config: {
      delay_until: hasta.toISOString(),
      delay_duration: Math.min(Math.max(Math.trunc(minutos * 60), 60), RETRASO_MAXIMO_S),
    },
  };
}

/** `OFFLINE` «always include is_offline_until». */
export function cuerpoDeLaPausa(hasta: Date) {
  return { status: 'OFFLINE', is_offline_until: hasta.toISOString(), reason: 'Paused from Estook' };
}

export interface TiendaDeUber {
  readonly id: string;
  readonly nombre: string;
  /** La calle, la ciudad y el código postal, para proponer la del local. */
  readonly calle: string | null;
  readonly ciudad: string | null;
  readonly codigoPostal: string | null;
}

/** Las tiendas de `GET /v1/delivery/stores` (`data[]`, con `id`, `name` y `location`). */
export function lasTiendasDeUber(respuesta: unknown): TiendaDeUber[] {
  const r = objeto(respuesta);
  const filas = lista(r['data'] ?? r['stores']);
  const tiendas: TiendaDeUber[] = [];
  for (const fila of filas.map(objeto)) {
    const id = texto(fila['id'] ?? fila['store_id'], 80);
    if (id === null) continue;
    const sitio = objeto(fila['location']);
    tiendas.push({
      id,
      nombre: texto(fila['name'], 120) ?? 'Tienda sin nombre',
      calle: texto(sitio['street_address_line_one'] ?? sitio['address'], 160),
      ciudad: texto(sitio['city'], 80),
      codigoPostal: texto(sitio['postal_code'], 12),
    });
  }
  return tiendas;
}

/** Hasta cuántas páginas de tiendas se leen: un grupo grande no pasa de unas pocas. */
const PAGINAS_DE_TIENDAS = 10;

/**
 * **Las tiendas del dueño** (0183; arreglado en la 0187). Primero las de la guía del alta,
 * `GET /v1/eats/stores` (`stores[]` con `store_id`, por páginas: `next_key` se devuelve como
 * `start_key`), que son las que se activan con `POST /v1/eats/stores/{id}/pos_data`; si no sale
 * ninguna, `GET /v1/delivery/stores` (`data[]` con `id`). Antes solo se miraba la segunda, y con
 * la tienda de prueba de Richi volvía vacía: «Tu cuenta de Uber Eats no tiene ninguna tienda».
 * Si Uber no contesta, se dice; si rechaza una de las dos, se mira la otra.
 */
export async function lasTiendasDelDueno(
  leer: (direccion: string) => Promise<unknown>,
  api: string,
): Promise<TiendaDeUber[]> {
  const vistas = new Map<string, TiendaDeUber>();
  let rechazo: unknown = null;
  try {
    let siguiente: string | null = null;
    for (let pagina = 0; pagina < PAGINAS_DE_TIENDAS; pagina++) {
      const respuesta = await leer(
        siguiente === null
          ? `${api}/v1/eats/stores`
          : `${api}/v1/eats/stores?start_key=${encodeURIComponent(siguiente)}`,
      );
      for (const t of lasTiendasDeUber(respuesta)) if (!vistas.has(t.id)) vistas.set(t.id, t);
      const otra = texto(objeto(respuesta)['next_key'], 400);
      if (otra === null || otra === siguiente) break;
      siguiente = otra;
    }
  } catch (fallo) {
    if (!(fallo instanceof UberNoLoAcepta)) throw fallo;
    rechazo = fallo;
  }
  if (vistas.size > 0) return [...vistas.values()];
  try {
    return lasTiendasDeUber(await leer(`${api}/v1/delivery/stores`));
  } catch (fallo) {
    throw fallo instanceof UberNoLoAcepta && rechazo !== null ? rechazo : fallo;
  }
}

/** Para comparar direcciones sin acentos, mayúsculas ni signos. */
function limpio(t: string | null | undefined): string {
  return (t ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * La tienda que se propone para el local (0180, 4.6: «ya marcada por la dirección del local»):
 * la del mismo código postal y la misma calle con su número. Nunca por el nombre, que se repite
 * («Emparejar por la ubicación»). Nula si ninguna encaja: entonces elige el dueño.
 */
export function laTiendaDelLocal(
  tiendas: readonly TiendaDeUber[],
  local: { readonly calle: string | null; readonly codigoPostal: string | null },
): string | null {
  const calle = limpio(local.calle);
  const cp = limpio(local.codigoPostal);
  if (calle === '' || cp === '') return tiendas.length === 1 ? (tiendas[0]?.id ?? null) : null;
  const encajan = tiendas.filter((t) => {
    if (limpio(t.codigoPostal) !== cp) return false;
    const suya = limpio(t.calle);
    return suya !== '' && (suya.includes(calle) || calle.includes(suya));
  });
  return encajan.length === 1 ? (encajan[0]?.id ?? null) : null;
}

/** Lo que se manda al activar Estook en una tienda (`POST /v1/eats/stores/{id}/pos_data`). */
export function cuerpoDelAlta(localId: string) {
  return {
    integrator_store_id: localId,
    is_order_manager: true,
    require_manual_acceptance: false,
    allowed_customer_requests: {
      allow_special_instruction_requests: true,
      allow_single_use_items_requests: false,
    },
    webhooks_config: {
      webhooks_version: '1.0.0',
      schedule_order_webhooks: { is_enabled: true },
    },
  };
}

/**
 * Lo que dice `GET /v1/eats/stores/{id}/pos_data` de si la integración de Estook está encendida:
 * `integration_enabled`, o `pos_integration_enabled`, su nombre de antes (referencia «Get Integration
 * Details», leída el 16-dic).
 */
export function laIntegracionEstaActiva(leido: unknown): boolean {
  const datos = objeto(leido);
  return datos['integration_enabled'] === true || datos['pos_integration_enabled'] === true;
}

// ── La carta (M29 · 2, 0190) ─────────────────────────────────────────────────

/**
 * Un plato de la carta que ya hay en Uber, para juntarlo con la de Estook la primera vez (0190,
 * apartado 5, punto 4). `GET /v2/eats/stores/{store_id}/menus` contesta la misma forma que se sube:
 * `items[]` con `id`, `title` y `price_info.price` (céntimos), y `categories[].entities[]` con los
 * platos de cada sección (referencia «Get Menu» y «Upload Menu», leídas el 17-dic).
 */
export interface PlatoDeLaCartaDeUber {
  readonly id: string;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly precio: number | null;
  readonly seccion: string | null;
}

/** El texto de un `MultiLanguageText` (`{translations: {"es_es": "…"}}`): el castellano, o el primero. */
function elTextoDeUber(valor: unknown, largo = 200): string | null {
  const traducciones = objeto(objeto(valor)['translations']);
  return (
    texto(traducciones['es_es'], largo) ??
    texto(traducciones['es'], largo) ??
    Object.values(traducciones)
      .map((t) => texto(t, largo))
      .find((t) => t !== null) ??
    null
  );
}

/** El texto como lo pide Uber: un solo idioma, el castellano de España (`es_es`). */
export function textoParaUber(valor: string): { translations: Record<string, string> } {
  return { translations: { es_es: valor } };
}

export function laCartaQueHayEnUber(respuesta: unknown): PlatoDeLaCartaDeUber[] {
  const datos = objeto(respuesta);
  const seccionDe = new Map<string, string>();
  for (const c of lista(datos['categories'])) {
    const categoria = objeto(c);
    const nombre = elTextoDeUber(categoria['title'], 120);
    for (const e of lista(categoria['entities'])) {
      const id = texto(objeto(e)['id'], 120);
      if (id !== null && nombre !== null && !seccionDe.has(id)) seccionDe.set(id, nombre);
    }
  }
  // Los platos que sirven de opción (en un grupo) no son platos de la carta: solo los de una sección.
  return lista(datos['items']).flatMap((i) => {
    const plato = objeto(i);
    const id = texto(plato['id'], 120);
    const nombre = elTextoDeUber(plato['title'], 120);
    if (id === null || nombre === null || !seccionDe.has(id)) return [];
    const precio = objeto(plato['price_info'])['price'];
    return [
      {
        id,
        nombre,
        descripcion: elTextoDeUber(plato['description'], 500),
        precio:
          typeof precio === 'number' && Number.isInteger(precio) && precio >= 0 ? precio : null,
        seccion: seccionDe.get(id) ?? null,
      },
    ];
  });
}

/**
 * Lo agotado de un plato, como lo pide Uber (`POST /v2/eats/stores/{store_id}/menus/items/{item_id}`,
 * «Update Item»: solo cambia lo que se manda). `suspension_info.suspension.suspend_until` en segundos
 * Unix; para volver a venderlo, un momento pasado. «Sin fecha» es el de su ejemplo, 8640000000.
 */
export const SIN_FECHA_EN_UBER_S = 8_640_000_000;

export function cuerpoDelAgotado(hasta: Date | null, ahora: Date) {
  const segundos =
    hasta === null
      ? Math.floor(ahora.getTime() / 1000) - 60
      : Number.isFinite(hasta.getTime())
        ? Math.min(Math.floor(hasta.getTime() / 1000), SIN_FECHA_EN_UBER_S)
        : SIN_FECHA_EN_UBER_S;
  return {
    suspension_info: {
      suspension: {
        suspend_until: segundos,
        ...(hasta === null ? {} : { reason: 'Agotado' }),
      },
    },
  };
}

// ── El puerto ────────────────────────────────────────────────────────────────

/** Uber no contesta, o contesta un 5xx: se puede reintentar. */
export class UberNoContesta extends Error {
  // Sin `readonly` en el constructor: la API de pruebas corre con Node quitando solo los tipos.
  readonly estado: number | null;
  constructor(estado: number | null, porque: string) {
    super(`Uber no contesta (${estado === null ? 'sin respuesta' : String(estado)}): ${porque}`);
    this.name = 'UberNoContesta';
    this.estado = estado;
  }
}

/** Uber dice que no (un 4xx): reintentarlo no lo arregla. */
export class UberNoLoAcepta extends Error {
  readonly estado: number;
  readonly codigo: string | null;
  /** Lo que dice Uber, tal cual (su «message»). */
  readonly porque: string;
  constructor(estado: number, codigo: string | null, porque: string) {
    super(`Uber no lo acepta (${String(estado)}${codigo === null ? '' : ` ${codigo}`}): ${porque}`);
    this.name = 'UberNoLoAcepta';
    this.estado = estado;
    this.codigo = codigo;
    this.porque = porque;
  }
}

export interface TokenDeUber {
  readonly token: string;
  readonly caduca: Date;
}

export interface Uber {
  readonly entorno: EntornoDeUber;
  /**
   * La dirección de vuelta, la misma que está en el panel de Uber («Redirect URIs»): la de la API,
   * `/uber/vuelta` (0180, apartado 8).
   */
  readonly vuelta: string;
  /** Si un aviso lo firma Uber, con el secreto de Estook (`X-Uber-Signature`). */
  laFirmaEsSuya(cuerpo: string, cabecera: string | null): Promise<boolean>;
  /** Adónde se manda al dueño para que diga «sí» (código de autorización). */
  direccionParaConectar(vuelta: string, estado: string): string;
  /** El código de la vuelta, cambiado por el token del dueño. Se usa y se tira. */
  tokenDelDueno(codigo: string, vuelta: string): Promise<string>;
  tiendasDelDueno(tokenDelDueno: string): Promise<TiendaDeUber[]>;
  activar(tokenDelDueno: string, tiendaId: string, localId: string): Promise<void>;
  /**
   * Si Estook ya está integrado en esa tienda (`GET /v1/eats/stores/{id}/pos_data`, con el token de
   * Estook): Uber puede dejarla integrada él mismo, como la tienda de prueba (0189).
   */
  yaEstaIntegrada(tiendaId: string): Promise<boolean>;
  desactivar(tiendaId: string): Promise<void>;

  /** El token de Estook, que dura 30 días: se pide pocas veces y se guarda en la base. */
  tokenDeEstook(): Promise<TokenDeUber>;
  traerPedido(token: string, pedidoId: string): Promise<PedidoDeUber>;
  aceptar(token: string, pedidoId: string, referencia: string, quien: string): Promise<void>;
  rechazar(token: string, pedidoId: string, motivo: MotivoDeRechazo): Promise<void>;
  listo(token: string, pedidoId: string): Promise<void>;
  pausar(token: string, tiendaId: string, hasta: Date): Promise<void>;
  abrir(token: string, tiendaId: string): Promise<void>;
  ponerElTiempo(token: string, tiendaId: string, minutos: number): Promise<void>;
  retrasar(token: string, tiendaId: string, minutos: number, hasta: Date): Promise<void>;
  /** La carta que hay en Uber, para juntarla con la de Estook la primera vez (0190). */
  traerLaCarta(token: string, tiendaId: string): Promise<PlatoDeLaCartaDeUber[]>;
  /**
   * La misma carta, **entera y tal como la da Uber** (0199, parte 2): para cambiar solo el horario y
   * devolvérsela igual en todo lo demás.
   */
  leerLaCartaEntera(token: string, tiendaId: string): Promise<unknown>;
  /** Sube la carta entera (`PUT /v2/eats/stores/{id}/menus`): sustituye la que hay. */
  subirLaCarta(token: string, tiendaId: string, carta: unknown): Promise<void>;
  /** Agota un plato en Uber hasta ese momento, o lo vuelve a vender (nulo). */
  agotar(
    token: string,
    tiendaId: string,
    platoId: string,
    hasta: Date | null,
    ahora: Date,
  ): Promise<void>;
}

/** Ocho segundos: el pedido tiene que estar en la pantalla antes de los 90 de Uber. */
const ESPERA_MAXIMA_MS = 8_000;

/** La carta entera, con sus fotos, tarda más: treinta segundos (nadie espera un pedido detrás). */
const ESPERA_DE_LA_CARTA_MS = 30_000;

/**
 * El de verdad. **Nulo sin `UBER_CLIENT_ID` o sin `UBER_CLIENT_SECRET`**: entonces Uber Eats sale
 * como «todavía no está abierto», en vez de romperse.
 */
export function uberDeVerdad(
  idPuesto: string | undefined = variable('UBER_CLIENT_ID'),
  secretoPuesto: string | undefined = variable('UBER_CLIENT_SECRET'),
  entornoPuesto: string | undefined = variable('UBER_ENTORNO'),
): Uber | null {
  const clienteId = (idPuesto ?? '').trim();
  const secreto = (secretoPuesto ?? '').trim();
  if (clienteId === '' || secreto === '') return null;
  const entorno = entornoDeUber(entornoPuesto);
  const dominios = DOMINIOS_DE_UBER[entorno];

  async function pedir(
    metodo: 'GET' | 'POST' | 'PUT' | 'DELETE',
    direccion: string,
    token: string,
    cuerpo?: unknown,
    espera = ESPERA_MAXIMA_MS,
  ): Promise<unknown> {
    let respuesta: Response;
    try {
      respuesta = await fetch(direccion, {
        method: metodo,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
        signal: AbortSignal.timeout(espera),
      });
    } catch (fallo) {
      throw new UberNoContesta(null, fallo instanceof Error ? fallo.name : 'sin respuesta');
    }
    const leido: unknown = await respuesta.json().catch(() => null);
    if (respuesta.ok) return leido;
    const error = objeto(leido);
    const porque = (texto(error['message'], 300) ?? '').slice(0, 300);
    if (respuesta.status >= 500 || respuesta.status === 429) {
      throw new UberNoContesta(respuesta.status, porque);
    }
    throw new UberNoLoAcepta(respuesta.status, texto(error['code'], 60), porque);
  }

  async function token(
    cuerpo: Record<string, string>,
  ): Promise<{ token: string; segundos: number }> {
    let respuesta: Response;
    try {
      respuesta = await fetch(`${dominios.entrar}/oauth/v2/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: clienteId, client_secret: secreto, ...cuerpo }),
        signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
      });
    } catch (fallo) {
      throw new UberNoContesta(null, fallo instanceof Error ? fallo.name : 'sin respuesta');
    }
    const leido = objeto(await respuesta.json().catch(() => null));
    const acceso = texto(leido['access_token'], 4000);
    if (!respuesta.ok || acceso === null) {
      const porque = texto(leido['error_description'] ?? leido['error'], 300) ?? '';
      if (respuesta.status >= 500) throw new UberNoContesta(respuesta.status, porque);
      throw new UberNoLoAcepta(respuesta.status, texto(leido['error'], 60), porque);
    }
    const segundos = typeof leido['expires_in'] === 'number' ? leido['expires_in'] : 2_592_000;
    return { token: acceso, segundos };
  }

  const pedido = (id: string) => `${dominios.api}/v1/delivery/order/${encodeURIComponent(id)}`;
  const tienda = (id: string) => `${dominios.api}/v1/delivery/store/${encodeURIComponent(id)}`;
  const carta = (id: string) => `${dominios.api}/v2/eats/stores/${encodeURIComponent(id)}/menus`;

  return {
    entorno,
    vuelta: `${(variable('SUPABASE_URL') ?? '').replace(/\/+$/, '')}/functions/v1/api/uber/vuelta`,

    laFirmaEsSuya(cuerpo, cabecera) {
      return laFirmaEsDeUber(cuerpo, cabecera, secreto);
    },

    direccionParaConectar(vuelta, estado) {
      const consulta = new URLSearchParams({
        response_type: 'code',
        client_id: clienteId,
        scope: ALCANCE_DEL_ALTA,
        redirect_uri: vuelta,
        state: estado,
        // Que Uber pida siempre la cuenta, aunque el navegador recuerde otra (0189): si no, entra
        // solo con la última y «Entrar con otra cuenta» vuelve a la misma.
        prompt: 'login',
      });
      return `${dominios.autorizar}/oauth/v2/authorize?${consulta.toString()}`;
    },

    async tokenDelDueno(codigo, vuelta) {
      const hecho = await token({
        grant_type: 'authorization_code',
        code: codigo,
        redirect_uri: vuelta,
      });
      return hecho.token;
    },

    async tiendasDelDueno(tokenDelDueno) {
      return lasTiendasDelDueno(
        (direccion) => pedir('GET', direccion, tokenDelDueno),
        dominios.api,
      );
    },

    async activar(tokenDelDueno, tiendaId, localId) {
      await pedir(
        'POST',
        `${dominios.api}/v1/eats/stores/${encodeURIComponent(tiendaId)}/pos_data`,
        tokenDelDueno,
        cuerpoDelAlta(localId),
      );
    },

    async yaEstaIntegrada(tiendaId) {
      const { token: suyo } = await this.tokenDeEstook();
      return laIntegracionEstaActiva(
        await pedir(
          'GET',
          `${dominios.api}/v1/eats/stores/${encodeURIComponent(tiendaId)}/pos_data`,
          suyo,
        ),
      );
    },

    async desactivar(tiendaId) {
      const { token: suyo } = await this.tokenDeEstook();
      await pedir(
        'DELETE',
        `${dominios.api}/v1/eats/stores/${encodeURIComponent(tiendaId)}/pos_data`,
        suyo,
      );
    },

    async tokenDeEstook() {
      const hecho = await token({
        grant_type: 'client_credentials',
        scope: ALCANCES_DE_ESTOOK.join(' '),
      });
      // Un día antes de su hora, para no usarlo en el último minuto.
      return {
        token: hecho.token,
        caduca: new Date(Date.now() + (hecho.segundos - 86_400) * 1000),
      };
    },

    async traerPedido(suyo, pedidoId) {
      const leido = await pedir('GET', `${pedido(pedidoId)}?expand=carts,deliveries,payment`, suyo);
      const traducido = elPedidoDeUber(leido);
      if (traducido === null) throw new UberNoLoAcepta(200, null, 'el pedido llega sin su id');
      return traducido;
    },

    async aceptar(suyo, pedidoId, referencia, quien) {
      // Sin `ready_for_pickup_time`: vale el tiempo de la tienda, que Estook le pone desde Ajustes.
      await pedir('POST', `${pedido(pedidoId)}/accept`, suyo, {
        external_reference_id: referencia,
        accepted_by: quien.slice(0, 60),
      });
    },

    async rechazar(suyo, pedidoId, motivo) {
      await pedir('POST', `${pedido(pedidoId)}/deny`, suyo, cuerpoDelRechazo(motivo));
    },

    async listo(suyo, pedidoId) {
      await pedir('POST', `${pedido(pedidoId)}/ready`, suyo, {});
    },

    async pausar(suyo, tiendaId, hasta) {
      await pedir('POST', `${tienda(tiendaId)}/update-store-status`, suyo, cuerpoDeLaPausa(hasta));
    },

    async abrir(suyo, tiendaId) {
      await pedir('POST', `${tienda(tiendaId)}/update-store-status`, suyo, { status: 'ONLINE' });
    },

    async ponerElTiempo(suyo, tiendaId, minutos) {
      await pedir(
        'POST',
        `${tienda(tiendaId)}/update-store-prep-time`,
        suyo,
        cuerpoDelTiempo(minutos),
      );
    },

    async retrasar(suyo, tiendaId, minutos, hasta) {
      await pedir(
        'POST',
        `${tienda(tiendaId)}/update-store-prep-time`,
        suyo,
        cuerpoDelRetraso(minutos, hasta),
      );
    },

    async traerLaCarta(suyo, tiendaId) {
      return laCartaQueHayEnUber(
        await pedir('GET', carta(tiendaId), suyo, undefined, ESPERA_DE_LA_CARTA_MS),
      );
    },

    async leerLaCartaEntera(suyo, tiendaId) {
      return await pedir('GET', carta(tiendaId), suyo, undefined, ESPERA_DE_LA_CARTA_MS);
    },

    async subirLaCarta(suyo, tiendaId, laCarta) {
      await pedir('PUT', carta(tiendaId), suyo, laCarta, ESPERA_DE_LA_CARTA_MS);
    },

    async agotar(suyo, tiendaId, platoId, hasta, ahora) {
      await pedir(
        'POST',
        `${carta(tiendaId)}/items/${encodeURIComponent(platoId)}`,
        suyo,
        cuerpoDelAgotado(hasta, ahora),
      );
    },
  };
}
