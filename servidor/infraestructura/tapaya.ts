import { TOPE_DE_UN_TICKET, centimos, entreFactor } from '@estook/dominio';
import { variable } from '@estook/utiles';

/**
 * El cobro con tarjeta, con Tapaya (Estook Pay · 2 · decisión 0161).
 *
 * Como Stripe: un puerto, unas pocas llamadas `fetch` con los campos que dice la
 * documentación de Tapaya (`docs.tapaya.com`, leída entera el 2-dic-2026) y ninguno más.
 * **Se enciende al poner `TAPAYA_CLAVE_SECRETA`** en los secretos de Supabase; sin ella,
 * «Activar el cobro con tarjeta» dice que todavía no está abierto en vez de romperse.
 * `TAPAYA_ENTORNO` elige su API: «pruebas» (`api.sandbox.tapaya.com`, lo de fábrica) o «real».
 *
 * Este fichero empieza por lo que no habla con nadie y se puede probar solo: la firma de
 * sus avisos, su estado traducido al de Estook y el formulario de Estook traducido a lo
 * que pide su alta. **En pantalla Tapaya no se nombra** (0161, 1): eso es cosa de la app.
 */

export type EntornoDeTapaya = 'pruebas' | 'real';

/** La raíz de su API en cada entorno («Environments», Platform API). */
export const RAIZ_DE_TAPAYA: Readonly<Record<EntornoDeTapaya, string>> = {
  pruebas: 'https://api.sandbox.tapaya.com',
  real: 'https://api.tapaya.com',
};

export function entornoDeTapaya(valor: string | undefined): EntornoDeTapaya {
  return valor === 'real' ? 'real' : 'pruebas';
}

// ── La firma de los avisos ───────────────────────────────────────────────────

/** Cinco minutos, lo que dice Tapaya («Reject timestamps more than five minutes away»). */
export const MARGEN_DE_LA_FIRMA_DE_TAPAYA_S = 300;

/** Así empiezan sus secretos de avisos. Uno sin ese principio no es suyo. */
const PRINCIPIO_DEL_SECRETO = 'twhsec_';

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
 * Si un aviso lo manda Tapaya de verdad («Verify and Test», webhooks/receiving).
 *
 * La cabecera `X-Tapaya-Signature` es exactamente `t=<segundos>,v1=<64 letras hex>`; lo
 * firmado es `<t>.<cuerpo tal cual>` con HMAC-SHA256 y **el secreto entero**, `twhsec_`
 * incluido. Nada de leer el cuerpo como JSON antes: la firma es del cuerpo exacto.
 */
export async function laFirmaEsDeTapaya(
  cuerpo: string,
  cabecera: string | null,
  secreto: string,
  ahoraS: number,
): Promise<boolean> {
  if (cabecera === null || !secreto.startsWith(PRINCIPIO_DEL_SECRETO)) return false;
  const partes = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(cabecera.trim());
  if (partes === null) return false;
  const [, momento = '', firma = ''] = partes;
  const segundos = Number(momento);
  if (!Number.isSafeInteger(segundos)) return false;
  if (Math.abs(ahoraS - segundos) > MARGEN_DE_LA_FIRMA_DE_TAPAYA_S) return false;
  return igualesSinPrisa(firma, await hmac(secreto, `${momento}.${cuerpo}`));
}

/** Firma un aviso como lo firma Tapaya. Solo para las pruebas y el Tapaya de mentira. */
export async function firmarComoTapaya(
  cuerpo: string,
  secreto: string,
  ahoraS: number,
): Promise<string> {
  return `t=${String(ahoraS)},v1=${await hmac(secreto, `${String(ahoraS)}.${cuerpo}`)}`;
}

// ── El estado del alta ───────────────────────────────────────────────────────

/** Los estados que enseña Estook (la maqueta, apartados 2 y 3). */
export type EstadoDelCobroConTarjeta =
  'sin_empezar' | 'revisando' | 'falta_algo' | 'activado' | 'rechazado';

/**
 * Lo que dice su `GET /integrator/merchant/{id}/onboarding/status`, solo lo que se usa.
 * «Read progress from `pipeline`», y su `onboardingTone` dice quién mueve ficha.
 */
export interface PipelineDeTapaya {
  readonly stage?: string | null;
  readonly onboardingStage?: string | null;
  readonly onboardingTone?: string | null;
  /**
   * El primer paso que no está hecho (`agreementSigned`, `kybCheck`…), o nulo si están todos.
   * Con `agreementSigned`, lo que falta es que quien firma por el negocio firme el contrato.
   */
  readonly currentStep?: string | null;
  readonly actionRequired?: {
    readonly reason?: string | null;
    readonly requiredAction?: string | null;
    /** Lo que pide, para contestarlo desde Estook: un texto, un documento o una persona. */
    readonly items?: readonly unknown[] | null;
  } | null;
  readonly channels?: { readonly inStore?: string | null; readonly online?: string | null } | null;
  /**
   * Lo que el dueño aún no ha dado (`pipeline.missingItems`): no es una petición de Tapaya, sino
   * lo que le falta para mandarlo al banco (un papel sin subir, sobre todo). Nunca cambia el tono.
   */
  readonly missingItems?: readonly unknown[] | null;
}

/** Una persona del alta, como la cuenta Tapaya en su estado (`stakeholders`): solo lo que se usa. */
interface PersonaEnTapaya {
  readonly personId?: unknown;
  readonly firstName?: unknown;
  readonly lastName?: unknown;
  readonly email?: unknown;
  /** `pending`, `dataSubmitted`, `documentsSubmitted`, `accepted` o `rejected`. */
  readonly state?: unknown;
  /** Por qué se la rechazó, con las palabras de Tapaya o del banco. */
  readonly rejectedMsg?: unknown;
  /** Hasta cuándo vale el enlace de su correo. */
  readonly inviteExpiresAt?: unknown;
  /** Si firma por el negocio: a ella le llega el contrato del procesador por correo. */
  readonly isAuthorizedSignatory?: unknown;
}

/**
 * En qué va una persona con lo suyo (sus datos y sus papeles), en lo que se enseña: sin
 * empezar, con los datos puestos, con los papeles subidos, aceptada o rechazada. Un estado que
 * Tapaya añada mañana se lee como «sin empezar»: se le sigue ofreciendo el enlace.
 */
export type EnQueVaLaPersona = 'sin_empezar' | 'datos' | 'papeles' | 'aceptada' | 'rechazada';

const EN_QUE_VA: Readonly<Record<string, EnQueVaLaPersona>> = {
  pending: 'sin_empezar',
  dataSubmitted: 'datos',
  documentsSubmitted: 'papeles',
  accepted: 'aceptada',
  rejected: 'rechazada',
};

/**
 * Su estado, en el de Estook. Manda **el canal de tienda** (`channels.inStore`), que es el
 * que usa Estook: si está en marcha, está activado aunque el online lo hayan rechazado; si
 * lo han rechazado, rechazado. Si no, el tono: `actionRequired` le toca al dueño (falta
 * algo), `inProgress` a Tapaya o al banco (revisando), `live` activado y `ended` rechazado.
 * Un valor que Tapaya añada mañana se lee como «revisando»: nunca enciende el cobro.
 */
export function estadoDelAlta(pipeline: PipelineDeTapaya | null): EstadoDelCobroConTarjeta {
  if (pipeline === null) return 'sin_empezar';
  const tienda = pipeline.channels?.inStore ?? null;
  if (tienda === 'processing') return 'activado';
  if (tienda === 'rejected') return 'rechazado';
  if (pipeline.stage === 'rejected' || pipeline.stage === 'inactive') return 'rechazado';
  switch (pipeline.onboardingTone) {
    case 'actionRequired':
      return 'falta_algo';
    case 'ended':
      return 'rechazado';
    case 'live':
      return tienda === null || tienda === 'notRequested' ? 'revisando' : 'activado';
    default:
      return 'revisando';
  }
}

// ── El formulario de Estook, en lo que pide su alta ──────────────────────────

export type FormaDelNegocio = 'autonomo' | 'sociedad';
export type TipoDeLocal = 'restaurante' | 'bar' | 'cafeteria';
export type DocumentoDeIdentidad = 'dni' | 'nie' | 'pasaporte';

export interface DireccionDelAlta {
  readonly linea1: string;
  readonly linea2?: string;
  readonly ciudad: string;
  readonly codigoPostal: string;
  readonly provincia?: string;
}

/** Una persona del paso 2. De una sociedad basta el correo: Tapaya le pide el resto. */
export interface PersonaDelAlta {
  readonly correo: string;
  readonly nombre?: string;
  readonly apellidos?: string;
  readonly telefono?: string;
  /** «1980-05-21». */
  readonly nacimiento?: string;
  /** El país, en dos letras: «ES». */
  readonly nacionalidad?: string;
  /** El país donde nació, en dos letras: su API lo manda al banco («Used for Shift4 submission»). */
  readonly nacioEn?: string;
  /** Dónde se expidió el pasaporte: obligatorio con pasaporte («Mandatory when … Passport»). */
  readonly expedidoEn?: string;
  readonly documento?: {
    readonly tipo: DocumentoDeIdentidad;
    readonly numero: string;
    readonly caduca: string;
  };
  readonly domicilio?: DireccionDelAlta;
  readonly socio: boolean;
  readonly administrador: boolean;
  readonly firma: boolean;
  readonly contacto: boolean;
  readonly porcentaje?: number;
  /** Su cargo («Administrador único»; de un autónomo, «Titular»): Tapaya lo pide (`title`). */
  readonly cargo?: string;
}

/**
 * Las cifras del negocio que Tapaya pide además (su 422 del 3-dic, con IKATZ): cuántos trabajan,
 * lo facturado el último año, desde cuándo existe el negocio y el total de su balance. Al
 * autónomo también se lo pide (comprobado en sus rutas de validar el 3-dic: «Balance sheet total
 * is required»): lo que vale lo que tiene en el negocio. Las cifras, en céntimos (`minor
 * currency units`).
 */
export interface CifrasDelNegocio {
  readonly empleados: number;
  readonly facturacion: number;
  /** «2019-04-01»: la constitución de la sociedad, o el alta del autónomo en Hacienda. */
  readonly constituida: string;
  /** De una sociedad, el de sus cuentas; de un autónomo, lo que vale lo que tiene en el negocio. */
  readonly balance: number;
}

export interface DatosDelAlta {
  /** El del local en Estook: es nuestro `merchantToken`. */
  readonly localId: string;
  readonly nombreDelLocal: string;
  readonly tipoDeLocal: TipoDeLocal;
  readonly forma: FormaDelNegocio;
  readonly nombreFiscal: string;
  readonly nif: string;
  readonly correo: string;
  readonly telefono: string;
  readonly direccion: DireccionDelAlta;
  readonly personas: readonly PersonaDelAlta[];
  /** La cuenta, con su banco y su BIC: Tapaya los pide aparte del IBAN (`bic`, `bankName`). */
  readonly cuenta: {
    readonly iban: string;
    readonly titular: string;
    readonly bic: string;
    readonly banco: string;
  };
  readonly cifras: CifrasDelNegocio;
  /** Lo que se cobra de media y al mes, en céntimos (de sus ventas en Estook, o estimado). */
  readonly ticketMedio: number;
  readonly alMes: number;
  /** Los teléfonos o TPV Android con los que cobrará. */
  readonly aparatos: number;
  /**
   * La dirección de su carta en `estook.com`, que es donde vende por internet (0267). Nula si todavía no la
   * tiene: entonces se pide solo el cobro en el local.
   */
  readonly suCarta: string | null;
}

/** El número de España en su lista de países (`CountryEnum`, ISO 3166 numérico). */
export const ESPANA = 724;
/** El euro en su lista de monedas (`CurrencyEnum`, ISO 4217 numérico). */
export const EURO = 978;
/** «2 = Terminals»: solo el cobro en el local. */
const SOLO_EN_TIENDA = 2;
/**
 * «1 = Both»: en el local y por internet (0267). **Se piden las dos desde el principio**: una vez mandada el
 * alta, Tapaya no deja añadir la otra (`PROC-0003`). Cada una se aprueba por su lado.
 */
const EN_TIENDA_Y_POR_INTERNET = 1;

/** Los países que el formulario deja elegir, en su número de `CountryEnum`. */
const PAISES: Readonly<Record<string, number>> = {
  ES: ESPANA,
  PT: 620,
  FR: 250,
  IT: 380,
  DE: 276,
  GB: 826,
  MA: 504,
  RO: 642,
  CO: 170,
  AR: 32,
  VE: 862,
  EC: 218,
  PE: 604,
  CN: 156,
};

export function numeroDelPais(dosLetras: string | undefined): number {
  return PAISES[(dosLetras ?? 'ES').toUpperCase()] ?? ESPANA;
}

/** El código de actividad (MCC): 5812 restaurantes y cafeterías, 5813 bares. */
export function codigoDeActividad(tipo: TipoDeLocal): string {
  return tipo === 'bar' ? '5813' : '5812';
}

/**
 * El nombre que ve el cliente en su banco: de 5 a 22 letras (`statementDescriptor`). Sin
 * tildes ni símbolos, que los bancos no siempre pintan; si es corto, se completa.
 */
export function nombreEnElBanco(nombreDelLocal: string): string {
  const limpio = nombreDelLocal
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 .&-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  const completo = limpio.length >= 5 ? limpio : `${limpio} ESTOOK`.trim();
  return completo.slice(0, 22).trim();
}

/** El NIF o el CIF como lo espera Tapaya: 9 letras y cifras, sin espacios ni guiones. */
export function nifLimpio(nif: string): string {
  return nif
    .replace(/[\s.-]/g, '')
    .toUpperCase()
    .replace(/^ES/, '');
}

/** El documento de identidad, en su `OfficialIdTypeEnum`: el DNI y el NIE son tarjetas. */
function tipoDeDocumento(tipo: DocumentoDeIdentidad): number {
  if (tipo === 'pasaporte') return 1;
  return tipo === 'nie' ? 4 : 2;
}

function direccion(d: DireccionDelAlta) {
  return {
    line1: d.linea1,
    line2: d.linea2 ?? null,
    city: d.ciudad,
    postalCode: d.codigoPostal,
    state: d.provincia ?? null,
    countryId: ESPANA,
  };
}

function persona(p: PersonaDelAlta) {
  return {
    email: p.correo,
    firstName: p.nombre ?? null,
    lastName: p.apellidos ?? null,
    phone: p.telefono ?? null,
    dateOfBirth: p.nacimiento ?? null,
    nationalityCountryId: p.nacionalidad === undefined ? null : numeroDelPais(p.nacionalidad),
    placeOfBirthCountryId: p.nacioEn === undefined ? null : numeroDelPais(p.nacioEn),
    passportPlaceOfIssue: p.expedidoEn ?? null,
    officialIdType: p.documento === undefined ? null : tipoDeDocumento(p.documento.tipo),
    officialIdNumber: p.documento?.numero ?? null,
    officialIdExpiryDate: p.documento?.caduca ?? null,
    address: p.domicilio === undefined ? null : direccion(p.domicilio),
    role: {
      isOwner: p.socio,
      isDirector: p.administrador,
      isAuthorizedSignatory: p.firma,
      isRepresentative: p.contacto,
    },
    ownershipPercentage: p.porcentaje ?? null,
    title: p.cargo ?? null,
  };
}

/**
 * Lo de hostelería, que no se le pregunta al dueño (0161, 5): comida y bebida servidas en
 * el local, a particulares, en el momento, sin señales, en un sitio fijo y cobrado al servir.
 */
export const LO_DE_HOSTELERIA = {
  products:
    'Comida y bebida servidas en el propio local (hostelería: restaurante, bar o cafetería).',
  offeringType: 'both',
  customers: 'individuals',
  deliveryTiming: 'immediate',
  deposits: false,
  salesLocation: ['fixed'],
  chargeTiming: 'orderReceived',
  // Tarjetas regalo: no. Un bar que las venda tiene que decir qué parte de lo vendido son y
  // cuánto tardan en canjearse (`giftVoucherPercentage`…): no es lo de un bar normal.
  giftVouchers: false,
} as const;

/** Lo mismo, de lo que vende por internet: para recoger o a domicilio, y en el momento. */
export const LO_DE_HOSTELERIA_POR_INTERNET = {
  products: 'Comida y bebida preparadas en el local, para recoger o para llevar a domicilio.',
  offeringType: 'both',
  customers: 'individuals',
  deliveryTiming: 'immediate',
  deposits: false,
  giftVouchers: false,
  fulfilment: ['collection', 'shipping'],
  subscriptions: false,
} as const;

/** «1 = order placed»: se cobra al pedir (se retiene, y se cobra al aceptarlo). */
const SE_COBRA_AL_PEDIR = 1;
/**
 * Lo que se calcula que venderá por internet, de lo que vende al mes: una quinta parte. Es una previsión, que
 * es lo que pide Tapaya, y se le dice al dueño en el formulario.
 */
export const PARTE_QUE_SE_VENDE_POR_INTERNET = 5;

function loDeInternet(datos: DatosDelAlta, carta: string) {
  return {
    mcc: codigoDeActividad(datos.tipoDeLocal),
    statementDescriptor: nombreEnElBanco(datos.nombreDelLocal),
    productDescriptionAnswers: LO_DE_HOSTELERIA_POR_INTERNET,
    averageItemValue: Math.max(1, datos.ticketMedio),
    expectedMonthlyTurnover: Math.max(
      1,
      entreFactor(centimos(datos.alMes), PARTE_QUE_SE_VENDE_POR_INTERNET),
    ),
    maximumTransactionValue: TOPE_DE_UN_TICKET,
    // Con `www`, que es lo que exige: lleva a su carta (comprobado el 31-dic).
    url: `https://www.estook.com/carta/${encodeURIComponent(carta)}`,
    purchaseChargeTiming: SE_COBRA_AL_PEDIR,
    averageDeliveryDays: 0,
    topCountries: [{ countryId: ESPANA, percentage: 100 }],
  };
}

/**
 * El cuerpo de `POST /integrator/merchant/onboarding` («Submit Onboarding through the
 * API»), que crea el comercio y manda el alta en una llamada. Si algo no vale, Tapaya
 * contesta 422 con el campo y **no crea nada**: no queda un alta a medias que limpiar.
 *
 * `ofertas` son las de precio que paga el bar, la del local y la de internet
 * (`commissionProfileIds`); sin ellas, Tapaya usa la marcada por defecto, y si no hay ninguna
 * contesta 400 (ver `laOfertaDe`).
 */
export function cuerpoDelAlta(datos: DatosDelAlta, ofertas: readonly string[] = []) {
  const autonomo = datos.forma === 'autonomo';
  const titular = datos.personas[0];
  return {
    name: datos.nombreDelLocal,
    capability: datos.suCarta === null ? SOLO_EN_TIENDA : EN_TIENDA_Y_POR_INTERNET,
    merchantToken: datos.localId,
    ...(ofertas.length === 0 ? {} : { commissionProfileIds: ofertas }),
    identity: {
      legalName: datos.nombreFiscal,
      businessTypeId: autonomo ? 1 : 2,
      email: datos.correo,
      registrationNumber: nifLimpio(datos.nif),
      // El NIF de España, sin el «ES» de delante: Tapaya lo exige a los de España (`taxId`).
      // El número de IVA europeo no se manda: no todo autónomo está dado de alta en él.
      taxId: nifLimpio(datos.nif),
      incorporationDate: datos.cifras.constituida,
    },
    address: direccion(datos.direccion),
    business: {
      supportPhone: datos.telefono,
      numberOfEmployees: datos.cifras.empleados,
      annualTurnover: datos.cifras.facturacion,
      balanceSheetTotal: datos.cifras.balance,
    },
    productDescriptionAnswers: LO_DE_HOSTELERIA,
    terminal: {
      mcc: codigoDeActividad(datos.tipoDeLocal),
      statementDescriptor: nombreEnElBanco(datos.nombreDelLocal),
      averageItemValue: Math.max(1, datos.ticketMedio),
      expectedMonthlyTurnover: Math.max(1, datos.alMes),
      softposDevices: Math.max(1, datos.aparatos),
    },
    ...(datos.suCarta === null ? {} : { online: loDeInternet(datos, datos.suCarta) }),
    kyb: {
      bankAccounts: [
        {
          isPrimary: true,
          iban: datos.cuenta.iban.replace(/\s+/g, '').toUpperCase(),
          beneficiaryName: datos.cuenta.titular,
          bic: datos.cuenta.bic.replace(/ /g, '').toUpperCase(),
          bankName: datos.cuenta.banco,
          currencyId: EURO,
          bankCountryId: ESPANA,
        },
      ],
      individual: autonomo && titular !== undefined ? persona(titular) : null,
      company: autonomo ? null : { people: datos.personas.map(persona) },
    },
  };
}

// ── El puerto: lo que Estook le pide a Tapaya ────────────────────────────────

/** El procesador de los cobros en tienda («`5` is for terminals»). */
const PROCESADOR_EN_TIENDA = 5;

/** Diez segundos: lo que espera una pantalla antes de decir que no contesta. */
const ESPERA_MAXIMA_MS = 10_000;

/** El alta crea el comercio y lo manda a revisar en una llamada: se le da más aire. */
const ESPERA_DEL_ALTA_MS = 25_000;

/** El nombre al pagar va detrás de otra cosa: si tarda, se deja para otro día. */
const ESPERA_DEL_NOMBRE_MS = 4_000;
const ESTOOK = 'https://estook.com';

/** Un campo que Tapaya no acepta, tal como lo dice su 422 («field-level errors»). */
export interface LoQueNoAcepta {
  readonly paso: string | null;
  readonly campo: string | null;
  readonly mensaje: string;
  readonly codigo: string | null;
}

/** Tapaya no ha contestado, o ha contestado algo que no es un sí ni un 422. */
export class TapayaNoContesta extends Error {
  // Sin propiedades en el constructor: la API de pruebas corre con Node quitando tipos.
  readonly estado: number | null;
  readonly detalle: string;

  constructor(estado: number | null, detalle = '') {
    super(
      `Tapaya ha contestado ${estado === null ? 'nada' : String(estado)}${detalle === '' ? '' : ` · ${detalle}`}`,
    );
    this.name = 'TapayaNoContesta';
    this.estado = estado;
    this.detalle = detalle;
  }
}

/**
 * **Lo que falla es de nuestro lado, no de los datos del dueño** (3-dic: el primer alta de IKATZ
 * contestó 400 «Set a default commission profile…», sin campos). Una clave que no vale (401,
 * 403), un 400 sin campos, un 404 o un 409 del alta sin comercio, o campos que pone Estook (el
 * MCC, el nombre en el banco, lo de hostelería). El dueño no puede arreglarlo: se apunta el
 * fallo, con lo que dice Tapaya, y la pantalla lo dice así.
 */
export class TapayaSinPreparar extends Error {
  readonly estado: number;
  readonly codigo: string | null;
  readonly detalle: string;

  constructor(estado: number, codigo: string | null, detalle: string) {
    super(
      `Tapaya no acepta lo nuestro · ${String(estado)}${codigo === null ? '' : ` ${codigo}`}${detalle === '' ? '' : ` · ${detalle}`}`,
    );
    this.name = 'TapayaSinPreparar';
    this.estado = estado;
    this.codigo = codigo;
    this.detalle = detalle;
  }
}

/**
 * Si un campo que no acepta es un dato del dueño (lo que escribe en el formulario) o lo pone
 * Estook. Por su paso (`step`, en el 422) o por cómo empieza el campo (`identity.legalName`).
 * Lo que no se reconoce cuenta como del dueño: así se le enseña, en vez de esconderlo.
 */
export function esDatoDelDueno(paso: string | null, campo: string | null): boolean {
  const ruta = `${paso ?? ''}.${campo ?? ''}`.toLowerCase();
  if (/productdescription|commission/.test(ruta)) return false;
  // La última parte, sin el número de la lista: `kyb.bankAccounts[0].currencyId` → `currencyid`.
  const ultimo =
    (campo ?? '')
      .toLowerCase()
      .replace(/\[\d+\]/g, '')
      .split('.')
      .pop() ?? '';
  // `name` a secas es el nombre del local; `countryId` siempre es España (la nacionalidad de una
  // persona es `nationalityCountryId`, que sí es suya).
  return !LO_QUE_PONE_ESTOOK.has(ultimo);
}

const LO_QUE_PONE_ESTOOK = new Set([
  'name',
  'mcc',
  'statementdescriptor',
  'capability',
  'merchanttoken',
  'useremail',
  'currencyid',
  'bankcountryid',
  'businesstypeid',
  'countryid',
]);

/**
 * El NIF ya lo tiene otro comercio de Estook en Tapaya, que no deja repetirlo («already onboarded under this
 * integrator»). Puede ser **este mismo local**, si el alta se hizo y se perdió la respuesta.
 */
export const EL_NIF_YA_ESTA = 'DUPLICATE_REGISTRATION_NUMBER';

/** El alta no vale (422): **no se ha creado nada** en Tapaya, y se dice qué campo falla. */
export class TapayaNoLoAcepta extends Error {
  readonly errores: readonly LoQueNoAcepta[];

  constructor(errores: readonly LoQueNoAcepta[]) {
    super(`Tapaya no acepta el alta · ${errores.map((e) => e.campo ?? e.paso ?? '?').join(', ')}`);
    this.name = 'TapayaNoLoAcepta';
    this.errores = errores;
  }
}

// ── Los papeles ──────────────────────────────────────────────────────────────

/**
 * Los papeles que se suben, en el `DocumentTypeEnum` de Tapaya (su OpenAPI, leída el 3-dic):
 *
 *   identidad  2 · el DNI o el NIE, por las dos caras («Id»)
 *   pasaporte  6 · la hoja de la foto
 *   domicilio  3 · un justificante de domicilio de cada persona, de menos de seis meses
 *   cuenta     5 · que la cuenta es suya: un certificado del banco o un extracto («BankStatement»,
 *                  obligatorio para todos: «Upload proof of bank account for the merchant regardless»)
 *   negocio    8 · de un autónomo, que el negocio es suyo: una foto del local o una factura a su
 *                  nombre («ProofOfBusiness»; se queda en Tapaya, no va al banco)
 *   sociedad   4 · la escritura o el CIF de una sociedad (opcional)
 *   otro       1 · lo que pida Tapaya con sus palabras (solo para contestar su petición)
 */
export type PapelDelAlta =
  'identidad' | 'pasaporte' | 'domicilio' | 'cuenta' | 'negocio' | 'sociedad' | 'otro';

export const TIPO_DEL_PAPEL: Readonly<Record<PapelDelAlta, number>> = {
  identidad: 2,
  pasaporte: 6,
  domicilio: 3,
  cuenta: 5,
  negocio: 8,
  sociedad: 4,
  otro: 1,
};

/** El papel de un número de Tapaya, o nulo si no es de los que sube Estook. */
export function papelDelTipo(tipo: number): PapelDelAlta | null {
  const hallado = Object.entries(TIPO_DEL_PAPEL).find(([, n]) => n === tipo);
  return hallado === undefined ? null : (hallado[0] as PapelDelAlta);
}

/** Los de una persona, que Tapaya casa con ella por el número de su documento. */
export function esDeUnaPersona(papel: PapelDelAlta): boolean {
  return papel === 'identidad' || papel === 'pasaporte' || papel === 'domicilio';
}

/** Lo que acepta Tapaya: JPEG, PNG o PDF, de hasta 10 MB cada uno. */
export type FormatoDelPapel = 'image/jpeg' | 'image/png' | 'application/pdf';
export const TOPE_DEL_PAPEL = 10 * 1024 * 1024;

export interface FicheroDelPapel {
  readonly formato: FormatoDelPapel;
  readonly bytes: Uint8Array;
}

export interface PapelParaSubir {
  readonly papel: PapelDelAlta;
  readonly delantera: FicheroDelPapel;
  /** La otra cara del DNI o del NIE. */
  readonly trasera?: FicheroDelPapel;
  /** El número del documento de la persona (`relatedOfficialIdNumber`), en los suyos. */
  readonly documentoDeLaPersona?: string;
}

/** Cómo se contesta una petición de Tapaya: con un texto, o con un papel. */
export type RespuestaATapaya =
  | { readonly texto: string }
  | {
      readonly delantera: FicheroDelPapel;
      readonly trasera?: FicheroDelPapel;
      /** Si la petición admite varios tipos de papel, cuál es este. */
      readonly tipo?: number;
    };

// ── Lo que falta ─────────────────────────────────────────────────────────────

/**
 * Una cosa que falta, ya leída: o la pide Tapaya o el banco (`actionRequired.items`, «pedido»),
 * o el dueño aún no la ha dado (`missingItems`). Se enseña con palabras de Estook, en la app.
 */
export interface LoQueFaltaDelAlta {
  /** Su identificador en la petición de Tapaya (`itemId`), para contestarla. Nulo si no hay. */
  readonly item: string | null;
  /** Su código (`document`, `bankStatement`, `custom`…). Uno nuevo se enseña igual, sin romper. */
  readonly codigo: string;
  /** La persona a la que se refiere (`personId`), y su nombre si Tapaya lo sabe. */
  readonly persona: string | null;
  readonly nombre: string | null;
  /** Los tipos de papel que valen (`documentType` o `acceptedDocumentTypes`). */
  readonly papeles: readonly number[];
  /** Lo que pide con sus palabras (`description`): texto llano, nunca marcado. */
  readonly texto: string | null;
  /** Cómo se contesta (`answerType`): un texto, un papel, un correo, un teléfono, una persona. */
  readonly comoSeContesta: string | null;
  /** Si es una petición expresa de Tapaya o del banco, que se contesta y se manda. */
  readonly pedido: boolean;
  /**
   * Cuando lo que falta es **lo de una persona** (sus datos y sus papeles, que pone ella en la
   * página segura de Tapaya): en qué va, por qué la rechazaron y hasta cuándo vale su enlace.
   * Lo guardado antes del 3-dic no lo trae.
   */
  readonly deLaPersona?: {
    readonly enQueVa: EnQueVaLaPersona;
    readonly motivo: string | null;
    readonly caduca: string | null;
  } | null;
  /**
   * Cuando lo que falta es **firmar el contrato** (`CODIGO_DEL_CONTRATO`): en qué va. Su API
   * solo dice que se espera la firma; lo demás lo cuentan sus avisos `merchant.agreement.*`
   * (enviado, firmado, rechazado o caducado). Sin aviso todavía, `por_llegar`.
   */
  readonly contrato?: EnQueVaElContrato | null;
}

/**
 * **El contrato del procesador** (0161, revisión del 3-dic). En real, cuando Tapaya ha revisado
 * el alta, a quien firma por el negocio le llega el contrato por correo para firmarlo
 * («The agreement was sent and the signer was emailed»), y hasta que firma el alta no sigue.
 * Su API no tiene forma de reenviarlo: si se rechaza o caduca, Tapaya manda otro («A merchant
 * can get a new request after one was declined or canceled»), y eso se pide hablando.
 */
export const CODIGO_DEL_CONTRATO = 'firmarElContrato';

export type EnQueVaElContrato = 'por_llegar' | 'enviado' | 'firmado' | 'rechazado' | 'caducado';

/** Su aviso del contrato, en lo que se enseña. Uno que no conoce no dice nada. */
export function contratoDelAviso(tipo: string): EnQueVaElContrato | null {
  switch (tipo) {
    case 'merchant.agreement.sent':
      return 'enviado';
    case 'merchant.agreement.signed':
      return 'firmado';
    case 'merchant.agreement.declined':
      return 'rechazado';
    case 'merchant.agreement.canceled':
      return 'caducado';
    default:
      return null;
  }
}

/**
 * Si el alta espera la firma del contrato: su etapa (`waitingForSignature`, en la fina o en la
 * de siempre) o su primer paso sin hacer (`agreementSigned`).
 */
export function esperaLaFirma(pipeline: PipelineDeTapaya | null): boolean {
  if (pipeline === null) return false;
  return (
    pipeline.onboardingStage === 'waitingForSignature' ||
    pipeline.stage === 'waitingForSignature' ||
    pipeline.currentStep === 'agreementSigned'
  );
}

/**
 * La línea «Firma el contrato»: con quien firma (su correo, que es donde le llega; si no lo
 * hay, su nombre). Si Tapaya no dice quién firma, sin nadie: «a quien firma por el negocio».
 */
function laLineaDelContrato(personas: readonly PersonaEnTapaya[]): LoQueFaltaDelAlta {
  const firma = personas.find((p) => p.isAuthorizedSignatory === true);
  const nombre = [textoONulo(firma?.firstName), textoONulo(firma?.lastName)]
    .filter(Boolean)
    .join(' ');
  return {
    item: null,
    codigo: CODIGO_DEL_CONTRATO,
    persona: textoONulo(firma?.personId),
    nombre: textoONulo(firma?.email) ?? (nombre === '' ? null : nombre),
    papeles: [],
    texto: null,
    comoSeContesta: null,
    pedido: false,
    deLaPersona: null,
    contrato: 'por_llegar',
  };
}

/**
 * Los códigos que son **lo de una persona**, que no se contesta desde Estook sino en su enlace
 * («The person receives an email link to complete their details and upload their own
 * documents»): la invitación sin abrir (`stakeholderInvite`), sus datos sin acabar o rechazados
 * (`stakeholderKyb`) y los de su documento (`identityDetails`, `passportDetails`). Con su
 * `personId`. Para el dueño es lo mismo, y se enseña una sola vez por persona.
 */
export const CODIGOS_DE_LA_PERSONA: readonly string[] = [
  'stakeholderInvite',
  'stakeholderKyb',
  'identityDetails',
  'passportDetails',
];

/** Los papeles que vale cada código sin `documentType` (su `ActionRequiredItem`). */
const PAPELES_DEL_CODIGO: Readonly<Record<string, readonly number[]>> = {
  identityDocument: [2, 6],
  bankStatement: [5],
  proofOfBusiness: [8],
};

function numeros(valor: unknown): readonly number[] {
  if (typeof valor === 'number' && Number.isInteger(valor)) return [valor];
  if (!Array.isArray(valor)) return [];
  return valor.filter((n): n is number => typeof n === 'number' && Number.isInteger(n));
}

/** Lo que falta, con lo pedido primero y cada cosa una vez (Tapaya avisa que puede estar en los dos). */
export function loQueFaltaDe(
  pipeline: PipelineDeTapaya | null,
  personas: readonly PersonaEnTapaya[],
): readonly LoQueFaltaDelAlta[] {
  const nombres = new Map<string, string>();
  const enQueVan = new Map<string, NonNullable<LoQueFaltaDelAlta['deLaPersona']>>();
  for (const p of personas) {
    if (typeof p.personId !== 'string') continue;
    const nombre = [textoONulo(p.firstName), textoONulo(p.lastName)].filter(Boolean).join(' ');
    const correo = textoONulo(p.email);
    // Tapaya no devuelve el nombre hasta que la persona pone sus datos: mientras, su correo.
    if (nombre !== '' || correo !== null)
      nombres.set(p.personId, nombre !== '' ? nombre : (correo ?? ''));
    const estado = textoONulo(p.state);
    enQueVan.set(p.personId, {
      enQueVa: (estado === null ? undefined : EN_QUE_VA[estado]) ?? 'sin_empezar',
      motivo: textoONulo(p.rejectedMsg)?.slice(0, 500) ?? null,
      caduca: textoONulo(p.inviteExpiresAt),
    });
  }
  const leer = (bruto: unknown, pedido: boolean): LoQueFaltaDelAlta | null => {
    const uno = (bruto ?? {}) as Record<string, unknown>;
    const codigo = textoONulo(uno.code);
    if (codigo === null) return null;
    const persona = textoONulo(uno.personId);
    const deTapaya = [...numeros(uno.documentType), ...numeros(uno.acceptedDocumentTypes)];
    return {
      item: textoONulo(uno.itemId),
      codigo,
      persona,
      nombre: persona === null ? null : (nombres.get(persona) ?? null),
      papeles: deTapaya.length > 0 ? [...new Set(deTapaya)] : (PAPELES_DEL_CODIGO[codigo] ?? []),
      texto: textoONulo(uno.description)?.slice(0, 500) ?? null,
      comoSeContesta: textoONulo(uno.answerType),
      pedido,
      deLaPersona:
        persona !== null && CODIGOS_DE_LA_PERSONA.includes(codigo)
          ? (enQueVan.get(persona) ?? { enQueVa: 'sin_empezar', motivo: null, caduca: null })
          : null,
    };
  };
  const todos = [
    ...(pipeline?.actionRequired?.items ?? []).map((i) => leer(i, true)),
    ...(pipeline?.missingItems ?? []).map((i) => leer(i, false)),
  ].filter((i): i is LoQueFaltaDelAlta => i !== null);
  const vistos = new Set<string>();
  return todos.filter((i) => {
    // Lo de una persona sale una vez por persona, aunque Tapaya diga la invitación y los datos.
    const clave =
      i.deLaPersona !== null && i.deLaPersona !== undefined
        ? `persona|${i.persona ?? ''}`
        : `${i.codigo}|${i.persona ?? ''}|${i.papeles.join(',')}|${i.texto ?? ''}`;
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
}

/** En qué punto está el alta, según su API (que es la que manda, no el aviso). */
export interface ElAltaEnTapaya {
  readonly estado: Exclude<EstadoDelCobroConTarjeta, 'sin_empezar'>;
  /** Lo que dice Tapaya cuando falta algo o lo rechaza, tal cual. */
  readonly motivo: string | null;
  /**
   * Lo que pide o lo que aún no se ha dado, ya leído. Vacío si está rechazado, o activado del todo: activado
   * en el local y con internet en revisión, lo que falte para internet.
   */
  readonly loQueFalta: readonly LoQueFaltaDelAlta[];
  /** Si puede cobrar por internet (0267), que se aprueba aparte. */
  readonly internet?: EnQueVaInternet;
}

export type EnQueVaInternet = 'no_pedido' | 'revisando' | 'activado' | 'rechazado';

/** Su canal de internet. Uno que Tapaya añada mañana es «revisando»: nunca enciende nada. */
export function enQueVaInternet(pipeline: PipelineDeTapaya | null): EnQueVaInternet {
  switch (pipeline?.channels?.online ?? null) {
    case null:
    case 'notRequested':
      return 'no_pedido';
    case 'processing':
      return 'activado';
    case 'rejected':
      return 'rechazado';
    default:
      return 'revisando';
  }
}

// ── Pagar por internet (0267) ────────────────────────────────────────────────

/** Lo que se enseña en su página de pago. No cambia lo que se cobra: es para que el cliente lo reconozca. */
export interface LineaDelPago {
  readonly referencia: string;
  readonly nombre: string;
  readonly detalle: string;
  readonly cantidad: number;
  readonly precioCentimos: number;
}

export interface LoQueSePaga {
  /** El local (nuestro `merchantToken`): a él le va el dinero. */
  readonly localId: string;
  /** El del pedido. **Uno, un pago**: Tapaya no cobra dos veces el mismo. */
  readonly pedidoId: string;
  readonly importeCentimos: number;
  readonly lengua: string;
  readonly nombre: string;
  readonly telefono: string;
  readonly correo: string | null;
  readonly lineas: readonly LineaDelPago[];
  /** A dónde vuelve si paga, y si no. Siempre a `estook.com`. */
  readonly vuelve: string;
  readonly noPaga: string;
}

/** Un pago como lo tiene Tapaya, en lo que se usa. */
export interface PagoEnTapaya {
  readonly id: string;
  readonly pedidoId: string;
  /** `ready`, `pending`, `action_required`, `authorized`, `successful`, `declined` o `cancelled`. */
  readonly estado: string;
  readonly importe: number;
  readonly moneda: string;
  readonly cobrado: number;
  readonly venceEn: string | null;
}

export type EnQueVaLaDevolucion = 'pendiente' | 'hecha' | 'fallida';

/**
 * **Cobrar por internet**, con su página (0267): se retiene al pagar (`captureMethod: 'manual'`), y se cobra
 * o se suelta después. Todo a nombre del local: el dinero va de Tapaya a su cuenta y Estook no lo toca.
 *
 * Cada orden lleva su número (`Idempotency-Key`): repetirla, porque la respuesta se perdió, no la hace dos
 * veces. Y **lo que manda es lo que dice Tapaya del pago** (`elPago`), no lo que contestó a una orden.
 */
export interface PorInternet {
  /** Abre su página de pago. Media hora, y puede probar con otra tarjeta. */
  abrir(que: LoQueSePaga): Promise<{ readonly sesion: string; readonly enlace: string }>;
  /** Cierra la página, para que ya no se pueda pagar. Falso si hay un pago en marcha en ese momento. */
  cerrar(localId: string, sesion: string): Promise<boolean>;
  /** Cómo va el pago de un pedido. Nulo si nadie ha intentado pagarlo. */
  elPago(localId: string, pedidoId: string): Promise<PagoEnTapaya | null>;
  /** Cobra lo retenido. Hay que mirar después cómo quedó. */
  cobrar(localId: string, pago: string, importe: number, clave: string): Promise<void>;
  /** Suelta lo retenido: en su tarjeta, como si nada. */
  soltar(localId: string, pago: string, clave: string): Promise<void>;
  /** Devuelve a su tarjeta. Puede quedar pendiente unos momentos. */
  devolver(
    localId: string,
    pago: string,
    importe: number,
    clave: string,
  ): Promise<{ readonly id: string; readonly como: EnQueVaLaDevolucion }>;
  laDevolucion(localId: string, pago: string, id: string): Promise<EnQueVaLaDevolucion>;
}

function devolucionDe(estado: unknown): EnQueVaLaDevolucion {
  if (estado === 'succeeded') return 'hecha';
  return estado === 'failed' ? 'fallida' : 'pendiente';
}

/**
 * **Lo que Estook le pide a Tapaya**, y nada más (0161, 3.4: detrás de una sola pieza). Las
 * pantallas no saben de Tapaya: si mañana es otro proveedor, cambia esto.
 */
export interface Tapaya {
  readonly entorno: EntornoDeTapaya;
  /**
   * Con el Tapaya de pruebas, **las cuentas que pueden probarlo** (sus códigos, como `ikatz`):
   * el de pruebas no cobra de verdad, y no se le ofrece a ningún cliente (Richi, 3-dic: nadie
   * cobra con tarjeta hasta acabar Pay · 2 y el piloto). Con el real no se mira: manda el plan.
   */
  readonly pruebanEn: readonly string[];
  /** Cobrar por internet, en la tienda online (0267). */
  readonly porInternet: PorInternet;
  /**
   * Crea el comercio y manda el alta en una sola llamada. Con la IP del dueño, que es su
   * consentimiento («Record the merchant's consent with their IP address»).
   */
  darDeAlta(
    datos: DatosDelAlta,
    ipDelDueno: string | null,
  ): Promise<{
    readonly comercio: string;
    /**
     * Si Tapaya apuntó la IP del dueño (su consentimiento). `false` si la mandó y no la
     * aceptó: el alta sigue hecha, pero hay que saberlo (0161, 5). Sin IP, no se dice.
     */
    readonly ipApuntada?: boolean;
  }>;
  /**
   * En qué punto está (`GET /integrator/merchant/{id}/onboarding/status`). Con `esperaMs`, lo
   * que se le espera: dentro de un aviso hay que contestar a Tapaya en menos de 10 segundos.
   */
  elAlta(comercio: string, esperaMs?: number): Promise<ElAltaEnTapaya>;
  /**
   * Sube un papel (`POST …/document`, en `multipart/form-data`). Cuando estén todos, Tapaya lo
   * revisa y lo manda al banco solo («You do not need to mark the last upload»).
   */
  subirUnPapel(comercio: string, papel: PapelParaSubir): Promise<void>;
  /**
   * Contesta una cosa que pide Tapaya (con un texto o con un papel) y le dice que ya está para
   * revisar (`…/action-required/submit`). Lo que falta sin petición se sube con `subirUnPapel`.
   */
  contestar(comercio: string, item: string, respuesta: RespuestaATapaya): Promise<void>;
  /**
   * **El enlace donde una persona del alta pone sus datos y sus papeles**
   * (`POST …/stakeholder/{personId}/invite/resend`). Con `correo`, Tapaya se lo manda también
   * por correo (una vez cada 10 minutos); sin él, solo lo da, y no cuenta para esa espera. Si
   * el enlace sigue valiendo, es el mismo; si caducó, uno nuevo.
   */
  invitar(comercio: string, persona: string, correo: boolean): Promise<InvitacionDeTapaya>;
  /**
   * **El nombre del local en la página de pago** (`displayName`, 0282), y en Apple Pay y Google Pay. Sin él sale
   * el fiscal («Leave it blank to use the merchant's legal name»), que el cliente no conoce.
   */
  ponerElNombre(comercio: string, nombre: string): Promise<void>;
}

/**
 * Lo que contesta Tapaya al pedir el enlace de una persona: el enlace (y hasta cuándo vale),
 * que hay que esperar (el correo salió hace menos de 10 minutos, su 409 `API-0032`) o que ya
 * no le falta nada (su otro 409: datos aceptados y papeles subidos).
 */
export type InvitacionDeTapaya =
  | { readonly como: 'hecho'; readonly enlace: string; readonly caduca: string | null }
  | { readonly como: 'espera' }
  | { readonly como: 'ya_esta' };

/**
 * El enlace solo se da si es una página segura de Tapaya: es un botón que abre el dueño, y no
 * se le abre nada que no sea de ellos.
 */
export function esEnlaceDeTapaya(enlace: string): boolean {
  try {
    const url = new URL(enlace);
    return (
      url.protocol === 'https:' &&
      (url.hostname === 'tapaya.com' || url.hostname.endsWith('.tapaya.com'))
    );
  } catch {
    return false;
  }
}

function textoONulo(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() !== '' ? valor : null;
}

/** Su 422, en lo que se enseña: cada campo con su mensaje. */
export function loQueNoAceptaDe(cuerpo: unknown): readonly LoQueNoAcepta[] {
  const errores = (cuerpo as { errors?: unknown } | null)?.errors;
  if (!Array.isArray(errores)) return [];
  return errores.map((e: unknown) => {
    const uno = (e ?? {}) as Record<string, unknown>;
    return {
      paso: textoONulo(uno.step),
      campo: textoONulo(uno.field),
      mensaje: textoONulo(uno.message) ?? 'Hay un dato que no vale.',
      codigo: textoONulo(uno.code),
    };
  });
}

/** Su estado del alta, en lo que guarda Estook. */
export function elAltaDe(cuerpo: unknown): ElAltaEnTapaya {
  const leidoEntero = (cuerpo ?? {}) as {
    pipeline?: PipelineDeTapaya | null;
    stakeholders?: unknown;
  };
  const pipeline = leidoEntero.pipeline ?? null;
  // Si contesta, el alta existe: sin `pipeline` está «revisando», nunca «sin empezar».
  const leido = estadoDelAlta(pipeline ?? {});
  const terminado = leido === 'activado' || leido === 'rechazado';
  // Esperando la firma le toca al dueño (o a quien firma por el negocio): «falta algo», aunque
  // su tono diga otra cosa, con la línea del contrato delante. Sin esto salía «Necesitamos una
  // cosa más» con la lista vacía, o «revisando» sin decir nada del contrato.
  const firmar = !terminado && esperaLaFirma(pipeline);
  const estado = firmar ? 'falta_algo' : leido === 'sin_empezar' ? 'revisando' : leido;
  const pide = pipeline?.actionRequired ?? null;
  const motivo = textoONulo(pide?.reason) ?? textoONulo(pide?.requiredAction);
  const personas = Array.isArray(leidoEntero.stakeholders)
    ? (leidoEntero.stakeholders as readonly PersonaEnTapaya[])
    : [];
  const internet = enQueVaInternet(pipeline);
  // Cobrando ya en el local, internet se aprueba aparte (0267) y puede pedir algo solo para eso.
  const sigueInternet = leido === 'activado' && (pide !== null || internet === 'revisando');
  const resto = terminado && !sigueInternet ? [] : loQueFaltaDe(pipeline, personas);
  return {
    estado,
    internet,
    motivo:
      estado === 'falta_algo' || estado === 'rechazado' || (sigueInternet && resto.length > 0)
        ? motivo
        : null,
    // Activado del todo, o rechazado, ya no falta nada; revisando puede faltar un papel sin subir.
    loQueFalta: firmar ? [laLineaDelContrato(personas), ...resto] : resto,
  };
}

/**
 * **La oferta de precio con la que se da de alta un bar** (3-dic). Tapaya pide una por defecto,
 * pero su panel no deja marcarla («Pricing offers» solo tiene «Create new version» y «Retire»).
 * De sus ofertas activas, las de tienda o las de internet: la marcada por defecto; si no hay, la única que haya. Con
 * varias y ninguna por defecto no se elige por Richi (es su precio): nula, y decide Tapaya.
 */
export function laOfertaDe(ofertas: unknown): string | null {
  if (!Array.isArray(ofertas)) return null;
  const activas = (ofertas as readonly Record<string, unknown>[]).filter(
    (o) => o.isEnable === true && typeof o.id === 'string',
  );
  const porDefecto = activas.find((o) => o.isDefault === true);
  if (porDefecto !== undefined) return porDefecto.id as string;
  return activas.length === 1 ? (activas[0]?.id as string) : null;
}

/** Las cuentas que prueban el cobro con tarjeta con el Tapaya de pruebas: «ikatz, otra». */
export function cuentasQuePrueban(valor: string | undefined): readonly string[] {
  return (valor ?? '')
    .split(',')
    .map((c) => c.trim().toLowerCase())
    .filter((c) => /^[a-z0-9-]{2,48}$/.test(c));
}

/** Un fichero, para el `FormData` de Tapaya: con su nombre y su tipo, que es lo que mira. */
function comoFichero(fichero: FicheroDelPapel, nombre: string): Blob {
  const extension = fichero.formato === 'application/pdf' ? 'pdf' : fichero.formato.slice(6);
  return new File([fichero.bytes.slice()], `${nombre}.${extension}`, { type: fichero.formato });
}

/**
 * El de verdad. **Nulo sin `TAPAYA_CLAVE_SECRETA`**, y entonces activar el cobro con tarjeta
 * dice que todavía no está abierto, en vez de romperse (como Stripe y Verifacti).
 */
export function tapayaDeVerdad(
  clave: string | undefined = variable('TAPAYA_CLAVE_SECRETA'),
  entornoPuesto: string | undefined = variable('TAPAYA_ENTORNO'),
  pruebanEnPuesto: string | undefined = variable('TAPAYA_PRUEBAN_EN'),
): Tapaya | null {
  const secreta = (clave ?? '').trim();
  if (secreta === '') return null;
  const entorno = entornoDeTapaya(entornoPuesto?.trim());
  const raiz = RAIZ_DE_TAPAYA[entorno];

  async function pedir(
    metodo: 'GET' | 'POST' | 'PUT',
    camino: string,
    cuerpo?: unknown,
    espera = ESPERA_MAXIMA_MS,
  ) {
    let respuesta: Response;
    // Un papel va en `multipart/form-data`, y el navegador de `fetch` pone su cabecera (con el
    // separador); lo demás, en JSON.
    const formulario = cuerpo instanceof FormData;
    try {
      respuesta = await fetch(`${raiz}${camino}`, {
        method: metodo,
        // «Pass it as-is in the `Authorization` header»: sin «Bearer».
        headers: {
          Authorization: secreta,
          ...(cuerpo === undefined || formulario ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(cuerpo === undefined ? {} : { body: formulario ? cuerpo : JSON.stringify(cuerpo) }),
        signal: AbortSignal.timeout(espera),
      });
    } catch (fallo) {
      throw new TapayaNoContesta(null, fallo instanceof Error ? fallo.name : 'sin respuesta');
    }
    const leido: unknown = await respuesta.json().catch(() => null);
    return { estado: respuesta.status, ok: respuesta.ok, cuerpo: leido };
  }

  function mensajeDe(cuerpo: unknown): string {
    const c = (cuerpo ?? {}) as { message?: unknown; title?: unknown };
    return (textoONulo(c.message) ?? textoONulo(c.title) ?? '').slice(0, 400);
  }

  /** Un papel de 10 MB tarda en subir: medio minuto antes de decir que no contesta. */
  const ESPERA_DE_UN_PAPEL_MS = 30_000;

  /** Su código de error (`errorCode`, «API-0001»), si lo da. */
  function codigoDe(cuerpo: unknown): string | null {
    return textoONulo((cuerpo as { errorCode?: unknown } | null)?.errorCode)?.slice(0, 40) ?? null;
  }

  /** Nuestra clave, que no vale o no deja: no es cosa del dueño. */
  function esNuestraClave(estado: number): boolean {
    return estado === 401 || estado === 403;
  }

  /**
   * Por qué no vale un alta. Con campos del dueño, se le marcan (`TapayaNoLoAcepta`); sin campos,
   * o con campos que pone Estook, es de nuestro lado (`TapayaSinPreparar`); un 5xx, que no
   * contesta. Un 400 trae `errors` con `field` («PublicExceptionPayload»); un 422, con `step`.
   */
  function falloDelAlta(respuesta: { estado: number; cuerpo: unknown }): never {
    const { estado, cuerpo } = respuesta;
    if (estado === 400 || estado === 422) {
      const errores = loQueNoAceptaDe(cuerpo);
      if (errores.length > 0 && errores.every((e) => esDatoDelDueno(e.paso, e.campo))) {
        throw new TapayaNoLoAcepta(errores);
      }
      // Cada campo con lo que dice Tapaya de él: sin su mensaje, solo se sabe qué falla, no por qué.
      const campos = errores
        .map((e) => `${e.campo ?? e.paso ?? '?'} (${e.mensaje.slice(0, 90)})`)
        .join(', ');
      throw new TapayaSinPreparar(
        estado,
        codigoDe(cuerpo),
        [mensajeDe(cuerpo), campos].filter((t) => t !== '').join(' · '),
      );
    }
    if (estado < 500 && estado !== DEMASIADAS_PETICIONES) {
      throw new TapayaSinPreparar(estado, codigoDe(cuerpo), mensajeDe(cuerpo));
    }
    throw new TapayaNoContesta(estado, mensajeDe(cuerpo));
  }

  /**
   * El comercio de este local, si Tapaya ya lo tiene (`GET /integrator/merchant`, por nuestro
   * `merchantToken`). Por si el alta se hizo y no llegó la respuesta: un tiempo agotado, un 5xx,
   * o el 409 de volver a darle. Si no se puede mirar, nulo, y sigue el fallo de antes.
   */
  async function elComercioDe(localId: string): Promise<string | null> {
    try {
      const lista = await pedir('GET', '/integrator/merchant?includeInactive=true');
      if (!lista.ok || !Array.isArray(lista.cuerpo)) return null;
      const suyo = (lista.cuerpo as readonly Record<string, unknown>[]).find(
        (m) => m.merchantToken === localId,
      );
      return textoONulo(suyo?.merchantId);
    } catch {
      return null;
    }
  }

  function falloDe(respuesta: { estado: number; ok: boolean; cuerpo: unknown }): never {
    if (esNuestraClave(respuesta.estado)) {
      throw new TapayaSinPreparar(
        respuesta.estado,
        codigoDe(respuesta.cuerpo),
        mensajeDe(respuesta.cuerpo),
      );
    }
    if (respuesta.estado === 422 || respuesta.estado === 400) {
      const errores = loQueNoAceptaDe(respuesta.cuerpo);
      throw new TapayaNoLoAcepta(
        errores.length > 0
          ? errores
          : [{ paso: null, campo: null, mensaje: mensajeDe(respuesta.cuerpo), codigo: null }],
      );
    }
    throw new TapayaNoContesta(respuesta.estado, mensajeDe(respuesta.cuerpo));
  }

  return {
    entorno,
    pruebanEn: cuentasQuePrueban(pruebanEnPuesto),
    porInternet: porInternet(raiz, secreta),

    async subirUnPapel(comercio, papel) {
      const formulario = new FormData();
      formulario.append('paymentProcessorId', String(PROCESADOR_EN_TIENDA));
      formulario.append('documentType', String(TIPO_DEL_PAPEL[papel.papel]));
      formulario.append('frontFile', comoFichero(papel.delantera, `${papel.papel}-delante`));
      if (papel.trasera !== undefined) {
        formulario.append('backFile', comoFichero(papel.trasera, `${papel.papel}-detras`));
      }
      if (papel.documentoDeLaPersona !== undefined) {
        formulario.append('relatedOfficialIdNumber', papel.documentoDeLaPersona);
      }
      const subido = await pedir(
        'POST',
        `/integrator/merchant/${encodeURIComponent(comercio)}/document`,
        formulario,
        ESPERA_DE_UN_PAPEL_MS,
      );
      if (!subido.ok) falloDe(subido);
    },

    async contestar(comercio, item, respuesta) {
      const camino = `/integrator/merchant/${encodeURIComponent(comercio)}/onboarding/action-required`;
      const contestado =
        'texto' in respuesta
          ? await pedir('PUT', `${camino}/items/${encodeURIComponent(item)}/text`, {
              text: respuesta.texto,
            })
          : await (() => {
              const formulario = new FormData();
              formulario.append('frontFile', comoFichero(respuesta.delantera, 'papel-delante'));
              if (respuesta.trasera !== undefined) {
                formulario.append('backFile', comoFichero(respuesta.trasera, 'papel-detras'));
              }
              if (respuesta.tipo !== undefined) {
                formulario.append('documentType', String(respuesta.tipo));
              }
              return pedir(
                'POST',
                `${camino}/items/${encodeURIComponent(item)}/files`,
                formulario,
                ESPERA_DE_UN_PAPEL_MS,
              );
            })();
      if (!contestado.ok) falloDe(contestado);
      // «Tell Tapaya the answers … are ready for review»: sin esto, Tapaya no se entera.
      const mandado = await pedir('POST', `${camino}/submit`);
      if (!mandado.ok) falloDe(mandado);
    },

    async invitar(comercio, persona, correo) {
      const respuesta = await pedir(
        'POST',
        `/integrator/merchant/${encodeURIComponent(comercio)}/stakeholder/${encodeURIComponent(persona)}/invite/resend${correo ? '' : '?sendEmail=false'}`,
      );
      if (respuesta.estado === 409) {
        return codigoDe(respuesta.cuerpo) === 'API-0032' ? { como: 'espera' } : { como: 'ya_esta' };
      }
      // Ese comercio o esa persona no los tiene: es de nuestro lado, no del dueño.
      if (respuesta.estado === 404) {
        throw new TapayaSinPreparar(404, codigoDe(respuesta.cuerpo), mensajeDe(respuesta.cuerpo));
      }
      if (!respuesta.ok) falloDe(respuesta);
      const leido = (respuesta.cuerpo ?? {}) as { inviteUrl?: unknown; expiresAt?: unknown };
      const enlace = textoONulo(leido.inviteUrl);
      if (enlace === null || !esEnlaceDeTapaya(enlace)) {
        throw new TapayaSinPreparar(
          respuesta.estado,
          null,
          'el enlace de la persona no es de Tapaya',
        );
      }
      return { como: 'hecho', enlace, caduca: textoONulo(leido.expiresAt) };
    },

    async ponerElNombre(comercio, nombre) {
      const camino = `/integrator/merchant/${encodeURIComponent(comercio)}/checkout-settings`;
      const suyo = nombre.trim().slice(0, 100);
      // «To change one field, GET the settings, edit them and PUT them back.»
      const hay = await pedir('GET', camino, undefined, ESPERA_DEL_NOMBRE_MS);
      if (!hay.ok) throw new TapayaNoContesta(hay.estado, mensajeDe(hay.cuerpo));
      const a = (hay.cuerpo ?? {}) as Record<string, unknown>;
      if (a.displayName === suyo) return;
      const puestos = Array.isArray(a.allowedRedirectOrigins) ? a.allowedRedirectOrigins : [];
      const puesto = await pedir(
        'PUT',
        camino,
        {
          displayName: suyo,
          useOrganizationDefaults: a.useOrganizationDefaults !== false,
          applePayEnabled: a.applePayEnabled !== false,
          googlePayEnabled: a.googlePayEnabled !== false,
          primaryColor: textoONulo(a.primaryColor),
          // Solo valen para quien cobra con una clave del local, que no es el caso: se dejan como estén.
          defaultSuccessUrl: textoONulo(a.defaultSuccessUrl) ?? ESTOOK,
          defaultCancelUrl: textoONulo(a.defaultCancelUrl) ?? ESTOOK,
          allowedRedirectOrigins: puestos.length > 0 ? puestos : [ESTOOK],
        },
        ESPERA_DEL_NOMBRE_MS,
      );
      if (!puesto.ok) throw new TapayaNoContesta(puesto.estado, mensajeDe(puesto.cuerpo));
    },

    async darDeAlta(datos, ipDelDueno) {
      // Sus ofertas: si no se pueden leer, sin oferta, y Tapaya usa la de por defecto.
      const ofertaDe = async (tipo: 'instore' | 'online') => {
        const ofertas = await pedir(
          'GET',
          `/integrator/organization/commission-profiles?pricingType=${tipo}`,
        ).catch(() => null);
        return ofertas?.ok === true ? laOfertaDe(ofertas.cuerpo) : null;
      };
      const ofertas = await Promise.all([
        ofertaDe('instore'),
        datos.suCarta === null ? null : ofertaDe('online'),
      ]);
      const cuerpo = cuerpoDelAlta(
        datos,
        ofertas.filter((o) => o !== null),
      );
      let alta: Awaited<ReturnType<typeof pedir>>;
      try {
        alta = await pedir('POST', '/integrator/merchant/onboarding', cuerpo, ESPERA_DEL_ALTA_MS);
      } catch (fallo) {
        // Sin respuesta no se sabe si lo creó: si está, el alta está hecha.
        const yaEsta = await elComercioDe(datos.localId);
        if (yaEsta !== null) return { comercio: yaEsta };
        throw fallo;
      }
      if (!alta.ok) {
        // El NIF repetido es de un 422, pero no es un dato mal escrito: puede ser el alta de este mismo
        // local, hecha antes y con la respuesta perdida. Sin mirarlo, el dueño no podía seguir.
        const repetido = loQueNoAceptaDe(alta.cuerpo).some((e) => e.codigo === EL_NIF_YA_ESTA);
        if (alta.estado === 409 || alta.estado >= 500 || repetido) {
          const yaEsta = await elComercioDe(datos.localId);
          if (yaEsta !== null) return { comercio: yaEsta };
        }
        falloDelAlta(alta);
      }
      const comercio = textoONulo((alta.cuerpo as { merchantId?: unknown } | null)?.merchantId);
      if (comercio === null) {
        const yaEsta = await elComercioDe(datos.localId);
        if (yaEsta !== null) return { comercio: yaEsta };
        throw new TapayaNoContesta(alta.estado, 'sin merchantId');
      }
      // La IP del dueño, que es su consentimiento, va en la cuenta del procesador. Sin
      // `final`, para que no salga ningún correo de más. Si falla, el alta ya está hecha y
      // Tapaya se queda con la IP de nuestro servidor: no se para (se mira en pruebas).
      if (ipDelDueno !== null) {
        const apuntada = await pedir(
          'PUT',
          `/integrator/merchant/${encodeURIComponent(comercio)}/processor`,
          {
            paymentProcessorId: PROCESADOR_EN_TIENDA,
            capability: cuerpo.capability,
            supportPhone: cuerpo.business.supportPhone,
            // Cada canal que se pide, con lo suyo y con lo que vende: sin eso contesta 400.
            terminal: {
              ...cuerpo.terminal,
              productDescriptionAnswers: cuerpo.productDescriptionAnswers,
            },
            ...(cuerpo.online === undefined ? {} : { online: cuerpo.online }),
            signerIp: ipDelDueno,
          },
        ).catch(() => null);
        return { comercio, ipApuntada: apuntada?.ok === true };
      }
      return { comercio };
    },

    async elAlta(comercio, esperaMs = ESPERA_MAXIMA_MS) {
      const estado = await pedir(
        'GET',
        `/integrator/merchant/${encodeURIComponent(comercio)}/onboarding/status`,
        undefined,
        esperaMs,
      );
      if (!estado.ok) {
        if (esNuestraClave(estado.estado)) falloDe(estado);
        throw new TapayaNoContesta(estado.estado, mensajeDe(estado.cuerpo));
      }
      return elAltaDe(estado.cuerpo);
    },
  };
}

/** Lo que se espera al abrir la página de pago: hay un cliente delante. */
const ESPERA_DEL_CLIENTE_MS = 8_000;

/** «100 requests per minute per IP address»: pasado de ahí contesta esto, y vale al volver a pedirlo. */
const DEMASIADAS_PETICIONES = 429;
/** Con estas se vuelve a pedir, como hace su propio programa: la misma orden, con su mismo número. */
const SE_REPITE = new Set([DEMASIADAS_PETICIONES, 502, 503, 504]);
/** El cliente no espera más que esto a un segundo intento. */
const ANTES_DE_REPETIR_MS = 700;

/**
 * Las órdenes de cobrar por internet, contra su API. Van a nombre de un local (`X-Tapaya-Merchant-Token`) y
 * con la clave de Estook: ni el local ni el cliente ven ninguna.
 */
export function porInternet(raiz: string, clave: string): PorInternet {
  async function pedir(
    metodo: 'GET' | 'POST',
    camino: string,
    localId: string,
    cuerpo?: unknown,
    idempotencia?: string,
  ) {
    let respuesta: Response;
    try {
      respuesta = await fetch(`${raiz}${camino}`, {
        method: metodo,
        headers: {
          Authorization: `Bearer ${clave}`,
          'X-Tapaya-Merchant-Token': localId,
          ...(idempotencia === undefined ? {} : { 'Idempotency-Key': idempotencia }),
          ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
        signal: AbortSignal.timeout(ESPERA_DEL_CLIENTE_MS),
      });
    } catch (fallo) {
      throw new TapayaNoContesta(null, fallo instanceof Error ? fallo.name : 'sin respuesta');
    }
    const leido = (await respuesta.json().catch(() => null)) as Record<string, unknown> | null;
    return { estado: respuesta.status, ok: respuesta.ok, cuerpo: leido ?? {} };
  }

  /** Lo que no sale bien: con un 4xx es algo nuestro o de su alta; lo demás, que no contesta. */
  function noHaSalido(r: { estado: number; cuerpo: Record<string, unknown> }): never {
    const dice = [textoONulo(r.cuerpo.errorCode), textoONulo(r.cuerpo.message)]
      .filter((x) => x !== null)
      .join(' · ')
      .slice(0, 400);
    if (r.estado >= 400 && r.estado < 500 && r.estado !== DEMASIADAS_PETICIONES) {
      throw new TapayaSinPreparar(r.estado, null, dice);
    }
    throw new TapayaNoContesta(r.estado, dice);
  }

  const pagos = (pago: string) => `/merchant/payments/${encodeURIComponent(pago)}`;

  return {
    async abrir(que) {
      const abre = () =>
        pedir('POST', '/merchant/checkout-sessions', que.localId, cuerpo, `pedido-${que.pedidoId}`);
      const cuerpo = {
        merchantOrderId: que.pedidoId,
        amount: que.importeCentimos,
        currency: 'EUR',
        locale: que.lengua,
        captureMethod: 'manual',
        successUrl: que.vuelve,
        cancelUrl: que.noPaga,
        customer: {
          name: que.nombre,
          phone: que.telefono,
          ...(que.correo === null ? {} : { email: que.correo }),
        },
        // Ya se le ha pedido lo que hace falta: que no vuelva a escribir nada.
        customerCollection: {},
        items: que.lineas.map((l) => ({
          reference: l.referencia,
          name: l.nombre,
          description: l.detalle,
          quantity: l.cantidad,
          unitAmount: l.precioCentimos,
        })),
      };
      let r = await abre();
      if (SE_REPITE.has(r.estado)) {
        await new Promise((ya) => setTimeout(ya, ANTES_DE_REPETIR_MS));
        r = await abre();
      }
      if (!r.ok) noHaSalido(r);
      const sesion = textoONulo(r.cuerpo.id);
      const enlace = textoONulo(r.cuerpo.url);
      // Al cliente solo se le manda a una página de Tapaya.
      if (sesion === null || enlace === null || !esEnlaceDeTapaya(enlace)) {
        throw new TapayaSinPreparar(r.estado, null, 'la página de pago no es de Tapaya');
      }
      return { sesion, enlace };
    },

    async cerrar(localId, sesion) {
      const r = await pedir(
        'POST',
        `/merchant/checkout-sessions/${encodeURIComponent(sesion)}/expire`,
        localId,
      );
      if (r.estado === 409) return false;
      if (!r.ok) noHaSalido(r);
      return true;
    },

    async elPago(localId, pedidoId) {
      const r = await pedir(
        'GET',
        `/merchant/payments?merchantOrderId=${encodeURIComponent(pedidoId)}`,
        localId,
      );
      if (r.estado === 404) return null;
      if (!r.ok) noHaSalido(r);
      const id = textoONulo(r.cuerpo.id);
      if (id === null) throw new TapayaNoContesta(r.estado, 'un pago sin id');
      return {
        id,
        pedidoId: textoONulo(r.cuerpo.merchantOrderId) ?? '',
        estado: textoONulo(r.cuerpo.status) ?? '',
        importe: Number(r.cuerpo.amount ?? 0),
        moneda: textoONulo(r.cuerpo.currency) ?? '',
        cobrado: Number(r.cuerpo.amountCaptured ?? 0),
        venceEn: textoONulo(r.cuerpo.authorizationExpiresAt),
      };
    },

    async cobrar(localId, pago, importe, numero) {
      const r = await pedir('POST', `${pagos(pago)}/capture`, localId, { amount: importe }, numero);
      // Un 409 es que ya está cobrado, ha vencido o hay otra en marcha: lo dice `elPago`.
      if (!r.ok && r.estado !== 409) noHaSalido(r);
    },

    async soltar(localId, pago, numero) {
      const r = await pedir('POST', `${pagos(pago)}/cancel`, localId, undefined, numero);
      if (!r.ok && r.estado !== 409) noHaSalido(r);
    },

    async devolver(localId, pago, importe, numero) {
      const r = await pedir(
        'POST',
        `${pagos(pago)}/refunds`,
        localId,
        { amount: importe, reason: 'requested_by_customer' },
        numero,
      );
      if (!r.ok) noHaSalido(r);
      const id = textoONulo(r.cuerpo.id);
      if (id === null) throw new TapayaNoContesta(r.estado, 'una devolución sin id');
      return { id, como: devolucionDe(r.cuerpo.status) };
    },

    async laDevolucion(localId, pago, id) {
      const r = await pedir('GET', `${pagos(pago)}/refunds/${encodeURIComponent(id)}`, localId);
      if (!r.ok) noHaSalido(r);
      return devolucionDe(r.cuerpo.status);
    },
  };
}
