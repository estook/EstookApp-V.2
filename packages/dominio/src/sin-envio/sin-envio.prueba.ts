import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DOMParser } from '@xmldom/xmldom';
import forge from 'node-forge';
import { describe, expect, it } from 'vitest';
import { SignedXml } from 'xml-crypto';
import { validateXML } from 'xmllint-wasm';
import type { DocumentoParaEmitir } from '../emitir.ts';
import type { FechaOperativa } from '../tiempo.ts';
import { antesDelSiguiente, comprobarLaCadena, leerRegistro } from './cadena.ts';
import {
  elRegistroDeEvento,
  laHoraDesviadaEnTexto,
  laHoraQueVale,
  tocaElResumen,
  type DatosDelEvento,
} from './eventos.ts';
import { comprobarLaFirma, firmarRegistro, type ElFirmante } from './firma.ts';
import { esUnaHuella } from './huella.ts';
import { elQrSinEnvio } from './qr.ts';
import {
  elTicketDeLaCaja,
  elTicketDeLaCajaEnPapel,
  esSerieSinInternet,
  laSerieSinInternet,
} from './sin-internet.ts';
import {
  elRegistroDeAlta,
  elRegistroDeAnulacion,
  fechaHoraConHuso,
  type ElSistemaInformatico,
} from './registro.ts';

/**
 * **T6 · 3 · Sin envío**: los registros, la firma, los eventos y la cadena, comprobados con tres
 * cosas que no son de Estook:
 *
 *   · los **esquemas oficiales de la AEAT** (`esquemas-aeat/`, descargados el 30-nov-2026), con
 *     libxml2 (`xmllint-wasm`);
 *   · la **canonicalización C14N de libxml2**, que tiene que dejar cada registro igual que lo
 *     escribe Estook;
 *   · una **biblioteca de firma independiente** (`xml-crypto`), que tiene que dar por buena la firma.
 *
 * Los certificados son de prueba, hechos aquí: no hace falta el de nadie.
 */

const CARPETA = fileURLToPath(new URL('./esquemas-aeat/', import.meta.url));
const leer = (f: string): string => readFileSync(`${CARPETA}${f}`, 'utf8');
const LOS_ESQUEMAS = [
  { fileName: 'SuministroInformacion.xsd', contents: leer('SuministroInformacion.xsd') },
  { fileName: 'EventosSIF.xsd', contents: leer('EventosSIF.xsd') },
  { fileName: 'xmldsig-core-schema.xsd', contents: leer('xmldsig-core-schema.xsd') },
];

async function cumpleElEsquema(xml: string, esquema: string): Promise<readonly string[]> {
  const resultado = await validateXML({
    xml: { fileName: 'registro.xml', contents: xml },
    schema: LOS_ESQUEMAS.filter((e) => e.fileName === esquema),
    preload: LOS_ESQUEMAS.filter((e) => e.fileName !== esquema),
  });
  return resultado.errors.map((e) => e.message);
}

async function canonicoSegunLibxml2(xml: string): Promise<string> {
  const resultado = await validateXML({
    xml: { fileName: 'registro.xml', contents: xml },
    normalization: 'c14n',
  });
  // xmllint termina su salida con un salto de línea, que no es parte del documento.
  return resultado.normalized.replace(/\n$/, '');
}

const binario = (u: Uint8Array): string => {
  let s = '';
  for (const b of u) s += String.fromCharCode(b);
  return s;
};
const bytes = (s: string): Uint8Array => Uint8Array.from(s, (c) => c.charCodeAt(0));

/** Un certificado de prueba con su clave, como el que pondría la caja. */
async function unFirmante(): Promise<{ firmante: ElFirmante; pem: string }> {
  const par = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', par.privateKey));
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', par.publicKey));
  const certificado = forge.pki.createCertificate();
  certificado.publicKey = forge.pki.publicKeyFromAsn1(forge.asn1.fromDer(binario(spki)));
  certificado.serialNumber = '3c37fcd71dbd4aca';
  certificado.validity.notBefore = new Date('2026-10-12T00:00:00Z');
  certificado.validity.notAfter = new Date('2028-10-12T00:00:00Z');
  certificado.setSubject([{ shortName: 'CN', value: 'TABERNA LUR SL' }]);
  certificado.setIssuer([
    { shortName: 'CN', value: 'AC de pruebas de Estook' },
    { shortName: 'O', value: 'Estook' },
    { shortName: 'C', value: 'ES' },
  ]);
  const privada = forge.pki.privateKeyFromAsn1(forge.asn1.fromDer(binario(pkcs8)));
  certificado.sign(privada, forge.md.sha256.create());
  const der = bytes(forge.asn1.toDer(forge.pki.certificateToAsn1(certificado)).getBytes());
  const clave = await crypto.subtle.importKey(
    'pkcs8',
    pkcs8,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return {
    firmante: {
      clave,
      certificado: der,
      emisor: 'CN=AC de pruebas de Estook,O=Estook,C=ES',
      numeroDeSerie: BigInt('0x3c37fcd71dbd4aca').toString(),
    },
    pem: forge.pki.certificateToPem(certificado),
  };
}

/** Lo que dice `xml-crypto` de la firma, cargándola desde el documento entero. */
function laFirmaSegunXmlCrypto(xml: string, pem: string): boolean {
  const documento = new DOMParser().parseFromString(xml, 'text/xml');
  const firma = documento.getElementsByTagNameNS(
    'http://www.w3.org/2000/09/xmldsig#',
    'Signature',
  )[0];
  if (firma === undefined) return false;
  const comprobador = new SignedXml({ publicCert: pem });
  comprobador.loadSignature(firma);
  try {
    return comprobador.checkSignature(xml);
  } catch {
    return false;
  }
}

const fecha = (f: string): FechaOperativa => f as FechaOperativa;

/** El de la posición `i`, o la prueba falla. */
function en(xs: readonly string[], i: number): string {
  const x = xs[i];
  if (x === undefined) throw new Error(`No hay registro ${String(i)}.`);
  return x;
}

const SISTEMA: ElSistemaInformatico = {
  nombreRazon: 'Productor de pruebas',
  nif: '12345678Z',
  nombreSistema: 'Estook',
  id: 'ES',
  version: '1.0',
  numeroInstalacion: '20261130180500',
  multiplesOT: false,
};
const EMISOR = { nif: 'B12345674', nombre: 'Taberna Lur SL' };

/** El ticket de la maqueta: Mesa 4, 17,10 € con el 10 % (base 15,55, cuota 1,55). */
const EL_TICKET: DocumentoParaEmitir = {
  tipo: 'F2',
  serie: 'T-LUR-2027-',
  numero: 431,
  fechaOperacion: fecha('2027-01-14'),
  descripcion: 'Mesa 4',
  desglose: {
    lineas: [{ regimen: 'iva', tipo: 0.1, base: 1555, cuota: 155, total: 1710 }],
    base: 1555,
    cuota: 155,
    total: 1710,
  },
};

const UN_CLIENTE = {
  clase: 'empresa' as const,
  nombre: 'Construcciones Ebro SL',
  identificador: 'B26000002',
  id_tipo: null,
  codigo_pais: null,
  domicilio: 'Calle del Ebro 1, Logroño',
};

describe('el registro de alta, contra el esquema oficial de la AEAT', () => {
  it('el ticket de la maqueta, firmado, cumple SuministroInformacion.xsd', async () => {
    const { firmante } = await unFirmante();
    const r = await elRegistroDeAlta({
      emisor: EMISOR,
      documento: EL_TICKET,
      fechaExpedicion: fecha('2027-01-14'),
      anterior: null,
      sistema: SISTEMA,
      generadoEn: '2027-01-14T21:37:05+01:00',
    });
    expect(r.numSerie).toBe('T-LUR-2027-000431');
    expect(r.fechaExpedicion).toBe('14-01-2027');
    expect(esUnaHuella(r.huella)).toBe(true);
    expect(r.xml).toContain('<sum1:CuotaTotal>1.55</sum1:CuotaTotal>');
    expect(r.xml).toContain('<sum1:ImporteTotal>17.10</sum1:ImporteTotal>');
    expect(r.xml).toContain('<sum1:PrimerRegistro>S</sum1:PrimerRegistro>');
    expect(r.xml).toContain(
      '<sum1:TipoUsoPosibleSoloVerifactu>N</sum1:TipoUsoPosibleSoloVerifactu>',
    );
    // La fecha de la operación es la de expedición: no va.
    expect(r.xml).not.toContain('FechaOperacion');
    const firmado = await firmarRegistro(r.xml, {
      firmante,
      cuando: '2027-01-14T21:37:05+01:00',
      id: 'firma-431',
    });
    expect(await cumpleElEsquema(firmado, 'SuministroInformacion.xsd')).toEqual([]);
  });

  it('libxml2 deja el registro sin firmar exactamente igual: ya es canónico', async () => {
    const r = await elRegistroDeAlta({
      emisor: { nif: 'B12345674', nombre: 'Taberna "Lur" & Cía <SL>' },
      documento: { ...EL_TICKET, descripcion: 'Mesa 4 & barra' },
      fechaExpedicion: fecha('2027-01-15'),
      anterior: null,
      sistema: SISTEMA,
      generadoEn: '2027-01-15T00:20:00+01:00',
    });
    expect(await canonicoSegunLibxml2(r.xml)).toBe(r.xml);
    // Y como la venta fue el 14 y se expide el 15, lleva las dos fechas.
    expect(r.xml).toContain('<sum1:FechaOperacion>14-01-2027</sum1:FechaOperacion>');
  });

  it('una factura, un canje con sus tickets, una devolución y una corrección cumplen el esquema', async () => {
    const { firmante } = await unFirmante();
    const anterior = {
      nif: 'B12345674',
      numSerie: 'T-LUR-2027-000431',
      fechaExpedicion: '14-01-2027',
      huella: 'A'.repeat(64),
    };
    const documentos: DocumentoParaEmitir[] = [
      { ...EL_TICKET, tipo: 'F1', serie: 'F-LUR-2027-', numero: 10, destinatario: UN_CLIENTE },
      {
        ...EL_TICKET,
        tipo: 'F3',
        serie: 'F-LUR-2027-',
        numero: 11,
        destinatario: UN_CLIENTE,
        sustituidas: [{ serie: 'T-LUR-2027-', numero: 431, fechaExpedicion: fecha('2027-01-14') }],
      },
      {
        ...EL_TICKET,
        tipo: 'R5',
        serie: 'R-LUR-2027-',
        numero: 3,
        desglose: {
          lineas: [{ regimen: 'iva', tipo: 0.1, base: -582, cuota: -58, total: -640 }],
          base: -582,
          cuota: -58,
          total: -640,
        },
        rectifica: {
          tipo: 'I',
          facturas: [{ serie: 'T-LUR-2027-', numero: 398, fechaExpedicion: fecha('2027-01-14') }],
        },
      },
      {
        ...EL_TICKET,
        tipo: 'R1',
        serie: 'R-LUR-2027-',
        numero: 4,
        destinatario: {
          ...UN_CLIENTE,
          clase: 'de_fuera',
          id_tipo: '02',
          codigo_pais: 'FR',
          identificador: 'FR12345678901',
        },
        rectifica: {
          tipo: 'S',
          facturas: [{ serie: 'F-LUR-2027-', numero: 10, fechaExpedicion: fecha('2027-01-14') }],
          importe: { base: 1555, cuota: 155 },
        },
      },
    ];
    for (const documento of documentos) {
      const r = await elRegistroDeAlta({
        emisor: EMISOR,
        documento,
        fechaExpedicion: fecha('2027-01-15'),
        anterior,
        sistema: { ...SISTEMA, multiplesOT: true },
        generadoEn: '2027-01-15T10:00:00+01:00',
      });
      const firmado = await firmarRegistro(r.xml, {
        firmante,
        cuando: '2027-01-15T10:00:00+01:00',
        id: `firma-${documento.tipo}`,
      });
      expect(await cumpleElEsquema(firmado, 'SuministroInformacion.xsd'), documento.tipo).toEqual(
        [],
      );
      expect(await canonicoSegunLibxml2(r.xml), documento.tipo).toBe(r.xml);
    }
  });

  it('una anulación cumple el esquema', async () => {
    const { firmante } = await unFirmante();
    const r = await elRegistroDeAnulacion({
      emisor: EMISOR,
      numSerie: 'T-LUR-2027-000431',
      fechaExpedicion: '14-01-2027',
      anterior: {
        nif: 'B12345674',
        numSerie: 'T-LUR-2027-000432',
        fechaExpedicion: '14-01-2027',
        huella: 'B'.repeat(64),
      },
      sistema: SISTEMA,
      generadoEn: '2027-01-14T22:00:00+01:00',
    });
    const firmado = await firmarRegistro(r.xml, {
      firmante,
      cuando: '2027-01-14T22:00:00+01:00',
      id: 'anula',
    });
    expect(await cumpleElEsquema(firmado, 'SuministroInformacion.xsd')).toEqual([]);
  });
});

describe('la firma XAdES EPES', () => {
  async function unoFirmado(): Promise<{ firmado: string; pem: string }> {
    const { firmante, pem } = await unFirmante();
    const r = await elRegistroDeAlta({
      emisor: EMISOR,
      documento: EL_TICKET,
      fechaExpedicion: fecha('2027-01-14'),
      anterior: null,
      sistema: SISTEMA,
      generadoEn: '2027-01-14T21:37:05+01:00',
    });
    const firmado = await firmarRegistro(r.xml, {
      firmante,
      cuando: '2027-01-14T21:37:05+01:00',
      id: 'f1',
    });
    return { firmado, pem };
  }

  it('Estook y una biblioteca de firma independiente la dan por buena', async () => {
    const { firmado, pem } = await unoFirmado();
    expect((await comprobarLaFirma(firmado)).bien).toBe(true);
    expect(laFirmaSegunXmlCrypto(firmado, pem)).toBe(true);
  });

  it('lleva lo que pide la AEAT: política de la AGE, RSA-SHA256, enveloped y C14N', async () => {
    const { firmado } = await unoFirmado();
    expect(firmado).toContain('urn:oid:2.16.724.1.3.1.1.2.1.9');
    expect(firmado).toContain('G7roucf600+f03r/o0bAOQ6WAs0=');
    expect(firmado).toContain('http://www.w3.org/2001/04/xmldsig-more#rsa-sha256');
    expect(firmado).toContain('http://www.w3.org/2000/09/xmldsig#enveloped-signature');
    expect(firmado).toContain('http://www.w3.org/TR/2001/REC-xml-c14n-20010315');
    expect(firmado).toContain('<xades:MimeType>text/xml</xades:MimeType>');
    // Y va dentro del registro, al final (apartado 6).
    expect(firmado.endsWith('</ds:Signature></sum1:RegistroAlta>')).toBe(true);
  });

  it('un registro tocado después de firmar sale mal, para Estook y para la otra biblioteca', async () => {
    const { firmado, pem } = await unoFirmado();
    const tocado = firmado.replace('<sum1:ImporteTotal>17.10<', '<sum1:ImporteTotal>1.71<');
    const resultado = await comprobarLaFirma(tocado);
    expect(resultado.bien).toBe(false);
    expect(laFirmaSegunXmlCrypto(tocado, pem)).toBe(false);
  });

  it('las propiedades firmadas tocadas también salen mal', async () => {
    const { firmado, pem } = await unoFirmado();
    const tocado = firmado.replace(
      '2027-01-14T21:37:05+01:00</xades:SigningTime>',
      '2027-01-13T21:37:05+01:00</xades:SigningTime>',
    );
    expect((await comprobarLaFirma(tocado)).bien).toBe(false);
    expect(laFirmaSegunXmlCrypto(tocado, pem)).toBe(false);
  });

  it('con otro certificado dentro no cuadra', async () => {
    const { firmado } = await unoFirmado();
    const { firmante: otro } = await unFirmante();
    let binarioDelOtro = '';
    for (const b of otro.certificado) binarioDelOtro += String.fromCharCode(b);
    const cambiado = firmado.replace(
      /<ds:X509Certificate>[^<]*<\/ds:X509Certificate>/,
      `<ds:X509Certificate>${btoa(binarioDelOtro)}</ds:X509Certificate>`,
    );
    expect((await comprobarLaFirma(cambiado)).bien).toBe(false);
  });
});

describe('el registro de eventos, contra EventosSIF.xsd', () => {
  const EL_PRIMERO = {
    nif: 'B12345674',
    numSerie: 'T-LUR-2027-000394',
    fechaExpedicion: '14-01-2027',
    huella: 'C'.repeat(64),
  };
  const EL_ULTIMO = {
    nif: 'B12345674',
    numSerie: 'T-LUR-2027-000431',
    fechaExpedicion: '14-01-2027',
    huella: 'D'.repeat(64),
  };
  const resumen = {
    que: 'resumen' as const,
    cuantosPorTipo: [
      { tipo: '10', cuantos: 1 },
      { tipo: '90', cuantos: 1 },
    ],
    primero: EL_PRIMERO,
    ultimo: EL_ULTIMO,
    altas: 38,
    sumaCuotas: '61.40',
    sumaImportes: '675.40',
    anulaciones: 0,
  } satisfies DatosDelEvento;
  const variantes: readonly {
    nombre: string;
    tipo: Parameters<typeof elRegistroDeEvento>[0]['tipo'];
    datos: DatosDelEvento;
    otros?: string;
  }[] = [
    { nombre: 'empieza sin envío', tipo: 'empieza_sin_envio', datos: { que: 'ninguno' } },
    { nombre: 'resumen de 6 horas', tipo: 'resumen', datos: resumen },
    {
      nombre: 'resumen sin nada',
      tipo: 'resumen',
      datos: {
        ...resumen,
        cuantosPorTipo: [],
        primero: null,
        ultimo: null,
        altas: 0,
        sumaCuotas: '0.00',
        sumaImportes: '0.00',
      },
    },
    {
      nombre: 'búsqueda de anomalías',
      tipo: 'busca_anomalias_en_registros',
      datos: { que: 'busqueda_en_registros', huellas: 443, firmas: 0, cadena: 443, fechas: 443 },
    },
    {
      nombre: 'anomalía',
      tipo: 'anomalia_en_registros',
      datos: {
        que: 'anomalia_en_registros',
        tipo: 'huella_anterior_no_cuadra',
        detalle: 'No enlaza con T-LUR-2027-000430',
        registro: {
          nif: 'B12345674',
          numSerie: 'T-LUR-2027-000431',
          fechaExpedicion: '14-01-2027',
        },
      },
    },
    {
      nombre: 'exportación',
      tipo: 'exporta_registros',
      datos: {
        que: 'exportacion',
        desde: '2027-01-01T00:00:00+01:00',
        hasta: '2027-03-31T23:59:59+02:00',
        primero: EL_PRIMERO,
        ultimo: EL_ULTIMO,
        altas: 2944,
        sumaCuotas: '3120.55',
        sumaImportes: '34326.05',
        anulaciones: 3,
      },
    },
    {
      nombre: 'la hora',
      tipo: 'otro',
      datos: { que: 'ninguno' },
      otros: 'La hora del ordenador iba 2 minutos adelantada',
    },
  ];

  for (const v of variantes) {
    it(`${v.nombre}: firmado, cumple el esquema y libxml2 lo deja igual`, async () => {
      const { firmante, pem } = await unFirmante();
      const e = await elRegistroDeEvento({
        sistema: SISTEMA,
        obligado: EMISOR,
        tipo: v.tipo,
        datos: v.datos,
        otros: v.otros,
        anterior: { tipo: '10', generadoEn: '2027-01-14T15:58:00+01:00', huella: 'E'.repeat(64) },
        generadoEn: '2027-01-14T21:58:00+01:00',
      });
      expect(await canonicoSegunLibxml2(e.xml)).toBe(e.xml);
      const firmado = await firmarRegistro(e.xml, {
        firmante,
        cuando: '2027-01-14T21:58:00+01:00',
        id: 'evento',
      });
      // La firma va dentro de Evento (apartado 6 de la especificación de firma).
      expect(firmado.endsWith('</ds:Signature></sf:Evento></sf:RegistroEvento>')).toBe(true);
      expect(await cumpleElEsquema(firmado, 'EventosSIF.xsd')).toEqual([]);
      expect((await comprobarLaFirma(firmado)).bien).toBe(true);
      expect(laFirmaSegunXmlCrypto(firmado, pem)).toBe(true);
    });
  }

  it('el primer evento dice que es el primero', async () => {
    const e = await elRegistroDeEvento({
      sistema: SISTEMA,
      obligado: EMISOR,
      tipo: 'empieza_sin_envio',
      datos: { que: 'ninguno' },
      anterior: null,
      generadoEn: '2027-01-01T00:00:00+01:00',
    });
    expect(e.xml).toContain('<sf:PrimerEvento>S</sf:PrimerEvento>');
    expect(e.codigo).toBe('01');
  });
});

describe('cuándo toca cada cosa', () => {
  const arranco = new Date('2027-01-14T08:58:00Z');
  it('el resumen, a las 6 horas del arranque o del último', () => {
    expect(
      tocaElResumen({
        ultimoResumen: null,
        arrancoEn: arranco,
        ahora: new Date('2027-01-14T14:57:59Z'),
      }),
    ).toBe(false);
    expect(
      tocaElResumen({
        ultimoResumen: null,
        arrancoEn: arranco,
        ahora: new Date('2027-01-14T14:58:00Z'),
      }),
    ).toBe(true);
    // Uno de ayer no cuenta: se cuenta desde el arranque.
    expect(
      tocaElResumen({
        ultimoResumen: new Date('2027-01-13T01:14:00Z'),
        arrancoEn: arranco,
        ahora: new Date('2027-01-14T10:00:00Z'),
      }),
    ).toBe(false);
    expect(
      tocaElResumen({
        ultimoResumen: new Date('2027-01-14T14:58:00Z'),
        arrancoEn: arranco,
        ahora: new Date('2027-01-14T20:58:00Z'),
      }),
    ).toBe(true);
  });

  it('la hora: hasta un minuto vale la del ordenador; más, la de Estook y un aviso', () => {
    const ordenador = new Date('2027-01-14T17:04:00Z');
    expect(laHoraQueVale({ delOrdenador: ordenador, desfaseConEstookMs: 59_000 })).toEqual({
      ahora: ordenador,
      desviadaMs: null,
    });
    expect(
      laHoraQueVale({ delOrdenador: ordenador, desfaseConEstookMs: null }).desviadaMs,
    ).toBeNull();
    const desviada = laHoraQueVale({ delOrdenador: ordenador, desfaseConEstookMs: 120_000 });
    expect(desviada.ahora.toISOString()).toBe('2027-01-14T17:02:00.000Z');
    expect(laHoraDesviadaEnTexto(120_000)).toBe('La hora del ordenador iba 2 minutos adelantada');
    expect(laHoraDesviadaEnTexto(-60_500)).toBe('La hora del ordenador iba 1 minuto atrasada');
  });

  it('la fecha y la hora con su huso, en invierno, en verano y en Canarias', () => {
    expect(fechaHoraConHuso(new Date('2027-01-14T20:37:05Z'), 'Europe/Madrid')).toBe(
      '2027-01-14T21:37:05+01:00',
    );
    expect(fechaHoraConHuso(new Date('2027-07-14T20:37:05Z'), 'Europe/Madrid')).toBe(
      '2027-07-14T22:37:05+02:00',
    );
    expect(fechaHoraConHuso(new Date('2027-01-14T20:37:05Z'), 'Atlantic/Canary')).toBe(
      '2027-01-14T20:37:05+00:00',
    );
  });
});

describe('la cadena', () => {
  async function tresSeguidos(): Promise<string[]> {
    const { firmante } = await unFirmante();
    const xmls: string[] = [];
    let anterior = null as null | {
      nif: string;
      numSerie: string;
      fechaExpedicion: string;
      huella: string;
    };
    for (const [i, hora] of ['21:30:00', '21:33:10', '21:37:05'].entries()) {
      const r = await elRegistroDeAlta({
        emisor: EMISOR,
        documento: { ...EL_TICKET, numero: 429 + i },
        fechaExpedicion: fecha('2027-01-14'),
        anterior,
        sistema: SISTEMA,
        generadoEn: `2027-01-14T${hora}+01:00`,
      });
      xmls.push(
        await firmarRegistro(r.xml, {
          firmante,
          cuando: `2027-01-14T${hora}+01:00`,
          id: `f${String(i)}`,
        }),
      );
      anterior = {
        nif: EMISOR.nif,
        numSerie: r.numSerie,
        fechaExpedicion: r.fechaExpedicion,
        huella: r.huella,
      };
    }
    return xmls;
  }

  it('tres tickets seguidos: bien encadenados y firmados', async () => {
    const xmls = await tresSeguidos();
    const como = await comprobarLaCadena(xmls, { conFirmas: true });
    expect(como).toEqual({ registros: 3, firmasMiradas: 3, anomalias: [] });
    expect(leerRegistro(en(xmls, 2)).numSerieAnterior).toBe('T-LUR-2027-000430');
  });

  it('si falta uno del medio, el siguiente no enlaza', async () => {
    const xmls = await tresSeguidos();
    const como = await comprobarLaCadena([en(xmls, 0), en(xmls, 2)], { conFirmas: false });
    expect(como.anomalias.map((a) => a.tipo)).toEqual(['huella_anterior_no_cuadra']);
    expect(como.anomalias[0]?.registro.numSerie).toBe('T-LUR-2027-000431');
  });

  it('un importe cambiado a mano: la huella no sale y la firma no cuadra', async () => {
    const xmls = await tresSeguidos();
    xmls[1] = en(xmls, 1).replace('<sum1:ImporteTotal>17.10<', '<sum1:ImporteTotal>7.10<');
    const como = await comprobarLaCadena(xmls, { conFirmas: true });
    expect(como.anomalias.map((a) => a.tipo).sort()).toEqual(['firma', 'huella']);
  });

  it('antes del siguiente: bien, o la hora del último va por delante', async () => {
    const xmls = await tresSeguidos();
    expect(await antesDelSiguiente(en(xmls, 2), new Date('2027-01-14T20:38:00Z'))).toBeNull();
    expect(await antesDelSiguiente(null, new Date('2027-01-14T20:38:00Z'))).toBeNull();
    const futuro = await antesDelSiguiente(en(xmls, 2), new Date('2027-01-14T20:30:00Z'));
    expect(futuro?.tipo).toBe('fecha_en_el_futuro');
  });
});

describe('el QR de sin envío', () => {
  it('lleva al cotejo de facturas no verificables, con la serie codificada', () => {
    expect(
      elQrSinEnvio({
        entorno: 'real',
        nif: 'B12345674',
        numSerie: 'T-LUR-2027-000431',
        fechaExpedicion: '14-01-2027',
        importeTotal: '17.10',
      }),
    ).toBe(
      'https://www2.agenciatributaria.gob.es/wlpl/TIKE-CONT/ValidarQRNoVerifactu?nif=B12345674&numserie=T-LUR-2027-000431&fecha=14-01-2027&importe=17.10',
    );
    expect(
      elQrSinEnvio({
        entorno: 'pruebas',
        nif: '89890001K',
        numSerie: '12345678&G33',
        fechaExpedicion: '01-01-2024',
        importeTotal: '241.40',
      }),
    ).toBe(
      'https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQRNoVerifactu?nif=89890001K&numserie=12345678%26G33&fecha=01-01-2024&importe=241.40',
    );
  });
});

describe('el ticket de verdad sin internet (0159)', () => {
  const COBRO = {
    lineas: [
      { cantidad: 2, nombre: 'Txakoli', importeCentimos: 900 },
      { cantidad: 1, nombre: 'Gilda', importeCentimos: 810 },
      // Un plato de un menú sin suplemento: va dentro de su menú, no en el ticket.
      { cantidad: 1, nombre: 'Postre del menú', importeCentimos: 0 },
    ],
    totalCentimos: 1710,
    impuesto: { regimen: 'iva' as const, tipo: 0.1 },
  };

  it('la serie de la caja: la del local con «-C» delante del año, y solo esa', () => {
    expect(laSerieSinInternet('T-LUR', fecha('2027-12-31'))).toBe('T-LUR-C-2027-');
    expect(laSerieSinInternet('T-LUR', fecha('2028-01-01'))).toBe('T-LUR-C-2028-');
    expect(esSerieSinInternet('T-LUR-C-2027-')).toBe(true);
    expect(esSerieSinInternet('T-LUR-2027-')).toBe(false);
    expect(esSerieSinInternet('T-LUR-C-2027')).toBe(false);
  });

  it('el mismo documento que haría Estook: las líneas con precio, el impuesto y el desglose', () => {
    const t = elTicketDeLaCaja({
      ...COBRO,
      serie: 'T-LUR-C-2027-',
      numero: 12,
      fecha: fecha('2027-01-14'),
    });
    expect(t?.lineas).toEqual([
      { nombre: 'Txakoli', cantidad: 2, importe: 900, regimen: 'iva', tipo: 0.1 },
      { nombre: 'Gilda', cantidad: 1, importe: 810, regimen: 'iva', tipo: 0.1 },
    ]);
    expect(t?.documento).toEqual({
      tipo: 'F2',
      serie: 'T-LUR-C-2027-',
      numero: 12,
      fechaOperacion: '2027-01-14',
      descripcion: 'Servicio de restauración',
      desglose: {
        lineas: [{ regimen: 'iva', tipo: 0.1, base: 1555, cuota: 155, total: 1710 }],
        base: 1555,
        cuota: 155,
        total: 1710,
      },
    });
  });

  it('lo que no se puede emitir tal cual no se firma: sale el justificante', () => {
    const base = { serie: 'T-LUR-C-2027-', numero: 1, fecha: fecha('2027-01-14') };
    // No cuadra al céntimo con lo cobrado.
    expect(elTicketDeLaCaja({ ...COBRO, ...base, totalCentimos: 1711 })).toBeNull();
    // Sin nada con precio.
    expect(elTicketDeLaCaja({ ...COBRO, ...base, lineas: [], totalCentimos: 0 })).toBeNull();
    // Un ticket no pasa de 3.000 €.
    expect(
      elTicketDeLaCaja({
        ...COBRO,
        ...base,
        lineas: [{ cantidad: 1, nombre: 'Banquete', importeCentimos: 300_100 }],
        totalCentimos: 300_100,
      }),
    ).toBeNull();
  });

  it('su registro, firmado, cumple el esquema de la AEAT y la firma vale para otra biblioteca', async () => {
    const t = elTicketDeLaCaja({
      ...COBRO,
      serie: 'T-LUR-C-2027-',
      numero: 12,
      fecha: fecha('2027-01-14'),
    });
    if (t === null) throw new Error('Tenía que salir.');
    const { firmante, pem } = await unFirmante();
    const r = await elRegistroDeAlta({
      emisor: EMISOR,
      documento: t.documento,
      fechaExpedicion: fecha('2027-01-14'),
      anterior: {
        nif: EMISOR.nif,
        numSerie: 'T-LUR-2027-000431',
        fechaExpedicion: '14-01-2027',
        huella: 'A'.repeat(64),
      },
      sistema: SISTEMA,
      generadoEn: '2027-01-14T22:05:00+01:00',
    });
    expect(r.numSerie).toBe('T-LUR-C-2027-000012');
    const firmado = await firmarRegistro(r.xml, {
      firmante,
      cuando: '2027-01-14T22:05:00+01:00',
      id: 'estook-prueba-2',
    });
    expect(await cumpleElEsquema(firmado, 'SuministroInformacion.xsd')).toEqual([]);
    expect(await canonicoSegunLibxml2(r.xml)).toBe(r.xml);
    expect((await comprobarLaFirma(firmado)).bien).toBe(true);
    expect(laFirmaSegunXmlCrypto(firmado, pem)).toBe(true);
    expect(leerRegistro(firmado)).toEqual(
      expect.objectContaining({
        numSerie: 'T-LUR-C-2027-000012',
        numSerieAnterior: 'T-LUR-2027-000431',
        tipoFactura: 'F2',
        cuotaTotal: '1.55',
        importeTotal: '17.10',
      }),
    );
  });

  it('su papel: el número de la caja, el QR de cotejo, sin «VERI*FACTU», y el cajón si toca', () => {
    const t = elTicketDeLaCaja({
      ...COBRO,
      serie: 'T-LUR-C-2027-',
      numero: 12,
      fecha: fecha('2027-01-14'),
    });
    if (t === null) throw new Error('Tenía que salir.');
    const qr = elQrSinEnvio({
      entorno: 'real',
      nif: EMISOR.nif,
      numSerie: 'T-LUR-C-2027-000012',
      fechaExpedicion: '14-01-2027',
      importeTotal: '17.10',
    });
    const papel = elTicketDeLaCajaEnPapel({
      empresa: {
        local: 'Taberna Lur',
        nombre: 'Taberna Lur SL',
        nif: EMISOR.nif,
        domicilio: 'Mayor 3, Logroño',
      },
      ticket: t,
      cuando: '14/01/2027 22:05',
      donde: 'Mesa 4 · Saioa',
      qr,
      pruebas: false,
      copia: false,
      abreElCajon: true,
    });
    const texto = JSON.stringify(papel);
    expect(papel.piezas[0]).toEqual({ tipo: 'cajon' });
    expect(texto).toContain('T-LUR-C-2027-000012');
    expect(texto).toContain(qr);
    expect(texto).not.toContain('VERI*FACTU');
    expect(texto).not.toContain('Postre del menú');
    expect(texto).toContain('IVA 10 %');
    const sinCajon = elTicketDeLaCajaEnPapel({
      empresa: {
        local: 'Taberna Lur',
        nombre: 'Taberna Lur SL',
        nif: EMISOR.nif,
        domicilio: 'Mayor 3, Logroño',
      },
      ticket: t,
      cuando: '14/01/2027 22:05',
      donde: null,
      qr,
      pruebas: false,
      copia: true,
    });
    expect(sinCajon.piezas.some((p) => p.tipo === 'cajon')).toBe(false);
    expect(JSON.stringify(sinCajon)).toContain('COPIA');
  });
});
