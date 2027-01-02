import { NO_HA_CONTESTADO, pedirConTiempo } from './con-tiempo-maximo.ts';
import { laCuotaSinIva } from '@estook/dominio';
import { variable } from '@estook/utiles';

/**
 * El pago, con Stripe (entrega E2 · decisión 0048).
 *
 * Un puerto, como el correo y Google: la capa de aplicación sabe cobrar y no sabe
 * que detrás está Stripe. **Se enciende al poner `STRIPE_SECRET_KEY`** en los
 * secretos de Supabase; sin ella es nulo, y pagar dice que el pago no está abierto
 * en vez de romperse (0022). En las pruebas va uno de mentira
 * (`pagos-de-mentira.ts`), que hace lo mismo sin salir de la máquina.
 *
 * ── Sin librería ─────────────────────────────────────────────────────────────
 *
 * Como con Resend y Google: unas pocas llamadas `fetch`, con los campos que dice la
 * documentación de Stripe y ninguno más (regla 7), y **la versión de su API fija**.
 * Sin fijarla, un cambio de Stripe en su versión por defecto movería campos debajo
 * del código: en 2025 sacó el fin del periodo de la suscripción a sus líneas.
 */

export const VERSION_DE_STRIPE = '2026-08-26.dahlia';

const RAIZ = 'https://api.stripe.com/v1';

/** El tipo de IVA de Estook en Stripe, aparte del precio (0135). El de antes era `iva-21`. */
const IVA_APARTE = 'iva-21-aparte';
/** El de quien está en Canarias, Ceuta o Melilla (0281): un 0 % que dice en la factura por qué. */
const SIN_IVA = 'sin-iva-art-69';
/** Lo que se lee en la factura. Stripe deja 50 letras. */
const LO_QUE_DICE_SIN_IVA = 'No sujeta a IVA, art. 69 Ley 37/1992';

export type ModoDeStripe = 'prueba' | 'real';

/** Lo que el código ha creado en Stripe, y se guarda en `plataforma.stripe`. */
export interface CatalogoDeStripe {
  /** De `claveDelPrecio` al identificador del precio. */
  readonly precios: Readonly<Record<string, string>>;
  readonly iva: string;
  /** El de Canarias, Ceuta y Melilla (0281). */
  readonly sinIva: string;
  readonly portal: string;
  readonly aviso: string;
  /** El secreto con el que Stripe firma sus avisos. Solo lo da al crear el aviso. */
  readonly avisoSecreto: string;
}

/** Una línea de la suscripción: un plan y cuántos locales van en él. Con todos en el mismo, hay una (0286). */
export interface LineaDeStripe {
  /** Se cambia por su identificador. */
  readonly id: string;
  /** El precio puesto (`price_…`). */
  readonly precio: string | null;
  /** El nombre del precio (`estook-pro-mes-v1`), de donde salen el plan y el intervalo. */
  readonly clave: string | null;
  readonly cantidad: number;
  /** Lo que cuesta la línea, en céntimos y sin IVA, sin descuentos. Nulo si Stripe no lo dice. */
  readonly importe: number | null;
}

/** Lo que Estook necesita saber de una suscripción de Stripe, ya traducido. */
export interface SuscripcionDeStripe {
  readonly id: string;
  readonly estadoDeStripe: string;
  readonly cliente: string;
  readonly organizacionId: string | null;
  readonly lineas: readonly LineaDeStripe[];
  /**
   * Lo que se cobra cada vez, en céntimos y **sin IVA** (0135): el precio por los locales,
   * **sin descuentos** (A4 · 0077). Un precio de antes, con el IVA dentro, se pasa a sin
   * IVA. Nulo si Stripe no lo dice.
   */
  readonly importe: number | null;
  /** «2026-10-07», en hora de Madrid. */
  readonly pruebaHasta: string | null;
  /** Cuándo acaba el periodo pagado, o la prueba. */
  readonly periodoHasta: string | null;
  readonly cancelaAlAcabar: boolean;
  /** «Visa ···· 4242». */
  readonly tarjeta: string | null;
  /** El tipo de IVA que lleva puesto. Nulo si no lleva ninguno. */
  readonly iva: string | null;
  /**
   * Se pidió un cambio que se cobra hoy y **el banco no lo ha aprobado** (0223): la suscripción sigue
   * como estaba, y el cambio espera a que se pague su factura (`pending_update` de Stripe).
   */
  readonly cambioSinPagar: boolean;
  /**
   * El calendario puesto (`sub_sched_…`), haya o no algo por llegar. Sigue puesto el primer periodo
   * después de una bajada, y mientras está, Stripe no deja cancelar sin soltarlo antes.
   */
  readonly calendario: string | null;
  /** Lo programado para cuando acabe lo pagado (0227). Nulo: seguirá como está. */
  readonly programado: LoProgramado | null;
  /**
   * El instante de su primer cobro: el día que acabó (o acabará) la prueba, o el que empezó. De él se
   * cuentan los meses de su oferta (0247), y no se mueve al cambiar de plan ni de cada cuánto se paga.
   */
  readonly primerCobro: string | null;
  /** Los cupones que lleva puestos, por su identificador: rebajan **la próxima factura**. */
  readonly cupones: readonly string[];
}

/** Cuánto descuenta un cupón y durante cuánto: una vez, unos meses o siempre. */
export interface CuponQueHaceFalta {
  readonly porcentaje: number;
  readonly dura: 'una_vez' | 'siempre' | number;
}

/** Un cambio que Stripe hará solo al acabar lo pagado: el calendario de la suscripción (0227). */
export interface LoProgramado {
  readonly lineas: readonly Pick<LineaDeStripe, 'clave' | 'cantidad'>[];
  /** El instante en que entra. */
  readonly el: string;
}

/** Lo que le pasa a una línea: cambia la que había, se añade una o se quita. */
export type CambioDeLinea =
  | { readonly id: string; readonly precio?: string; readonly cantidad: number }
  | { readonly precio: string; readonly cantidad: number }
  | { readonly id: string; readonly quitar: true };

/** Lo que se cambia de lo que se paga: los precios, los locales o los dos. */
export interface CambioDeLoQueSePaga {
  /** Las que cambian; las que no se nombran, siguen como están. Sin decirlo, no se toca lo que se paga. */
  readonly lineas?: readonly CambioDeLinea[];
  /**
   * En los días gratis: cambia sin cobrar nada, y la prueba sigue hasta su día. Si no, **la diferencia se
   * cobra hoy** (0227), pague al mes o al año.
   */
  readonly sinCobrar?: boolean;
  /** El instante desde el que se cuenta, en segundos: así se cobra lo mismo que se enseñó. */
  readonly momento?: number;
  /**
   * El cupón de lo que se cobra hoy, o nulo para cobrarlo sin ninguno (0247). Sin decirlo, el que lleve
   * puesto, que es el de la próxima factura y no siempre el de este mes.
   */
  readonly cupon?: string | null;
  /**
   * El tipo de IVA aparte (0135): una suscripción de antes llevaba el «incluido», y con un precio sin IVA
   * tiene que sumarlo; y quien se muda a Canarias deja de llevarlo (0281). Sin decirlo, el que lleve.
   */
  readonly iva?: string;
}

export interface DatosDelPago {
  readonly cliente: string;
  /** Una por plan, con sus locales (0286). */
  readonly lineas: readonly { readonly precio: string; readonly cantidad: number }[];
  readonly diasDePrueba: number | null;
  readonly organizacionId: string;
  readonly iva: string;
  /** A dónde vuelve al pagar. Lleva `{CHECKOUT_SESSION_ID}`, que pone Stripe. */
  readonly exito: string;
  /** A dónde vuelve si se echa atrás. */
  readonly cancelar: string;
  /** El texto junto al botón de pagar: la renovación y cómo cancelar. */
  readonly aviso: string;
  /** El cupón que se enseña y se aplica **en esta página** (0247). Nulo: el precio normal. */
  readonly cupon: string | null;
  /** Lleva una oferta de Estook: la página no deja escribir otro código, porque no se suman. */
  readonly conOferta: boolean;
  /** Si la página pide el NIF. En Gestión es opcional, y se pone antes con `ponerLaFactura` (0231). */
  readonly pideElNif: boolean;
  /**
   * Ya se le ha puesto con qué datos sale su factura (0281): la página ni los pide ni los cambia. Sin esto,
   * Stripe guardaba encima la dirección de la tarjeta.
   */
  readonly conSuFactura: boolean;
}

/** Lo que se cobraría hoy por un cambio, en céntimos. */
export interface LoDeHoyEnStripe {
  /** Con el IVA: lo que sale de la tarjeta. */
  readonly total: number;
  /** De dónde sale, sin IVA (0232). Nulo si los renglones de Stripe no suman ese total. */
  readonly desglose: {
    readonly nuevo: number;
    readonly descontado: number;
    readonly iva: number;
  } | null;
}

/** Los renglones de la factura previa: los positivos son lo nuevo y los negativos, lo que ya se pagó. */
function elDesglose(factura: FacturaPrevia, total: number): LoDeHoyEnStripe['desglose'] {
  const { lines, total_excluding_tax: sinIva } = factura;
  if (lines === undefined || lines.has_more || typeof sinIva !== 'number') return null;
  const suma = (de: (importe: number) => boolean) =>
    lines.data.reduce((a, l) => (de(l.amount) ? a + l.amount : a), 0);
  const nuevo = suma((i) => i > 0);
  const descontado = -suma((i) => i < 0);
  if (nuevo - descontado !== sinIva || total < sinIva || total <= 0) return null;
  return { nuevo, descontado, iva: total - sinIva };
}

/** De una factura previa (`/invoices/create_preview`), lo que se lee. */
interface FacturaPrevia {
  readonly amount_due?: number;
  readonly total_excluding_tax?: number | null;
  readonly lines?: {
    readonly data: readonly { readonly amount: number }[];
    readonly has_more: boolean;
  };
}

/** Con qué datos sale la factura de un cliente. */
export interface DatosDeLaFactura {
  readonly nif: string;
  readonly nombre: string;
  /** La calle y el número. La app de antes de la 0281 manda aquí la dirección entera, sin lo demás. */
  readonly linea: string;
  readonly codigoPostal?: string;
  readonly municipio?: string;
  readonly provincia?: string;
}

export interface DireccionesDeEstook {
  /** Donde Stripe manda sus avisos. */
  readonly aviso: string;
  readonly privacidad: string;
  readonly condiciones: string;
  /** A donde vuelve el portal: Ajustes → Suscripción. */
  readonly vuelta: string;
}

export interface Pagos {
  readonly modo: ModoDeStripe;
  /** Crea lo que falte en Stripe y lo devuelve todo. Se puede llamar las veces que haga falta. */
  prepararCatalogo(
    hay: Partial<CatalogoDeStripe> | null,
    en: DireccionesDeEstook,
    precios: readonly PrecioQueHaceFalta[],
  ): Promise<CatalogoDeStripe>;
  /**
   * El cupón de un descuento (0076, 0247): uno por tanto por ciento y por lo que dura, que se busca por su
   * identificador fijo y se crea si no está. Se puede llamar siempre.
   */
  prepararElCupon(cupon: CuponQueHaceFalta): Promise<string>;
  crearCliente(datos: {
    readonly correo: string;
    readonly nombre: string;
    readonly organizacionId: string;
  }): Promise<string>;
  /** Si el cliente ya tiene un NIF puesto: sin él, sus cobros llevan recibo y no factura (0231). */
  tieneNif(cliente: string): Promise<boolean>;
  /** Pone el NIF, el nombre y la dirección en las facturas del cliente. El NIF de antes se cambia. */
  ponerLaFactura(cliente: string, datos: DatosDeLaFactura): Promise<void>;
  /** Con qué datos sale hoy la factura de un cliente. Nulo si le falta el NIF o la dirección. */
  leerLaFactura(cliente: string): Promise<DatosDeLaFactura | null>;
  /** La página de pago de Stripe (Checkout). */
  crearPago(datos: DatosDelPago): Promise<{ readonly id: string; readonly url: string }>;
  /** El portal: la tarjeta, las facturas y los datos de facturación. */
  crearPortal(cliente: string, configuracion: string, vuelta: string): Promise<string>;
  leerSuscripcion(id: string): Promise<SuscripcionDeStripe>;
  /** Lo que dejó una página de pago: la suscripción y el cliente, si se pagó. */
  leerPago(id: string): Promise<{
    readonly suscripcion: string | null;
    readonly cliente: string | null;
    readonly organizacionId: string | null;
  }>;
  /**
   * Las facturas cobradas, de la más nueva a la más vieja (A4 · 0077). Sirve una vez,
   * para traer lo cobrado antes de A4: desde entonces cada cobro llega en su aviso.
   */
  losCobros(): Promise<readonly CobroDeStripe[]>;
  /** Lo que se cobraría hoy por un cambio, dicho por Stripe y sin hacerlo. En céntimos, con el IVA. */
  loQueSeCobraria(id: string, cambio: CambioDeLoQueSePaga): Promise<LoDeHoyEnStripe>;
  /**
   * Deja un cambio **para cuando acabe lo pagado**, sin cobrar ni devolver nada (0227). Si ya había otro
   * programado, este ocupa su sitio.
   */
  programar(
    suscripcion: SuscripcionDeStripe,
    cambio: {
      readonly lineas: readonly { readonly precio: string; readonly cantidad: number }[];
      readonly intervalo: 'month' | 'year';
      readonly iva: string;
      /** El cupón del periodo que empieza ese día, o nulo sin ninguno. Sin decirlo, el que lleve hoy. */
      readonly cupon?: string | null;
    },
  ): Promise<SuscripcionDeStripe>;
  /** Quita el calendario: la suscripción sigue como está hoy, y lo programado no llega. */
  soltar(calendario: string): Promise<void>;
  cambiarSuscripcion(
    id: string,
    cambios: CambioDeLoQueSePaga & {
      /**
       * Qué pasa si el banco no aprueba lo que se cobra hoy. De fábrica, **no cambia nada** y su
       * factura espera en «Tarjeta y facturas». Con `nada`, ni eso: es para quien ya tiene un cambio
       * programado, que Stripe no deja tocar con una factura esperando. Con `impago`, cambia y queda
       * como un cobro fallido: es para lo que hace el reloj, sin nadie delante.
       */
      readonly siNoPasa?: 'impago' | 'nada';
      readonly cancelarAlAcabar?: boolean;
      /** Alargar la prueba hasta ese día (A2): sin cobrar nada por el cambio. */
      readonly pruebaHasta?: Date;
    },
  ): Promise<SuscripcionDeStripe>;
}

/** Stripe no ha contestado bien. Lleva lo que dijo, para el registro y no para la pantalla. */
export class StripeNoContesta extends Error {
  readonly estado: number;
  readonly motivo: string;

  constructor(estado: number, motivo = '') {
    super(`Stripe ha contestado ${estado}${motivo === '' ? '' : `: ${motivo}`}`);
    this.name = 'StripeNoContesta';
    this.estado = estado;
    this.motivo = motivo;
  }
}

// ── El formulario de Stripe ──────────────────────────────────────────────────

type Valor = string | number | boolean | null | undefined | Valor[] | { [clave: string]: Valor };

/**
 * Stripe no recibe JSON: recibe un formulario con los objetos aplanados
 * (`line_items[0][price]`). Lo nulo o sin definir no se manda.
 */
export function aFormulario(datos: Record<string, Valor>): URLSearchParams {
  const pares = new URLSearchParams();
  const meter = (clave: string, valor: Valor) => {
    if (valor === null || valor === undefined) return;
    if (Array.isArray(valor)) {
      valor.forEach((uno, i) => {
        meter(`${clave}[${String(i)}]`, uno);
      });
    } else if (typeof valor === 'object') {
      for (const [dentro, uno] of Object.entries(valor)) meter(`${clave}[${dentro}]`, uno);
    } else {
      pares.append(clave, String(valor));
    }
  };
  for (const [clave, valor] of Object.entries(datos)) meter(clave, valor);
  return pares;
}

// ── La firma de los avisos ───────────────────────────────────────────────────

/** Cinco minutos, lo mismo que las librerías de Stripe. Nunca cero. */
export const MARGEN_DE_LA_FIRMA_S = 300;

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

/**
 * Si un aviso lo manda Stripe de verdad.
 *
 * La cabecera `Stripe-Signature` trae `t=<segundos>` y una o más `v1=<hex>`; lo
 * firmado es `<t>.<cuerpo tal cual>` con HMAC-SHA256 y el secreto del aviso. Se
 * ignora todo lo que no sea `v1` (el `v0` de pruebas incluido, que es el camino de
 * un ataque de degradación) y lo que llegue con más de cinco minutos.
 */
export async function laFirmaEsDeStripe(
  cuerpo: string,
  cabecera: string | null,
  secreto: string,
  ahoraS: number,
): Promise<boolean> {
  if (cabecera === null || secreto === '') return false;
  let momento: number | null = null;
  const firmas: string[] = [];
  for (const trozo of cabecera.split(',')) {
    const [clave, valor] = trozo.split('=', 2).map((x) => x.trim());
    if (clave === 't' && valor !== undefined && /^\d+$/.test(valor)) momento = Number(valor);
    if (clave === 'v1' && valor !== undefined) firmas.push(valor);
  }
  if (momento === null || firmas.length === 0) return false;
  if (Math.abs(ahoraS - momento) > MARGEN_DE_LA_FIRMA_S) return false;

  const clave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secreto),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const esperada = aHex(
    await crypto.subtle.sign(
      'HMAC',
      clave,
      new TextEncoder().encode(`${String(momento)}.${cuerpo}`),
    ),
  );
  return firmas.some((firma) => igualesSinPrisa(firma, esperada));
}

/** Firma un aviso como lo firma Stripe. Solo para las pruebas y el Stripe de mentira. */
export async function firmarComoStripe(
  cuerpo: string,
  secreto: string,
  ahoraS: number,
): Promise<string> {
  const clave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secreto),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const firma = aHex(
    await crypto.subtle.sign(
      'HMAC',
      clave,
      new TextEncoder().encode(`${String(ahoraS)}.${cuerpo}`),
    ),
  );
  return `t=${String(ahoraS)},v1=${firma}`;
}

// ── Lo que se crea en Stripe ─────────────────────────────────────────────────

/**
 * Los avisos que se piden a Stripe: los que cambian el estado de una cuenta, y desde
 * A3 (0076) el de **la prueba que acaba**, que es cuando se pone el descuento del
 * primer mes. Stripe lo manda tres días antes de que acabe (o en el momento, si la
 * prueba es más corta). Cambiar esta lista hace que se le vuelva a pedir a Stripe.
 */
export const AVISOS_QUE_SE_PIDEN = [
  'checkout.session.completed',
  // Lo que se cambia en «Tarjeta y facturas» (0281): la ficha de la empresa lo coge de ahí.
  'customer.updated',
  'customer.tax_id.created',
  'customer.tax_id.updated',
  'customer.tax_id.deleted',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.subscription.paused',
  'customer.subscription.resumed',
  'customer.subscription.trial_will_end',
  'invoice.paid',
  'invoice.payment_failed',
  // A4 (0077): lo devuelto, que se resta de lo cobrado.
  'charge.refunded',
] as const;

/**
 * El identificador fijo de un cupón: `estook-rebaja-20-1` es un 20 % una vez; `-3`, tres meses; `-siempre`,
 * mientras esté puesto. Así se encuentra otra vez, y se sabe qué descuenta sin preguntarlo.
 */
export function elIdDelCupon({ porcentaje, dura }: CuponQueHaceFalta): string {
  const cuanto = String(porcentaje).replace('.', '_');
  return `estook-rebaja-${cuanto}-${dura === 'una_vez' ? '1' : String(dura)}`;
}

/** Lo que descuenta un cupón **de los nuestros**. Nulo si lo puso alguien a mano en Stripe. */
export function loQueDescuentaElCupon(id: string): number | null {
  const suyo = /^estook-(?:rebaja-(\d+(?:_\d+)?)-(?:siempre|\d+)|primer-mes-(\d+))$/.exec(id);
  const cuanto = suyo?.[1] ?? suyo?.[2];
  return cuanto === undefined ? null : Number(cuanto.replace('_', '.'));
}

/** Cada plan, su producto; cada precio, su nombre. Los importes, del dominio (`PLANES`). */
export interface PrecioQueHaceFalta {
  readonly clave: string;
  readonly producto: string;
  readonly nombreDelProducto: string;
  readonly centimos: number;
  readonly intervalo: 'month' | 'year';
}

/** La fecha de Madrid de un instante de Stripe (segundos). */
export function fechaDeMadrid(segundos: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(
    new Date(segundos * 1000),
  );
}

function laMarca(marca: string): string {
  const conocidas: Record<string, string> = {
    visa: 'Visa',
    mastercard: 'Mastercard',
    amex: 'American Express',
    discover: 'Discover',
    diners: 'Diners',
    jcb: 'JCB',
    unionpay: 'UnionPay',
  };
  return conocidas[marca] ?? marca.charAt(0).toUpperCase() + marca.slice(1);
}

/**
 * Un importe de Stripe, sin IVA. Los precios de Estook son sin IVA desde la 0135
 * (`exclusive`); los de antes lo llevaban dentro (`inclusive`), y se le quita.
 */
function sinElIvaSiLoLleva(importe: number, comoLlevaElIva: unknown): number {
  return comoLlevaElIva === 'inclusive' ? laCuotaSinIva(importe) : importe;
}

/** El primer tipo de IVA de una suscripción: Stripe manda el objeto o solo su identificador. */
function elIvaPuesto(tipos: unknown): string | null {
  const primero: unknown = Array.isArray(tipos) ? tipos[0] : null;
  if (typeof primero === 'string') return primero;
  const id = (primero as { id?: unknown } | null | undefined)?.id;
  return typeof id === 'string' ? id : null;
}

/** Los campos de Stripe de un cambio de precio o de locales: los mismos al enseñarlo y al hacerlo. */
function laParteQueSePaga(c: CambioDeLoQueSePaga) {
  return {
    items: (c.lineas ?? []).map((l) =>
      'quitar' in l
        ? { id: l.id, deleted: true }
        : { id: 'id' in l ? l.id : undefined, price: l.precio, quantity: l.cantidad },
    ),
    // `create_prorations` solo lo apuntaría para la factura siguiente: al año, un año después (0223).
    proration_behavior: c.sinCobrar === true ? 'none' : 'always_invoice',
    proration_date: c.sinCobrar === true ? undefined : c.momento,
  };
}

/** Los descuentos, como los pide Stripe: sin decir nada, los que haya; vacío, ninguno. */
function losDescuentos(cupon: string | null | undefined): Record<string, Valor> {
  if (cupon === undefined) return {};
  return { discounts: cupon === null ? '' : [{ coupon: cupon }] };
}

/** Los cupones puestos en una suscripción. Con `discounts` abierto, cada uno dice de dónde sale. */
function losCuponesPuestos(descuentos: unknown): readonly string[] {
  if (!Array.isArray(descuentos)) return [];
  return (descuentos as readonly unknown[]).map((uno) => {
    const { source, id } = (typeof uno === 'object' && uno !== null ? uno : { id: uno }) as {
      source?: { coupon?: unknown };
      id?: unknown;
    };
    return elId(source?.coupon) ?? (typeof id === 'string' ? id : 'sin-nombre');
  });
}

/** Un identificador de Stripe, venga suelto o dentro de su objeto (`expand`). */
function elId(cosa: unknown): string | null {
  if (typeof cosa === 'string') return cosa;
  const id = (cosa as { id?: unknown } | null | undefined)?.id;
  return typeof id === 'string' ? id : null;
}

interface FaseDeStripe {
  readonly start_date: number;
  readonly end_date: number;
  readonly items: readonly { readonly price: unknown; readonly quantity?: number }[];
  readonly default_tax_rates?: unknown;
  readonly discounts?: readonly {
    readonly coupon?: unknown;
    readonly discount?: unknown;
    readonly promotion_code?: unknown;
  }[];
}

interface CalendarioDeStripe {
  readonly id: string;
  readonly status?: string;
  readonly current_phase: { readonly start_date: number; readonly end_date: number } | null;
  readonly phases: readonly FaseDeStripe[];
}

/** La fase que empieza cuando acaba la de ahora: lo que está programado. */
function loQueViene(calendario: unknown): LoProgramado | null {
  if (typeof calendario !== 'object' || calendario === null) return null;
  const { status, current_phase: ahora, phases } = calendario as CalendarioDeStripe;
  if (status !== 'active' || ahora === null) return null;
  const fase = phases.find((f) => f.start_date >= ahora.end_date);
  if (fase === undefined || fase.items.length === 0) return null;
  return {
    lineas: fase.items.map((linea) => {
      const precio = linea.price as { lookup_key?: string | null } | string;
      return {
        clave: typeof precio === 'object' ? (precio.lookup_key ?? null) : null,
        cantidad: linea.quantity ?? 1,
      };
    }),
    el: new Date(fase.start_date * 1000).toISOString(),
  };
}

/** Lo que se pide abierto al leer una suscripción: la tarjeta, el precio de lo programado y sus descuentos. */
const ABIERTO = ['default_payment_method', 'schedule.phases.items.price', 'discounts'];

/** Una línea de Stripe (`items.data[]`). Los precios de antes de la 0135 llevaban el IVA dentro. */
function traducirLinea(linea: Record<string, unknown>): LineaDeStripe {
  const precio = (linea['price'] ?? {}) as Record<string, unknown>;
  const cantidad = Number(linea['quantity'] ?? 1);
  return {
    id: typeof linea['id'] === 'string' ? linea['id'] : '',
    precio: elId(precio),
    clave: (precio['lookup_key'] as string | null | undefined) ?? null,
    cantidad,
    importe:
      typeof precio['unit_amount'] === 'number'
        ? sinElIvaSiLoLleva(precio['unit_amount'] * cantidad, precio['tax_behavior'])
        : null,
  };
}

/** Lo que se cobra cada vez por todas. Nulo si de alguna no se sabe. */
function loQueSuman(lineas: readonly LineaDeStripe[]): number | null {
  const importes = lineas.flatMap((l) => (l.importe === null ? [] : [l.importe]));
  return lineas.length === 0 || importes.length < lineas.length
    ? null
    : importes.reduce((suma, x) => suma + x, 0);
}

/** Lo que devuelve Stripe de una suscripción, a lo que Estook entiende. */
export function traducirSuscripcion(s: Record<string, unknown>): SuscripcionDeStripe {
  const deStripe = (s['items'] as { data?: Record<string, unknown>[] } | undefined)?.data ?? [];
  const lineas = deStripe.map(traducirLinea);
  // Todas acaban el mismo día: van en la misma suscripción y se pagan cada lo mismo.
  const linea = deStripe[0] ?? {};
  const metadatos = (s['metadata'] ?? {}) as Record<string, string>;
  const pago = s['default_payment_method'];
  const tarjeta =
    typeof pago === 'object' && pago !== null
      ? ((pago as Record<string, unknown>)['card'] as
          { brand?: string; last4?: string } | undefined)
      : undefined;
  const finDelPeriodo =
    (linea['current_period_end'] as number | undefined) ??
    (s['current_period_end'] as number | undefined) ??
    null;
  const estado = typeof s['status'] === 'string' ? s['status'] : '';
  const finDePrueba = s['trial_end'] as number | null | undefined;
  // `trial_end` sigue ahí después de acabar la prueba; `start_date` es cuando se creó.
  const primerCobro = finDePrueba ?? (s['start_date'] as number | null | undefined) ?? null;

  return {
    id: String(s['id']),
    estadoDeStripe: estado,
    cliente: String(s['customer']),
    organizacionId: metadatos['organizacion_id'] ?? null,
    lineas,
    importe: loQueSuman(lineas),
    pruebaHasta:
      estado === 'trialing' && typeof finDePrueba === 'number' ? fechaDeMadrid(finDePrueba) : null,
    periodoHasta: finDelPeriodo === null ? null : new Date(finDelPeriodo * 1000).toISOString(),
    cancelaAlAcabar:
      estado !== 'canceled' &&
      (s['cancel_at_period_end'] === true || typeof s['cancel_at'] === 'number'),
    tarjeta:
      tarjeta?.brand !== undefined && tarjeta.last4 !== undefined
        ? `${laMarca(tarjeta.brand)} ···· ${tarjeta.last4}`
        : null,
    iva: elIvaPuesto(s['default_tax_rates']),
    cambioSinPagar: typeof s['pending_update'] === 'object' && s['pending_update'] !== null,
    calendario: elId(s['schedule']),
    programado: loQueViene(s['schedule']),
    primerCobro: primerCobro === null ? null : new Date(primerCobro * 1000).toISOString(),
    cupones: losCuponesPuestos(s['discounts']),
  };
}

// ── Lo cobrado y lo devuelto (A4 · 0077) ─────────────────────────────────────

/**
 * Una factura cobrada, con sus cifras tal cual. Lo que es sin IVA de lo pagado lo
 * cuenta la aplicación con el motor de dinero (regla 9), no aquí.
 */
export interface CobroDeStripe {
  /** La factura (`in_…`). */
  readonly id: string;
  readonly cliente: string;
  /** Lo pagado, con el IVA, en céntimos: `amount_paid`. */
  readonly importe: number;
  /** La factura entera, con el IVA (`total`) y sin él (`total_excluding_tax`). */
  readonly total: number;
  readonly totalSinIva: number;
  readonly cobradoEn: string;
  /** `billing_reason`: el alta, el periodo nuevo o un cambio de plan. */
  readonly motivo: string | null;
  /** De qué es (0248): el producto, los locales y el periodo que cubre. Nulos si la factura no lo dice. */
  readonly producto: string | null;
  readonly locales: number | null;
  readonly desde: string | null;
  readonly hasta: string | null;
  /** Lo de cada plan, **si cobra más de uno** (0286): el producto, sus locales y su importe. Si no, vacío. */
  readonly partes: readonly {
    readonly producto: string;
    readonly locales: number;
    readonly importe: number;
  }[];
}

/**
 * De qué es una factura, por su línea más grande: al cambiar de plan lleva dos, lo que se abona del de antes,
 * en negativo, y lo nuevo. Los campos son los de sus líneas (`amount`, `quantity`, `period` y
 * `pricing.price_details.product`), mirados en facturas de prueba el 29-dic-2026.
 */
function deQueEs(
  f: Record<string, unknown>,
): Pick<CobroDeStripe, 'producto' | 'locales' | 'desde' | 'hasta' | 'partes'> {
  const lineas = ((f['lines'] as { data?: unknown } | undefined)?.data ?? []) as readonly {
    amount?: number;
    quantity?: number | null;
    period?: { start?: number; end?: number };
    pricing?: { price_details?: { product?: string } | null } | null;
  }[];
  const grande = lineas.reduce<(typeof lineas)[number] | undefined>(
    (mayor, l) => (mayor === undefined || (l.amount ?? 0) > (mayor.amount ?? 0) ? l : mayor),
    undefined,
  );
  const dia = (s: number | undefined) =>
    typeof s === 'number' ? new Date(s * 1000).toISOString() : null;
  const cuantos = grande?.quantity;
  // Lo que se cobra de cada uno. Lo que se abona del plan de antes no es otro plan que se pague.
  const porProducto = new Map<string, { locales: number; importe: number }>();
  for (const l of lineas) {
    const producto = l.pricing?.price_details?.product;
    if (producto === undefined || (l.amount ?? 0) <= 0) continue;
    const ya = porProducto.get(producto) ?? { locales: 0, importe: 0 };
    porProducto.set(producto, {
      locales: Math.max(ya.locales, l.quantity ?? 1),
      importe: ya.importe + (l.amount ?? 0),
    });
  }
  return {
    producto: grande?.pricing?.price_details?.product ?? null,
    locales: typeof cuantos === 'number' && cuantos > 0 ? cuantos : null,
    desde: dia(grande?.period?.start),
    hasta: dia(grande?.period?.end),
    partes:
      porProducto.size < 2
        ? []
        : [...porProducto].map(([producto, suyo]) => ({ producto, ...suyo })),
  };
}

/**
 * Una factura de Stripe, a lo que se apunta. Nula si no se cobró nada: la factura de
 * cero euros con que empieza una prueba no es un cobro.
 *
 * Campos de la referencia de la API de Stripe (el objeto Invoice): `amount_paid`,
 * `total`, `total_excluding_tax`, `status_transitions.paid_at`, `customer`,
 * `billing_reason` y `created`.
 */
export function traducirCobro(f: Record<string, unknown>): CobroDeStripe | null {
  const pagado = typeof f['amount_paid'] === 'number' ? f['amount_paid'] : 0;
  if (pagado <= 0 || typeof f['id'] !== 'string') return null;
  const total = typeof f['total'] === 'number' ? f['total'] : pagado;
  const totalSinIva =
    typeof f['total_excluding_tax'] === 'number' ? f['total_excluding_tax'] : total;
  const transiciones = (f['status_transitions'] ?? {}) as { paid_at?: unknown };
  const cuando =
    typeof transiciones.paid_at === 'number'
      ? transiciones.paid_at
      : typeof f['created'] === 'number'
        ? f['created']
        : null;
  const cliente = f['customer'];
  const expandido =
    typeof cliente === 'object' && cliente !== null ? (cliente as { id?: unknown }).id : null;
  return {
    id: f['id'],
    cliente: typeof cliente === 'string' ? cliente : typeof expandido === 'string' ? expandido : '',
    importe: pagado,
    total,
    totalSinIva,
    cobradoEn: new Date((cuando ?? 0) * 1000).toISOString(),
    motivo: typeof f['billing_reason'] === 'string' ? f['billing_reason'] : null,
    ...deQueEs(f),
  };
}

/**
 * Lo devuelto de un cargo, **en total**: `amount_refunded` es lo devuelto hasta ahora
 * (el objeto Charge del aviso `charge.refunded`). Lo de cada vez lo cuenta quien lo
 * apunta, restando lo que ya tenía.
 */
export interface DevolucionDeStripe {
  readonly cargo: string;
  readonly cliente: string;
  readonly devuelto: number;
  /** Lo que se cobró y cuándo (`amount` y `created`): el cargo ya no dice de qué factura es. */
  readonly cobrado: number | null;
  readonly cobradoEn: string | null;
}

export function traducirDevolucion(c: Record<string, unknown>): DevolucionDeStripe | null {
  if (typeof c['id'] !== 'string' || typeof c['customer'] !== 'string') return null;
  return {
    cargo: c['id'],
    cliente: c['customer'],
    devuelto: typeof c['amount_refunded'] === 'number' ? c['amount_refunded'] : 0,
    cobrado: typeof c['amount'] === 'number' ? c['amount'] : null,
    cobradoEn:
      typeof c['created'] === 'number' ? new Date(c['created'] * 1000).toISOString() : null,
  };
}

/**
 * El Stripe de verdad. Nulo sin clave, y el modo lo dice la clave: `sk_test_` o
 * `rk_test_` es de prueba; `sk_live_` o `rk_live_`, real.
 */
/** Cuántos precios deja buscar Stripe por su nombre en una sola petición (`lookup_keys`). */
export const CLAVES_POR_BUSQUEDA = 10;

/** Una lista, en trozos de `tamano` como mucho. */
export function enTandas<T>(lista: readonly T[], tamano: number): T[][] {
  const tandas: T[][] = [];
  for (let i = 0; i < lista.length; i += tamano) tandas.push(lista.slice(i, i + tamano));
  return tandas;
}

/** Más que a los demás: cambiar de plan calcula lo que falta por pagar, y cortarlo a medias confunde. */
const ESPERA_DE_STRIPE_MS = 20_000;

export function pagosDeStripe(
  clave: string | undefined = variable('STRIPE_SECRET_KEY'),
): Pagos | null {
  if (clave === undefined || clave.trim() === '') return null;
  const laClave = clave.trim();
  const modo: ModoDeStripe = /^(sk|rk)_live_/.test(laClave) ? 'real' : 'prueba';

  async function pedir<T>(
    metodo: 'GET' | 'POST' | 'DELETE',
    camino: string,
    datos: Record<string, Valor> = {},
    idempotencia?: string,
  ): Promise<T> {
    const formulario = aFormulario(datos).toString();
    const conCuerpo = metodo === 'POST';
    const respuesta = await pedirConTiempo(
      `${RAIZ}${camino}${!conCuerpo && formulario !== '' ? `?${formulario}` : ''}`,
      {
        method: metodo,
        headers: {
          Authorization: `Bearer ${laClave}`,
          'Stripe-Version': VERSION_DE_STRIPE,
          ...(conCuerpo ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
          ...(idempotencia === undefined ? {} : { 'Idempotency-Key': idempotencia }),
        },
        ...(conCuerpo ? { body: formulario } : {}),
      },
      () => new StripeNoContesta(NO_HA_CONTESTADO, 'no ha contestado a tiempo'),
      ESPERA_DE_STRIPE_MS,
    );
    const leido = (await respuesta.json().catch(() => null)) as
      (T & { error?: { message?: string } }) | null;
    if (!respuesta.ok || leido === null) {
      throw new StripeNoContesta(respuesta.status, leido?.error?.message?.slice(0, 400) ?? '');
    }
    return leido;
  }

  async function losPrecios(
    hay: Readonly<Record<string, string>>,
    hacenFalta: readonly PrecioQueHaceFalta[],
  ): Promise<Record<string, string>> {
    const faltan = hacenFalta.filter((p) => hay[p.clave] === undefined);
    const resultado: Record<string, string> = { ...hay };
    if (faltan.length === 0) return resultado;

    // Los que ya existan en Stripe (de otra vez) se encuentran por su nombre, **de diez en
    // diez**: Stripe no deja buscar más a la vez. Con los precios de la 0160 faltaban catorce
    // y contestaba que no, y nadie podía pagar (Richi, 10-dic: «no hemos podido hablar con
    // el sistema de pago» al elegir Pro).
    for (const tanda of enTandas(faltan, CLAVES_POR_BUSQUEDA)) {
      const encontrados = await pedir<{ data: { id: string; lookup_key: string | null }[] }>(
        'GET',
        '/prices',
        { active: true, limit: 100, lookup_keys: tanda.map((p) => p.clave) },
      );
      for (const precio of encontrados.data) {
        if (precio.lookup_key !== null) resultado[precio.lookup_key] = precio.id;
      }
    }

    for (const falta of faltan) {
      if (resultado[falta.clave] !== undefined) continue;
      // El producto, con su identificador fijo: si ya existe, Stripe lo dice y se sigue.
      await pedir('POST', '/products', {
        id: falta.producto,
        name: falta.nombreDelProducto,
        metadata: { estook: falta.producto },
      }).catch((fallo: unknown) => {
        if (!(fallo instanceof StripeNoContesta) || fallo.estado !== 400) throw fallo;
      });
      const creado = await pedir<{ id: string }>(
        'POST',
        '/prices',
        {
          product: falta.producto,
          currency: 'eur',
          unit_amount: falta.centimos,
          recurring: { interval: falta.intervalo },
          lookup_key: falta.clave,
          // Sin IVA, y el IVA aparte (0135): «Esencial 39 € + IVA».
          tax_behavior: 'exclusive',
          nickname: falta.clave,
        },
        `precio-${falta.clave}`,
      );
      resultado[falta.clave] = creado.id;
    }
    return resultado;
  }

  /**
   * Un tipo de IVA, **aparte del precio** (0135): Stripe lo suma en cada factura. El de
   * antes, «incluido» (`iva-21`), se queda en Stripe para las suscripciones que ya lo
   * llevaban, y se les cambia por el de ahora cuando cambian de plan.
   */
  async function elIva(hay: string | undefined, cual: string, datos: Record<string, Valor>) {
    if (hay !== undefined) return hay;
    const lista = await pedir<{ data: { id: string; metadata: Record<string, string> }[] }>(
      'GET',
      '/tax_rates',
      { active: true, inclusive: false, limit: 100 },
    );
    const suyo = lista.data.find((t) => t.metadata['estook'] === cual);
    if (suyo !== undefined) return suyo.id;
    const creado = await pedir<{ id: string }>(
      'POST',
      '/tax_rates',
      {
        inclusive: false,
        country: 'ES',
        tax_type: 'vat',
        metadata: { estook: cual },
        ...datos,
      },
      cual,
    );
    return creado.id;
  }

  async function elPortal(hay: string | undefined, en: DireccionesDeEstook): Promise<string> {
    if (hay !== undefined) return hay;
    const creado = await pedir<{ id: string }>('POST', '/billing_portal/configurations', {
      business_profile: {
        headline: 'Estook · tu suscripción',
        privacy_policy_url: en.privacidad,
        terms_of_service_url: en.condiciones,
      },
      default_return_url: en.vuelta,
      features: {
        payment_method_update: { enabled: true },
        invoice_history: { enabled: true },
        customer_update: { enabled: true, allowed_updates: ['email', 'name', 'address', 'tax_id'] },
        // Cancelar y cambiar de plan, en Ajustes → Suscripción (Richi, 25-sep).
        subscription_cancel: { enabled: false },
        subscription_update: { enabled: false },
      },
    });
    return creado.id;
  }

  async function elAviso(
    hay: { aviso?: string; avisoSecreto?: string },
    url: string,
  ): Promise<{ aviso: string; avisoSecreto: string }> {
    if (hay.aviso !== undefined && hay.avisoSecreto !== undefined) {
      const sigue = await pedir<{ id: string; url: string; enabled_events?: string[] }>(
        'GET',
        `/webhook_endpoints/${hay.aviso}`,
      ).catch((fallo: unknown) => {
        if (fallo instanceof StripeNoContesta && fallo.estado === 404) return null;
        throw fallo;
      });
      if (sigue !== null && sigue.url === url) {
        // El mismo aviso, con el secreto que ya se tiene: si le faltan avisos que el
        // código pide ahora (A3 pidió uno más), se le cambian, sin hacer otro.
        const tiene = new Set(sigue.enabled_events ?? []);
        if (!AVISOS_QUE_SE_PIDEN.every((uno) => tiene.has(uno))) {
          await pedir('POST', `/webhook_endpoints/${hay.aviso}`, {
            enabled_events: [...AVISOS_QUE_SE_PIDEN],
          });
        }
        return { aviso: hay.aviso, avisoSecreto: hay.avisoSecreto };
      }
    }
    // El secreto solo lo da al crearlo: uno que ya exista sin su secreto no sirve, y
    // se sustituye.
    const todos = await pedir<{ data: { id: string; url: string }[] }>(
      'GET',
      '/webhook_endpoints',
      {
        limit: 100,
      },
    );
    for (const viejo of todos.data.filter((a) => a.url === url)) {
      await pedir('DELETE', `/webhook_endpoints/${viejo.id}`);
    }
    const creado = await pedir<{ id: string; secret: string }>('POST', '/webhook_endpoints', {
      url,
      enabled_events: [...AVISOS_QUE_SE_PIDEN],
      api_version: VERSION_DE_STRIPE,
      description: 'Estook · el estado de cada cuenta (0048)',
    });
    return { aviso: creado.id, avisoSecreto: creado.secret };
  }

  return {
    modo,

    async prepararCatalogo(hay, en, hacenFalta) {
      const precios = await losPrecios(hay?.precios ?? {}, hacenFalta);
      const iva = await elIva(hay?.iva, IVA_APARTE, {
        display_name: 'IVA',
        description: 'IVA general, aparte del precio',
        percentage: 21,
      });
      const sinIva = await elIva(hay?.sinIva, SIN_IVA, {
        display_name: LO_QUE_DICE_SIN_IVA,
        description: 'Canarias, Ceuta y Melilla: el servicio no está sujeto al IVA (0281)',
        percentage: 0,
      });
      const portal = await elPortal(hay?.portal, en);
      const aviso = await elAviso(
        {
          ...(hay?.aviso === undefined ? {} : { aviso: hay.aviso }),
          ...(hay?.avisoSecreto === undefined ? {} : { avisoSecreto: hay.avisoSecreto }),
        },
        en.aviso,
      );
      return { precios, iva, sinIva, portal, ...aviso };
    },

    async prepararElCupon(cupon) {
      const id = elIdDelCupon(cupon);
      const hay = await pedir<{ id: string }>('GET', `/coupons/${id}`).catch((fallo: unknown) => {
        if (fallo instanceof StripeNoContesta && fallo.estado === 404) return null;
        throw fallo;
      });
      if (hay !== null) return hay.id;
      const { porcentaje, dura } = cupon;
      const creado = await pedir<{ id: string }>(
        'POST',
        '/coupons',
        {
          id,
          percent_off: porcentaje,
          ...(typeof dura === 'number'
            ? { duration: 'repeating', duration_in_months: dura }
            : { duration: dura === 'una_vez' ? 'once' : 'forever' }),
          // Lo que lee el cliente en su factura.
          name: `${String(porcentaje).replace('.', ',')} % de descuento`,
          metadata: { estook: id },
        },
        `cupon-${id}`,
      );
      return creado.id;
    },

    async crearCliente({ correo, nombre, organizacionId }) {
      const creado = await pedir<{ id: string }>(
        'POST',
        '/customers',
        {
          email: correo,
          name: nombre,
          preferred_locales: ['es'],
          metadata: { organizacion_id: organizacionId },
        },
        `cliente-${organizacionId}`,
      );
      return creado.id;
    },

    async tieneNif(cliente) {
      const lista = await pedir<{ data: { id: string }[] }>(
        'GET',
        `/customers/${encodeURIComponent(cliente)}/tax_ids?limit=1`,
      );
      return lista.data.length > 0;
    },

    async leerLaFactura(cliente) {
      const c = await pedir<{
        deleted?: boolean;
        name?: string | null;
        address?: Record<string, string | null> | null;
        tax_ids?: { data: { type: string; value: string }[] };
      }>('GET', `/customers/${encodeURIComponent(cliente)}`, { expand: ['tax_ids'] });
      const nif = c.tax_ids?.data.find((t) => t.type === 'es_cif')?.value;
      const linea = [c.address?.['line1'], c.address?.['line2']].filter(Boolean).join(', ');
      if (c.deleted === true || nif === undefined || linea === '') return null;
      return {
        nif,
        nombre: c.name ?? '',
        linea,
        codigoPostal: c.address?.['postal_code'] ?? '',
        municipio: c.address?.['city'] ?? '',
        provincia: c.address?.['state'] ?? '',
      };
    },

    async ponerLaFactura(cliente, { nif, nombre, linea, codigoPostal, municipio, provincia }) {
      const suyo = `/customers/${encodeURIComponent(cliente)}`;
      const hay = await pedir<{ data: { id: string; value: string }[] }>(
        'GET',
        `${suyo}/tax_ids?limit=10`,
      );
      // Primero el nuevo: si Stripe no lo da por bueno, se queda el que había.
      if (!hay.data.some((t) => t.value === nif)) {
        await pedir('POST', `${suyo}/tax_ids`, { type: 'es_cif', value: nif });
        for (const viejo of hay.data) await pedir('DELETE', `${suyo}/tax_ids/${viejo.id}`);
      }
      await pedir('POST', suyo, {
        name: nombre,
        address: {
          line1: linea,
          // Vacío a propósito: la segunda línea de una dirección de antes no se queda puesta.
          line2: '',
          postal_code: codigoPostal,
          city: municipio,
          state: provincia,
          country: 'ES',
        },
      });
    },

    async crearPago(d) {
      const creado = await pedir<{ id: string; url: string }>('POST', '/checkout/sessions', {
        mode: 'subscription',
        customer: d.cliente,
        client_reference_id: d.organizacionId,
        locale: 'es',
        line_items: d.lineas.map((l) => ({ price: l.precio, quantity: l.cantidad })),
        subscription_data: {
          default_tax_rates: [d.iva],
          metadata: { organizacion_id: d.organizacionId },
          ...(d.diasDePrueba === null
            ? {}
            : {
                trial_period_days: d.diasDePrueba,
                trial_settings: { end_behavior: { missing_payment_method: 'cancel' } },
              }),
        },
        payment_method_collection: 'always',
        // Sin NIF no hay factura, y para un recibo no hace falta la dirección.
        billing_address_collection: d.pideElNif ? 'required' : 'auto',
        // El NIF, obligatorio (0223): quien contrata es una empresa, y la factura lo lleva. Stripe no se
        // lo vuelve a pedir a quien ya lo tiene puesto.
        ...(d.pideElNif ? { tax_id_collection: { enabled: true, required: 'if_supported' } } : {}),
        ...(d.conSuFactura ? {} : { customer_update: { address: 'auto', name: 'auto' } }),
        // Con una oferta de Estook, no se ofrece escribir otro código: no se suman, y Stripe
        // no deja las dos cosas a la vez en la misma página.
        ...(d.cupon !== null
          ? { discounts: [{ coupon: d.cupon }] }
          : d.conOferta
            ? {}
            : { allow_promotion_codes: true }),
        success_url: d.exito,
        cancel_url: d.cancelar,
        custom_text: { submit: { message: d.aviso } },
        metadata: { organizacion_id: d.organizacionId },
      });
      return { id: creado.id, url: creado.url };
    },

    async crearPortal(cliente, configuracion, vuelta) {
      const creado = await pedir<{ url: string }>('POST', '/billing_portal/sessions', {
        customer: cliente,
        configuration: configuracion,
        return_url: vuelta,
        locale: 'es',
      });
      return creado.url;
    },

    async leerSuscripcion(id) {
      return traducirSuscripcion(
        await pedir<Record<string, unknown>>('GET', `/subscriptions/${id}`, {
          expand: ABIERTO,
        }),
      );
    },

    async leerPago(id) {
      const sesion = await pedir<Record<string, unknown>>('GET', `/checkout/sessions/${id}`);
      return {
        suscripcion: (sesion['subscription'] as string | null) ?? null,
        cliente: (sesion['customer'] as string | null) ?? null,
        organizacionId: (sesion['client_reference_id'] as string | null) ?? null,
      };
    },

    async losCobros() {
      // De cien en cien, con `starting_after` (la paginación de la referencia de Stripe),
      // y con un tope: cincuenta páginas son cinco mil facturas, años de Estook.
      const cobros: CobroDeStripe[] = [];
      let despues: string | undefined;
      for (let pagina = 0; pagina < 50; pagina += 1) {
        const lista = await pedir<{ data: Record<string, unknown>[]; has_more: boolean }>(
          'GET',
          '/invoices',
          { status: 'paid', limit: 100, starting_after: despues },
        );
        for (const factura of lista.data) {
          const cobro = traducirCobro(factura);
          if (cobro !== null) cobros.push(cobro);
        }
        const ultima = lista.data.at(-1)?.['id'];
        if (!lista.has_more || typeof ultima !== 'string') break;
        despues = ultima;
      }
      return cobros;
    },

    async loQueSeCobraria(id, cambio) {
      const factura = await pedir<FacturaPrevia>('POST', '/invoices/create_preview', {
        subscription: id,
        subscription_details: {
          ...laParteQueSePaga(cambio),
          ...(cambio.iva === undefined ? {} : { default_tax_rates: [cambio.iva] }),
        },
        ...losDescuentos(cambio.cupon),
      });
      const total = factura.amount_due ?? 0;
      return { total, desglose: elDesglose(factura, total) };
    },

    // El caso «bajar de plan al acabar el periodo» de la guía de Stripe (Subscription schedules): un
    // calendario sacado de la suscripción, con la fase de ahora tal cual y otra detrás.
    async programar(s, cambio) {
      const calendario =
        s.calendario === null
          ? await pedir<CalendarioDeStripe>('POST', '/subscription_schedules', {
              from_subscription: s.id,
            })
          : await pedir<CalendarioDeStripe>('GET', `/subscription_schedules/${s.calendario}`);
      const ahora = calendario.phases.find(
        (f) => f.start_date === calendario.current_phase?.start_date,
      );
      if (ahora === undefined)
        throw new StripeNoContesta(500, 'el calendario no tiene fase actual');
      // Lo que no se repite en una fase, Stripe lo quita: el IVA y los descuentos van en las dos.
      const descuentos = (ahora.discounts ?? []).map((d) => ({
        discount: elId(d.discount),
        coupon: elId(d.discount) === null ? elId(d.coupon) : null,
        promotion_code: elId(d.discount) === null ? elId(d.promotion_code) : null,
      }));
      const elDeAhora = elIvaPuesto(ahora.default_tax_rates);
      try {
        await pedir('POST', `/subscription_schedules/${calendario.id}`, {
          // Al acabar la segunda, el calendario se quita solo y la suscripción sigue con lo nuevo.
          end_behavior: 'release',
          proration_behavior: 'none',
          phases: [
            {
              items: s.lineas.map((l) => ({ price: l.precio, quantity: l.cantidad })),
              start_date: ahora.start_date,
              end_date: ahora.end_date,
              default_tax_rates: elDeAhora === null ? null : [elDeAhora],
              discounts: descuentos,
              proration_behavior: 'none',
            },
            {
              items: cambio.lineas.map((l) => ({ price: l.precio, quantity: l.cantidad })),
              duration: { interval: cambio.intervalo, interval_count: 1 },
              default_tax_rates: [cambio.iva],
              discounts:
                cambio.cupon === undefined
                  ? descuentos
                  : cambio.cupon === null
                    ? null
                    : [{ coupon: cambio.cupon }],
              proration_behavior: 'none',
            },
          ],
        });
      } catch (fallo) {
        // Uno recién hecho y sin lo que se quería dentro no se deja puesto.
        if (s.calendario === null) {
          await pedir('POST', `/subscription_schedules/${calendario.id}/release`).catch(
            () => undefined,
          );
        }
        throw fallo;
      }
      return traducirSuscripcion(
        await pedir<Record<string, unknown>>('GET', `/subscriptions/${s.id}`, { expand: ABIERTO }),
      );
    },

    async soltar(calendario) {
      await pedir('POST', `/subscription_schedules/${calendario}/release`);
    },

    async cambiarSuscripcion(id, cambios) {
      const cambiaLoQueSePaga = (cambios.lineas ?? []).length > 0;
      return traducirSuscripcion(
        await pedir<Record<string, unknown>>('POST', `/subscriptions/${id}`, {
          ...(cambiaLoQueSePaga ? laParteQueSePaga(cambios) : {}),
          ...(cambiaLoQueSePaga && cambios.sinCobrar !== true
            ? {
                payment_behavior:
                  cambios.siNoPasa === 'impago'
                    ? 'allow_incomplete'
                    : // Cambiar el IVA o quitar una línea no cabe en un cambio que espera al pago: o pasa, o no se hace.
                      cambios.iva === undefined &&
                        cambios.siNoPasa !== 'nada' &&
                        cambios.lineas?.every((l) => !('quitar' in l))
                      ? 'pending_if_incomplete'
                      : 'error_if_incomplete',
              }
            : {}),
          cancel_at_period_end: cambios.cancelarAlAcabar,
          ...(cambios.pruebaHasta === undefined
            ? {}
            : {
                trial_end: Math.trunc(cambios.pruebaHasta.getTime() / 1000),
                proration_behavior: 'none',
              }),
          ...losDescuentos(cambios.cupon),
          ...(cambios.iva === undefined ? {} : { default_tax_rates: [cambios.iva] }),
          expand: ABIERTO,
        }),
      );
    },
  };
}
