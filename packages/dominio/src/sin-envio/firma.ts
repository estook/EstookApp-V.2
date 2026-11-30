/**
 * **La firma de cada registro de «sin envío»** (T6 · 3; Orden HAC/1177/2024, art. 14).
 *
 * Como la pide la AEAT en su «Especificaciones técnicas para generación de la firma electrónica de
 * los registros de facturación» (v0.1.5, leída entera el 30-nov-2026) y como su ejemplo firmado:
 *
 *   · **XAdES Enveloped**, clase **EPES**, con la política de firma de la AGE
 *     (`urn:oid:2.16.724.1.3.1.1.2.1.9`, su huella SHA-1 y su dirección).
 *   · Sobre el nodo entero del registro (`RegistroAlta`, `RegistroAnulacion` o `RegistroEvento`),
 *     con `URI=""` y la transformación «enveloped-signature».
 *   · Canonicalización **C14N 1.0 inclusiva**; firma **RSA con SHA-256**; huellas SHA-256.
 *   · La firma va dentro del registro: `RegistroAlta/Signature`, `RegistroAnulacion/Signature` y
 *     `RegistroEvento/Evento/Signature` (apartado 6).
 *
 * El certificado y su clave los pone la caja (Windows o Android): aquí llega ya una `CryptoKey`
 * que no se puede exportar, y nada de esto toca la red. Funciona igual en los dos sitios porque
 * solo usa `crypto.subtle`, y se prueba contra una biblioteca de firma independiente.
 */

import { escribir, grupo, texto, type Nodo } from './xml.ts';

export const ESPACIO_DS = 'http://www.w3.org/2000/09/xmldsig#';
export const ESPACIO_XADES = 'http://uri.etsi.org/01903/v1.3.2#';

const C14N = 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315';
const RSA_SHA256 = 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256';
const SHA256 = 'http://www.w3.org/2001/04/xmlenc#sha256';
const SHA1 = 'http://www.w3.org/2000/09/xmldsig#sha1';
const ENVELOPED = 'http://www.w3.org/2000/09/xmldsig#enveloped-signature';
const PROPIEDADES = 'http://uri.etsi.org/01903#SignedProperties';

/** La política de firma de la AGE, con los valores del apartado 4 de la especificación. */
export const LA_POLITICA_DE_FIRMA = {
  identificador: 'urn:oid:2.16.724.1.3.1.1.2.1.9',
  huellaSha1: 'G7roucf600+f03r/o0bAOQ6WAs0=',
  direccion: 'https://sede.administracion.gob.es/politica_de_firma_anexo_1.pdf',
} as const;

/**
 * Una clave de `crypto.subtle`, dicha sin el nombre `CryptoKey`: el servidor compila sin los tipos
 * del navegador y la caja y Android sí los tienen.
 */
export type ClaveDeFirma = Parameters<typeof crypto.subtle.sign>[1];

/** Quien firma: la clave que no sale de la caja y su certificado. */
export interface ElFirmante {
  /** RSASSA-PKCS1-v1_5 con SHA-256, privada y no exportable. */
  readonly clave: ClaveDeFirma;
  /** El certificado del titular, en DER. */
  readonly certificado: Uint8Array;
  /** Los intermedios que vengan en el fichero, en DER (opcional). */
  readonly cadena?: readonly Uint8Array[];
  /** Quién emitió el certificado, como RFC 2253: `CN=AC Representación,OU=CERES,O=FNMT-RCM,C=ES`. */
  readonly emisor: string;
  /** El número de serie del certificado, en decimal. */
  readonly numeroDeSerie: string;
}

// ── Pequeñas herramientas ─────────────────────────────────────────────────────────

export function aBase64(bytes: Uint8Array): string {
  let binario = '';
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario);
}

export function deBase64(texto: string): Uint8Array<ArrayBuffer> {
  const binario = atob(texto.replace(/\s+/g, ''));
  const bytes = new Uint8Array(new ArrayBuffer(binario.length));
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

function utf8(texto: string): Uint8Array<ArrayBuffer> {
  const codificado = new TextEncoder().encode(texto);
  const bytes = new Uint8Array(new ArrayBuffer(codificado.length));
  bytes.set(codificado);
  return bytes;
}

function copia(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const nuevo = new Uint8Array(new ArrayBuffer(bytes.length));
  nuevo.set(bytes);
  return nuevo;
}

async function sha256(bytes: Uint8Array): Promise<string> {
  return aBase64(new Uint8Array(await crypto.subtle.digest('SHA-256', copia(bytes))));
}

/** El primer elemento del XML: su nombre y la declaración de su espacio de nombres. */
function laRaiz(xml: string): { nombre: string; prefijo: string; espacio: string } {
  const apertura = /^<([A-Za-z0-9]+):([A-Za-z0-9]+) xmlns:([A-Za-z0-9]+)="([^"]+)">/.exec(xml);
  if (apertura === null) throw new Error('El registro no empieza como lo escribe Estook.');
  const [, prefijo = '', local = '', prefijoDeclarado = '', espacio = ''] = apertura;
  if (prefijo !== prefijoDeclarado) throw new Error('El prefijo de la raíz no está declarado.');
  return { nombre: `${prefijo}:${local}`, prefijo, espacio };
}

/** Dónde va la firma: al final del registro, o dentro de `Evento` en un evento (apartado 6). */
function dondeVa(xml: string, raiz: string): number {
  const prefijo = raiz.split(':')[0] ?? '';
  const cierre = raiz.endsWith(':RegistroEvento') ? `</${prefijo}:Evento>` : `</${raiz}>`;
  const donde = xml.lastIndexOf(cierre);
  if (donde < 0) throw new Error('No se encuentra dónde poner la firma.');
  return donde;
}

/** Las declaraciones que la C14N pone en la primera etiqueta de un trozo firmado. */
function declaraciones(
  espacios: readonly (readonly [prefijo: string, uri: string])[],
): (readonly [string, string])[] {
  return espacios.map(([p, u]) => [`xmlns:${p}`, u] as const);
}

// ── Firmar ────────────────────────────────────────────────────────────────────────

export interface ComoFirmar {
  readonly firmante: ElFirmante;
  /** Cuándo se firma, con su huso: `2027-01-14T21:37:05+01:00`. */
  readonly cuando: string;
  /** Un identificador único para esta firma (sin espacios). */
  readonly id: string;
}

/**
 * **Firma un registro ya escrito** (`elRegistroDeAlta`, `elRegistroDeAnulacion` o
 * `elRegistroDeEvento`) y lo devuelve con su `ds:Signature` dentro. El registro no existe hasta que
 * está firmado (aclaraciones a desarrolladores, punto 5): quien llama no imprime nada antes.
 */
export async function firmarRegistro(xmlSinFirma: string, como: ComoFirmar): Promise<string> {
  const raiz = laRaiz(xmlSinFirma);
  const { firmante, cuando, id } = como;
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error('El identificador de la firma no vale.');

  // 1 · La huella del registro: sin la firma, ya está en forma canónica.
  const huellaDelRegistro = await sha256(utf8(xmlSinFirma));

  // 2 · Las propiedades firmadas (XAdES EPES).
  const idPropiedades = `${id}-signedprops`;
  const idReferencia = `${id}-ref0`;
  const dentroDeLasPropiedades: readonly Nodo[] = [
    grupo('xades:SignedSignatureProperties', [
      texto('xades:SigningTime', cuando),
      grupo('xades:SigningCertificate', [
        grupo('xades:Cert', [
          grupo('xades:CertDigest', [
            grupo('ds:DigestMethod', [], [['Algorithm', SHA256]]),
            texto('ds:DigestValue', await sha256(firmante.certificado)),
          ]),
          grupo('xades:IssuerSerial', [
            texto('ds:X509IssuerName', firmante.emisor),
            texto('ds:X509SerialNumber', firmante.numeroDeSerie),
          ]),
        ]),
      ]),
      grupo('xades:SignaturePolicyIdentifier', [
        grupo('xades:SignaturePolicyId', [
          grupo('xades:SigPolicyId', [
            texto('xades:Identifier', LA_POLITICA_DE_FIRMA.identificador),
          ]),
          grupo('xades:SigPolicyHash', [
            grupo('ds:DigestMethod', [], [['Algorithm', SHA1]]),
            texto('ds:DigestValue', LA_POLITICA_DE_FIRMA.huellaSha1),
          ]),
          grupo('xades:SigPolicyQualifiers', [
            grupo('xades:SigPolicyQualifier', [
              texto('xades:SPURI', LA_POLITICA_DE_FIRMA.direccion),
            ]),
          ]),
        ]),
      ]),
    ]),
    grupo('xades:SignedDataObjectProperties', [
      grupo(
        'xades:DataObjectFormat',
        [texto('xades:MimeType', 'text/xml'), texto('xades:Encoding', 'UTF-8')],
        [['ObjectReference', `#${idReferencia}`]],
      ),
    ]),
  ];
  const espaciosDeLasPropiedades = declaraciones([
    ['ds', ESPACIO_DS],
    [raiz.prefijo, raiz.espacio],
    ['xades', ESPACIO_XADES],
  ]);
  const propiedadesCanonicas = escribir(
    grupo('xades:SignedProperties', dentroDeLasPropiedades, [
      ...espaciosDeLasPropiedades,
      ['Id', idPropiedades],
    ]),
  );
  const huellaDeLasPropiedades = await sha256(utf8(propiedadesCanonicas));

  // 3 · Lo que se firma de verdad: SignedInfo, con las dos referencias.
  const dentroDeSignedInfo: readonly Nodo[] = [
    grupo('ds:CanonicalizationMethod', [], [['Algorithm', C14N]]),
    grupo('ds:SignatureMethod', [], [['Algorithm', RSA_SHA256]]),
    grupo(
      'ds:Reference',
      [
        grupo('ds:Transforms', [grupo('ds:Transform', [], [['Algorithm', ENVELOPED]])]),
        grupo('ds:DigestMethod', [], [['Algorithm', SHA256]]),
        texto('ds:DigestValue', huellaDelRegistro),
      ],
      [
        ['Id', idReferencia],
        ['URI', ''],
      ],
    ),
    grupo(
      'ds:Reference',
      [
        grupo('ds:Transforms', [grupo('ds:Transform', [], [['Algorithm', C14N]])]),
        grupo('ds:DigestMethod', [], [['Algorithm', SHA256]]),
        texto('ds:DigestValue', huellaDeLasPropiedades),
      ],
      [
        ['Type', PROPIEDADES],
        ['URI', `#${idPropiedades}`],
      ],
    ),
  ];
  const signedInfoCanonico = escribir(
    grupo('ds:SignedInfo', dentroDeSignedInfo, [
      ...declaraciones([
        ['ds', ESPACIO_DS],
        [raiz.prefijo, raiz.espacio],
      ]),
    ]),
  );
  const valor = new Uint8Array(
    await crypto.subtle.sign('RSASSA-PKCS1-v1_5', firmante.clave, utf8(signedInfoCanonico)),
  );

  // 4 · La firma tal como queda en el registro (los espacios de nombres, donde se declaran).
  const firma = escribir(
    grupo(
      'ds:Signature',
      [
        grupo('ds:SignedInfo', dentroDeSignedInfo),
        grupo('ds:SignatureValue', [], [['Id', `${id}-sigvalue`]]),
        grupo('ds:KeyInfo', [
          grupo('ds:X509Data', [
            texto('ds:X509Certificate', aBase64(firmante.certificado)),
            ...(firmante.cadena ?? []).map((c) => texto('ds:X509Certificate', aBase64(c))),
          ]),
        ]),
        grupo('ds:Object', [
          grupo(
            'xades:QualifyingProperties',
            [grupo('xades:SignedProperties', dentroDeLasPropiedades, [['Id', idPropiedades]])],
            [
              ['xmlns:xades', ESPACIO_XADES],
              ['Target', `#${id}`],
            ],
          ),
        ]),
      ],
      [
        ['xmlns:ds', ESPACIO_DS],
        ['Id', id],
      ],
    ),
  ).replace(
    `<ds:SignatureValue Id="${id}-sigvalue"></ds:SignatureValue>`,
    `<ds:SignatureValue Id="${id}-sigvalue">${aBase64(valor)}</ds:SignatureValue>`,
  );

  const donde = dondeVa(xmlSinFirma, raiz.nombre);
  return `${xmlSinFirma.slice(0, donde)}${firma}${xmlSinFirma.slice(donde)}`;
}

// ── Comprobar ─────────────────────────────────────────────────────────────────────

export type ResultadoDeLaComprobacion =
  | { readonly bien: true; readonly certificado: Uint8Array }
  | { readonly bien: false; readonly motivo: string };

function entre(xml: string, inicio: string, fin: string): string | null {
  const a = xml.indexOf(inicio);
  if (a < 0) return null;
  const b = xml.indexOf(fin, a);
  if (b < 0) return null;
  return xml.slice(a, b + fin.length);
}

function valorDe(xml: string, etiqueta: string): string | null {
  const m = new RegExp(`<${etiqueta}[^>]*>([^<]*)</${etiqueta}>`).exec(xml);
  return m?.[1] ?? null;
}

/** Pone las declaraciones de espacio de nombres en la primera etiqueta, como la C14N. */
function conSusEspacios(
  trozo: string,
  etiqueta: string,
  espacios: readonly (readonly [string, string])[],
): string {
  const decl = declaraciones(espacios)
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([n, v]) => ` ${n}="${v}"`)
    .join('');
  return trozo.replace(`<${etiqueta}`, `<${etiqueta}${decl}`);
}

/**
 * **Comprueba la firma de un registro** escrito por Estook: que el registro no ha cambiado, que
 * las propiedades firmadas tampoco, que la firma es de la clave del certificado que lleva dentro y
 * que ese certificado es el mismo que dicen las propiedades. Es «Comprobar las firmas» (preguntas
 * frecuentes de la AEAT, «Firma»): no mira si el certificado era válido ese día, que se mira al
 * ponerlo en la caja y se apunta.
 */
export async function comprobarLaFirma(xmlFirmado: string): Promise<ResultadoDeLaComprobacion> {
  try {
    const raiz = laRaiz(xmlFirmado);
    const firma = entre(xmlFirmado, '<ds:Signature ', '</ds:Signature>');
    if (firma === null) return { bien: false, motivo: 'No lleva firma.' };
    const sinFirma = xmlFirmado.replace(firma, '');

    const signedInfo = entre(firma, '<ds:SignedInfo>', '</ds:SignedInfo>');
    const propiedades = entre(firma, '<xades:SignedProperties ', '</xades:SignedProperties>');
    const certificadoEnTexto = valorDe(firma, 'ds:X509Certificate');
    const valor = valorDe(firma, 'ds:SignatureValue');
    if (signedInfo === null || propiedades === null || certificadoEnTexto === null || !valor) {
      return { bien: false, motivo: 'A la firma le falta una parte.' };
    }
    const huellas = [...signedInfo.matchAll(/<ds:DigestValue>([^<]*)<\/ds:DigestValue>/g)].map(
      (m) => m[1] ?? '',
    );
    if (huellas.length !== 2) return { bien: false, motivo: 'La firma no tiene dos referencias.' };

    if ((await sha256(utf8(sinFirma))) !== huellas[0]) {
      return { bien: false, motivo: 'El registro ha cambiado después de firmarse.' };
    }
    const propiedadesCanonicas = conSusEspacios(propiedades, 'xades:SignedProperties', [
      ['ds', ESPACIO_DS],
      [raiz.prefijo, raiz.espacio],
      ['xades', ESPACIO_XADES],
    ]);
    if ((await sha256(utf8(propiedadesCanonicas))) !== huellas[1]) {
      return { bien: false, motivo: 'Las propiedades de la firma han cambiado.' };
    }
    const certificado = deBase64(certificadoEnTexto);
    const huellaDelCertificado =
      /<xades:CertDigest>.*?<ds:DigestValue>([^<]*)<\/ds:DigestValue>/.exec(propiedades)?.[1];
    if (huellaDelCertificado !== (await sha256(certificado))) {
      return { bien: false, motivo: 'El certificado no es el que dicen las propiedades.' };
    }
    const signedInfoCanonico = conSusEspacios(signedInfo, 'ds:SignedInfo', [
      ['ds', ESPACIO_DS],
      [raiz.prefijo, raiz.espacio],
    ]);
    const publica = await crypto.subtle.importKey(
      'spki',
      laClavePublicaDelCertificado(certificado),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const bien = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      publica,
      deBase64(valor),
      utf8(signedInfoCanonico),
    );
    return bien ? { bien: true, certificado } : { bien: false, motivo: 'La firma no cuadra.' };
  } catch (e) {
    return { bien: false, motivo: e instanceof Error ? e.message : 'No se puede leer.' };
  }
}

// ── Lo justo de DER para sacar la clave pública de un certificado ────────────────

interface Tlv {
  readonly etiqueta: number;
  readonly inicio: number;
  readonly contenido: number;
  readonly fin: number;
}

function leerTlv(bytes: Uint8Array, desde: number): Tlv {
  const etiqueta = bytes[desde] ?? 0;
  let largo = bytes[desde + 1] ?? 0;
  let contenido = desde + 2;
  if (largo & 0x80) {
    const cuantos = largo & 0x7f;
    largo = 0;
    for (let i = 0; i < cuantos; i += 1) largo = largo * 256 + (bytes[contenido + i] ?? 0);
    contenido += cuantos;
  }
  const fin = contenido + largo;
  if (fin > bytes.length) throw new Error('El certificado está cortado.');
  return { etiqueta, inicio: desde, contenido, fin };
}

/** `SubjectPublicKeyInfo` de un X.509 (RFC 5280, 4.1): el séptimo campo de `tbsCertificate`. */
export function laClavePublicaDelCertificado(der: Uint8Array): Uint8Array<ArrayBuffer> {
  const certificado = leerTlv(der, 0);
  const tbs = leerTlv(der, certificado.contenido);
  let cursor = tbs.contenido;
  let campo = leerTlv(der, cursor);
  // La versión, si va, es [0] explícito.
  if (campo.etiqueta === 0xa0) {
    cursor = campo.fin;
    campo = leerTlv(der, cursor);
  }
  // número de serie, algoritmo, emisor, validez, titular → y la clave.
  for (let i = 0; i < 5; i += 1) {
    cursor = campo.fin;
    campo = leerTlv(der, cursor);
  }
  if (campo.etiqueta !== 0x30) throw new Error('No se encuentra la clave pública.');
  return copia(der.slice(campo.inicio, campo.fin));
}
