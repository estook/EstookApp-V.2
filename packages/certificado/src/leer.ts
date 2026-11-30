/**
 * **Leer el certificado del restaurante** en la caja que firma (T6 · 3, decisión 0158).
 *
 * Quien lleva la facturación elige el fichero de su certificado (`.p12` o `.pfx`, el que da la FNMT
 * al descargarlo) y escribe su contraseña **una sola vez**. Aquí se abre, se saca la clave para
 * firmar y se mira lo que dice la especificación de firma de la AEAT (v0.1.5, apartado 3): que sea
 * **cualificado**, que esté **en vigor** y que su titular sea **la empresa que factura** (o quien la
 * representa con un certificado de representante, que lleva el NIF de la empresa dentro).
 *
 * Usa `node-forge`, que es JavaScript puro: abre los ficheros con el cifrado de siempre (3DES,
 * RC2) y con el moderno (AES), y funciona igual en la caja para Windows y en Android. La contraseña
 * no se guarda en ningún sitio: solo sirve para abrir el fichero.
 */

import forge from 'node-forge';

/** Lo que no deja usar el fichero. */
export class ElFicheroNoVale extends Error {
  constructor(
    readonly porque: 'contrasena' | 'no_se_lee' | 'sin_clave' | 'sin_certificado' | 'no_es_rsa',
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'ElFicheroNoVale';
  }
}

/** Lo que se lee del certificado, en llano. */
export interface ElCertificadoLeido {
  /** El nombre del titular (CN). */
  readonly nombre: string;
  /** El NIF de la empresa, si es un certificado de representante (`organizationIdentifier`). */
  readonly nifDeLaEntidad: string | null;
  /** El NIF de la persona (`serialNumber`): el titular o quien representa a la empresa. */
  readonly nifDeLaPersona: string | null;
  /** Quien lo emitió, como lo pone el XAdES (RFC 4514). */
  readonly emisor: string;
  /** El nombre corto del emisor (su CN): «AC Representación». */
  readonly nombreDelEmisor: string;
  readonly numeroDeSerie: string;
  readonly desde: Date;
  readonly hasta: Date;
  /** Si lleva la declaración de certificado cualificado (ETSI EN 319 412-5, QcCompliance). */
  readonly cualificado: boolean;
  readonly autofirmado: boolean;
  /** Si su uso permite firmar (digitalSignature o nonRepudiation). */
  readonly sirveParaFirmar: boolean;
  /** Dónde preguntar si está revocado (OCSP) y dónde está el certificado del emisor. */
  readonly ocsp: string | null;
  readonly certificadoDelEmisor: string | null;
  readonly der: Uint8Array;
}

export interface ElFicheroAbierto {
  readonly certificado: ElCertificadoLeido;
  /** Los demás certificados que traía el fichero (el emisor y la raíz, si vienen). */
  readonly cadena: readonly Uint8Array[];
  /** La clave privada en PKCS#8, para pasarla a `crypto.subtle` sin poder exportarla luego. */
  readonly clavePkcs8: Uint8Array;
}

// ── De bytes a forge y vuelta ─────────────────────────────────────────────────────

export function aBinario(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 1) s += String.fromCharCode(bytes[i] ?? 0);
  return s;
}

export function deBinario(binario: string): Uint8Array {
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i) & 0xff;
  return bytes;
}

const derDe = (c: forge.pki.Certificate): Uint8Array =>
  deBinario(forge.asn1.toDer(forge.pki.certificateToAsn1(c)).getBytes());

// ── El titular, el emisor y lo demás ──────────────────────────────────────────────

const OID_IDENTIFICADOR_DE_ORGANIZACION = '2.5.4.97';
const OID_NUMERO_DE_SERIE = '2.5.4.5';
const OID_QC_STATEMENTS = '1.3.6.1.5.5.7.1.3';
/** QcCompliance (0.4.0.1862.1.1), ya codificado: 06 06 04 00 8E 46 01 01. */
const QC_COMPLIANCE = '\u0006\u0006\u0004\u0000\u008e\u0046\u0001\u0001';
const OID_ACCESO_A_LA_INFORMACION = '1.3.6.1.5.5.7.1.1';

function atributo(atributos: readonly forge.pki.CertificateField[], tipo: string): string | null {
  const a = atributos.find((x) => x.type === tipo || x.shortName === tipo);
  return typeof a?.value === 'string' ? a.value : null;
}

/**
 * Un NIF español dentro de un atributo: «VATES-B12345674», «IDCES-12345678Z», «12345678Z»…
 * Se queda con los nueve caracteres del NIF, en mayúsculas.
 */
export function elNifDentro(valor: string | null): string | null {
  if (valor === null) return null;
  const limpio = valor.toUpperCase().replace(/[\s-]/g, '');
  const sinPrefijo = limpio.replace(/^(VATES|VAT|IDCES|IDC|PASES|NTRES|ES)/, '');
  return /^[0-9A-Z]{9}$/.test(sinPrefijo) ? sinPrefijo : null;
}

const ESPECIALES = /([,+"\\<>;])/g;

/** Un nombre distinguido como RFC 4514: del último atributo al primero, con sus escapes. */
export function nombreComoRfc4514(atributos: readonly forge.pki.CertificateField[]): string {
  return [...atributos]
    .reverse()
    .map((a) => {
      const valor = typeof a.value === 'string' ? a.value : '';
      if (a.shortName !== undefined && a.shortName !== '') {
        return `${a.shortName}=${valor.replace(ESPECIALES, '\\$1').replace(/^ | $/g, '\\ ')}`;
      }
      // Sin nombre corto (como el identificador de organización): el OID y el valor en hexadecimal.
      const der = forge.asn1
        .toDer(
          forge.asn1.create(
            forge.asn1.Class.UNIVERSAL,
            (a as { valueTagClass?: number }).valueTagClass ?? forge.asn1.Type.UTF8,
            false,
            forge.util.encodeUtf8(valor),
          ),
        )
        .getBytes();
      return `${String(a.type)}=#${forge.util.bytesToHex(der)}`;
    })
    .join(',');
}

/** Una extensión por su OID, con su valor en bruto (forge no las conoce todas por nombre). */
function laExtension(c: forge.pki.Certificate, oid: string): { value?: string } | null {
  const todas = c.extensions as readonly { id?: string; value?: unknown }[];
  const una = todas.find((e) => e.id === oid);
  return una === undefined
    ? null
    : { ...(typeof una.value === 'string' ? { value: una.value } : {}) };
}

function lasDireccionesDeAcceso(c: forge.pki.Certificate): {
  ocsp: string | null;
  emisor: string | null;
} {
  const ext = laExtension(c, OID_ACCESO_A_LA_INFORMACION);
  if (ext?.value === undefined) return { ocsp: null, emisor: null };
  let ocsp: string | null = null;
  let emisor: string | null = null;
  try {
    const seq = forge.asn1.fromDer(ext.value);
    for (const desc of seq.value as forge.asn1.Asn1[]) {
      const [metodo, lugar] = desc.value as forge.asn1.Asn1[];
      if (metodo === undefined || lugar === undefined || typeof lugar.value !== 'string') continue;
      const oid = forge.asn1.derToOid(metodo.value as string);
      if (oid === '1.3.6.1.5.5.7.48.1') ocsp = lugar.value;
      if (oid === '1.3.6.1.5.5.7.48.2') emisor = lugar.value;
    }
  } catch {
    // Sin direcciones legibles: se pregunta con el emisor del fichero, si viene.
  }
  return { ocsp, emisor };
}

export function leerCertificado(der: Uint8Array): ElCertificadoLeido {
  const c = forge.pki.certificateFromAsn1(forge.asn1.fromDer(aBinario(der)));
  return deForge(c);
}

function deForge(c: forge.pki.Certificate): ElCertificadoLeido {
  const qc = laExtension(c, OID_QC_STATEMENTS);
  const uso = c.getExtension('keyUsage') as {
    digitalSignature?: boolean;
    nonRepudiation?: boolean;
  } | null;
  let autofirmado = false;
  if (c.isIssuer(c)) {
    try {
      autofirmado = c.verify(c);
    } catch {
      autofirmado = false;
    }
  }
  const direcciones = lasDireccionesDeAcceso(c);
  return {
    nombre: atributo(c.subject.attributes, 'CN') ?? '',
    nifDeLaEntidad: elNifDentro(atributo(c.subject.attributes, OID_IDENTIFICADOR_DE_ORGANIZACION)),
    nifDeLaPersona: elNifDentro(atributo(c.subject.attributes, OID_NUMERO_DE_SERIE)),
    emisor: nombreComoRfc4514(c.issuer.attributes),
    nombreDelEmisor: atributo(c.issuer.attributes, 'CN') ?? '',
    numeroDeSerie: BigInt(`0x${c.serialNumber}`).toString(),
    desde: c.validity.notBefore,
    hasta: c.validity.notAfter,
    cualificado: qc?.value !== undefined && qc.value.includes(QC_COMPLIANCE),
    autofirmado,
    sirveParaFirmar: uso === null || uso.digitalSignature === true || uso.nonRepudiation === true,
    ocsp: direcciones.ocsp,
    certificadoDelEmisor: direcciones.emisor,
    der: derDe(c),
  };
}

// ── Abrir el fichero ──────────────────────────────────────────────────────────────

type Bolsa = { key?: forge.pki.PrivateKey; cert?: forge.pki.Certificate };

/** Las bolsas de un PKCS#12 (RFC 7292, 4.2). */
const BOLSA_DE_CLAVE = '1.2.840.113549.1.12.10.1.1';
const BOLSA_DE_CLAVE_CIFRADA = '1.2.840.113549.1.12.10.1.2';
const BOLSA_DE_CERTIFICADO = '1.2.840.113549.1.12.10.1.3';

/**
 * **Abre el `.p12` o `.pfx`** con su contraseña. Se queda con la clave privada y con el certificado
 * que le corresponde (el de la misma clave pública), y con los demás como cadena.
 */
export function abrirElFichero(fichero: Uint8Array, contrasena: string): ElFicheroAbierto {
  let p12: forge.pkcs12.Pkcs12Pfx;
  try {
    p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(aBinario(fichero)), false, contrasena);
  } catch (e) {
    const texto = e instanceof Error ? e.message : '';
    if (/password|MAC|decrypt/i.test(texto)) {
      throw new ElFicheroNoVale('contrasena', 'La contraseña no es esa.');
    }
    throw new ElFicheroNoVale('no_se_lee', 'El fichero no es un certificado (.p12 o .pfx).');
  }
  const bolsas = (tipo: string): Bolsa[] => (p12.getBags({ bagType: tipo })[tipo] ?? []) as Bolsa[];
  const claves = [...bolsas(BOLSA_DE_CLAVE_CIFRADA), ...bolsas(BOLSA_DE_CLAVE)]
    .map((b) => b.key)
    .filter((k): k is forge.pki.PrivateKey => k !== undefined);
  const certificados = bolsas(BOLSA_DE_CERTIFICADO)
    .map((b) => b.cert)
    .filter((c): c is forge.pki.Certificate => c !== undefined);
  const clave = claves[0];
  if (clave === undefined) {
    throw new ElFicheroNoVale('sin_clave', 'El fichero no trae la clave para firmar.');
  }
  const rsa = clave as forge.pki.rsa.PrivateKey;
  if (typeof (rsa as Partial<forge.pki.rsa.PrivateKey>).n?.compareTo !== 'function') {
    throw new ElFicheroNoVale('no_es_rsa', 'La clave no es RSA, que es la que pide la AEAT.');
  }
  const suyo = certificados.find((c) => {
    const publica = c.publicKey as Partial<forge.pki.rsa.PublicKey>;
    return typeof publica.n?.compareTo === 'function' && publica.n.compareTo(rsa.n) === 0;
  });
  if (suyo === undefined) {
    throw new ElFicheroNoVale('sin_certificado', 'El fichero no trae el certificado de su clave.');
  }
  const pkcs8 = forge.asn1
    .toDer(forge.pki.wrapRsaPrivateKey(forge.pki.privateKeyToAsn1(rsa)))
    .getBytes();
  return {
    certificado: deForge(suyo),
    cadena: certificados.filter((c) => c !== suyo).map(derDe),
    clavePkcs8: deBinario(pkcs8),
  };
}

// ── Las comprobaciones de la maqueta ──────────────────────────────────────────────

export type LoQueNoCuadra =
  | { readonly que: 'otro_titular'; readonly nifDelCertificado: string | null }
  | { readonly que: 'no_cualificado' }
  | { readonly que: 'autofirmado' }
  | { readonly que: 'caducado'; readonly hasta: Date }
  | { readonly que: 'todavia_no'; readonly desde: Date }
  | { readonly que: 'no_sirve_para_firmar' };

/** El NIF de quien es el certificado a efectos de facturar: la empresa, o la persona si no hay. */
export const elNifDelTitular = (c: ElCertificadoLeido): string | null =>
  c.nifDeLaEntidad ?? c.nifDeLaPersona;

/**
 * **Las comprobaciones sin red** (apartado 2 de la maqueta): de quién es, si es cualificado, si
 * está en vigor y si sirve para firmar. «No revocado» se pregunta aparte, a la FNMT (`ocsp.ts`).
 * Una lista vacía es que vale.
 */
export function loQueNoCuadra(
  c: ElCertificadoLeido,
  datos: { readonly nifDeLaEmpresa: string; readonly ahora: Date },
): readonly LoQueNoCuadra[] {
  const problemas: LoQueNoCuadra[] = [];
  const titular = elNifDelTitular(c);
  if (titular !== datos.nifDeLaEmpresa.toUpperCase()) {
    problemas.push({ que: 'otro_titular', nifDelCertificado: titular });
  }
  if (c.autofirmado) problemas.push({ que: 'autofirmado' });
  else if (!c.cualificado) problemas.push({ que: 'no_cualificado' });
  if (datos.ahora.getTime() > c.hasta.getTime())
    problemas.push({ que: 'caducado', hasta: c.hasta });
  if (datos.ahora.getTime() < c.desde.getTime()) {
    problemas.push({ que: 'todavia_no', desde: c.desde });
  }
  if (!c.sirveParaFirmar) problemas.push({ que: 'no_sirve_para_firmar' });
  return problemas;
}

/** Cuántos días le quedan, contando el de hoy como entero (para los avisos de 30, 7 y 1). */
export function diasQueLeQuedan(c: ElCertificadoLeido, ahora: Date): number {
  return Math.ceil((c.hasta.getTime() - ahora.getTime()) / 86_400_000);
}
