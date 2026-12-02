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
  readonly actionRequired?: {
    readonly reason?: string | null;
    readonly requiredAction?: string | null;
  } | null;
  readonly channels?: { readonly inStore?: string | null } | null;
}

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
  readonly cuenta: { readonly iban: string; readonly titular: string };
  /** Lo que se cobra de media y al mes, en céntimos (de sus ventas en Estook, o estimado). */
  readonly ticketMedio: number;
  readonly alMes: number;
  /** Los teléfonos o TPV Android con los que cobrará. */
  readonly aparatos: number;
}

/** El número de España en su lista de países (`CountryEnum`, ISO 3166 numérico). */
export const ESPANA = 724;
/** El euro en su lista de monedas (`CurrencyEnum`, ISO 4217 numérico). */
export const EURO = 978;
/** «2 = Terminals»: solo el cobro en tienda; Estook no cobra en internet con Tapaya. */
const SOLO_EN_TIENDA = 2;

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
} as const;

/**
 * El cuerpo de `POST /integrator/merchant/onboarding` («Submit Onboarding through the
 * API»), que crea el comercio y manda el alta en una llamada. Si algo no vale, Tapaya
 * contesta 422 con el campo y **no crea nada**: no queda un alta a medias que limpiar.
 */
export function cuerpoDelAlta(datos: DatosDelAlta) {
  const autonomo = datos.forma === 'autonomo';
  const titular = datos.personas[0];
  return {
    name: datos.nombreDelLocal,
    capability: SOLO_EN_TIENDA,
    merchantToken: datos.localId,
    identity: {
      legalName: datos.nombreFiscal,
      businessTypeId: autonomo ? 1 : 2,
      email: datos.correo,
      registrationNumber: nifLimpio(datos.nif),
      // El NIF de España, sin el «ES» de delante: Tapaya lo exige a los de España (`taxId`).
      // El número de IVA europeo no se manda: no todo autónomo está dado de alta en él.
      taxId: nifLimpio(datos.nif),
    },
    address: direccion(datos.direccion),
    business: { supportPhone: datos.telefono },
    productDescriptionAnswers: LO_DE_HOSTELERIA,
    terminal: {
      mcc: codigoDeActividad(datos.tipoDeLocal),
      statementDescriptor: nombreEnElBanco(datos.nombreDelLocal),
      averageItemValue: Math.max(1, datos.ticketMedio),
      expectedMonthlyTurnover: Math.max(1, datos.alMes),
      softposDevices: Math.max(1, datos.aparatos),
    },
    kyb: {
      bankAccounts: [
        {
          isPrimary: true,
          iban: datos.cuenta.iban.replace(/\s+/g, '').toUpperCase(),
          beneficiaryName: datos.cuenta.titular,
          currencyId: EURO,
          bankCountryId: ESPANA,
        },
      ],
      individual: autonomo && titular !== undefined ? persona(titular) : null,
      company: autonomo ? null : { people: datos.personas.map(persona) },
    },
  };
}
