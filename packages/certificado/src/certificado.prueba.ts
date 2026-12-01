import forge from 'node-forge';
import { describe, expect, it } from 'vitest';
import {
  ElFicheroNoVale,
  abrirElFichero,
  diasQueLeQuedan,
  elNifDentro,
  leerCertificado,
  loQueNoCuadra,
} from './leer.ts';
import { laPreguntaOcsp, leerLaRespuestaOcsp } from './ocsp.ts';

/**
 * **El certificado del restaurante** (T6 · 3): los certificados de esta prueba los hace Estook
 * aquí mismo, con una «FNMT de mentira», para probar sin el de nadie: uno de representante de una
 * sociedad, uno de persona física, uno de otra persona, uno sin la marca de cualificado, uno
 * autofirmado y uno caducado. Y respuestas OCSP buenas, revocadas, viejas y falsas.
 */

const { Class, Type } = forge.asn1;
const AHORA = new Date('2026-11-30T17:05:00Z');

async function unaClave(): Promise<forge.pki.rsa.KeyPair> {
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
  const binario = (b: ArrayBuffer): string => String.fromCharCode(...new Uint8Array(b));
  return {
    privateKey: forge.pki.privateKeyFromAsn1(
      forge.asn1.fromDer(binario(await crypto.subtle.exportKey('pkcs8', par.privateKey))),
    ),
    publicKey: forge.pki.publicKeyFromAsn1(
      forge.asn1.fromDer(binario(await crypto.subtle.exportKey('spki', par.publicKey))),
    ),
  };
}

/** La declaración de cualificado (qcStatements con QcCompliance), como la llevan los de la FNMT. */
const QC_STATEMENTS = forge.asn1
  .toDer(
    forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
      forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
        forge.asn1.create(
          Class.UNIVERSAL,
          Type.OID,
          false,
          forge.asn1.oidToDer('0.4.0.1862.1.1').getBytes(),
        ),
      ]),
    ]),
  )
  .getBytes();

const LA_FNMT_DE_MENTIRA = [
  { shortName: 'C', value: 'ES' },
  { shortName: 'O', value: 'FNMT-RCM' },
  { shortName: 'OU', value: 'Ceres' },
  { shortName: 'CN', value: 'AC Representación' },
];

interface Ac {
  readonly claves: forge.pki.rsa.KeyPair;
  readonly certificado: forge.pki.Certificate;
}

async function laAc(): Promise<Ac> {
  const claves = await unaClave();
  const c = forge.pki.createCertificate();
  c.publicKey = claves.publicKey;
  c.serialNumber = '01';
  c.validity.notBefore = new Date('2020-01-01T00:00:00Z');
  c.validity.notAfter = new Date('2035-01-01T00:00:00Z');
  c.setSubject(LA_FNMT_DE_MENTIRA);
  c.setIssuer(LA_FNMT_DE_MENTIRA);
  c.setExtensions([
    { name: 'basicConstraints', cA: true },
    { name: 'keyUsage', keyCertSign: true, cRLSign: true },
  ]);
  c.sign(claves.privateKey, forge.md.sha256.create());
  return { claves, certificado: c };
}

interface Opciones {
  readonly titular: readonly forge.pki.CertificateField[];
  readonly cualificado?: boolean;
  readonly desde?: Date;
  readonly hasta?: Date;
  readonly serie?: string;
}

async function unCertificado(
  ac: Ac,
  o: Opciones,
): Promise<{ claves: forge.pki.rsa.KeyPair; certificado: forge.pki.Certificate }> {
  const claves = await unaClave();
  const c = forge.pki.createCertificate();
  c.publicKey = claves.publicKey;
  c.serialNumber = o.serie ?? '3c37fcd71dbd4aca625e7a7e8fcd85c1';
  c.validity.notBefore = o.desde ?? new Date('2026-10-12T00:00:00Z');
  c.validity.notAfter = o.hasta ?? new Date('2028-10-12T00:00:00Z');
  c.setSubject([...o.titular]);
  c.setIssuer(LA_FNMT_DE_MENTIRA);
  c.setExtensions([
    { name: 'keyUsage', digitalSignature: true, nonRepudiation: true, keyEncipherment: true },
    {
      name: 'authorityInfoAccess',
      // forge no escribe esta extensión por nombre: se pone en bruto.
      id: '1.3.6.1.5.5.7.1.1',
      value: forge.asn1
        .toDer(
          forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
            forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
              forge.asn1.create(
                Class.UNIVERSAL,
                Type.OID,
                false,
                forge.asn1.oidToDer('1.3.6.1.5.5.7.48.1').getBytes(),
              ),
              forge.asn1.create(
                Class.CONTEXT_SPECIFIC,
                6,
                false,
                'http://ocsp.fnmt-de-mentira.es/ocsp',
              ),
            ]),
          ]),
        )
        .getBytes(),
    },
    ...(o.cualificado === false ? [] : [{ id: '1.3.6.1.5.5.7.1.3', value: QC_STATEMENTS }]),
  ]);
  c.sign(ac.claves.privateKey, forge.md.sha256.create());
  return { claves, certificado: c };
}

const DE_LA_SOCIEDAD: forge.pki.CertificateField[] = [
  { shortName: 'C', value: 'ES' },
  { type: '2.5.4.97', value: 'VATES-B12345674' },
  { shortName: 'O', value: 'TABERNA LUR SL' },
  { type: '2.5.4.5', value: 'IDCES-12345678Z' },
  { shortName: 'CN', value: '12345678Z ANE ETXEBERRIA (R: B12345674)' },
];
const DE_ANE: forge.pki.CertificateField[] = [
  { shortName: 'C', value: 'ES' },
  { type: '2.5.4.5', value: 'IDCES-12345678Z' },
  { shortName: 'CN', value: 'ETXEBERRIA GOÑI ANE - 12345678Z' },
];

function elFichero(
  claves: forge.pki.rsa.KeyPair,
  cadena: forge.pki.Certificate[],
  contrasena: string,
  algoritmo: '3des' | 'aes256',
): Uint8Array {
  const asn1 = forge.pkcs12.toPkcs12Asn1(claves.privateKey, cadena, contrasena, {
    algorithm: algoritmo,
  });
  return Uint8Array.from(forge.asn1.toDer(asn1).getBytes(), (ch) => ch.charCodeAt(0));
}

const derDe = (c: forge.pki.Certificate): Uint8Array =>
  Uint8Array.from(forge.asn1.toDer(forge.pki.certificateToAsn1(c)).getBytes(), (ch) =>
    ch.charCodeAt(0),
  );

describe('abrir el fichero del certificado', () => {
  it('el de representante de la sociedad, con 3DES (el de siempre) y con AES', async () => {
    const ac = await laAc();
    const { claves, certificado } = await unCertificado(ac, { titular: DE_LA_SOCIEDAD });
    for (const algoritmo of ['3des', 'aes256'] as const) {
      const abierto = abrirElFichero(
        elFichero(claves, [certificado, ac.certificado], 'Lur-2026', algoritmo),
        'Lur-2026',
      );
      expect(abierto.certificado.nifDeLaEntidad).toBe('B12345674');
      expect(abierto.certificado.nifDeLaPersona).toBe('12345678Z');
      expect(abierto.certificado.cualificado).toBe(true);
      expect(abierto.certificado.autofirmado).toBe(false);
      expect(abierto.certificado.nombreDelEmisor).toBe('AC Representación');
      expect(abierto.certificado.emisor).toBe('CN=AC Representación,OU=Ceres,O=FNMT-RCM,C=ES');
      expect(abierto.certificado.numeroDeSerie).toBe(
        BigInt('0x3c37fcd71dbd4aca625e7a7e8fcd85c1').toString(),
      );
      expect(abierto.certificado.ocsp).toBe('http://ocsp.fnmt-de-mentira.es/ocsp');
      expect(abierto.cadena).toHaveLength(1);
      // La clave sale en PKCS#8 y crypto.subtle la acepta para firmar.
      const clave = await crypto.subtle.importKey(
        'pkcs8',
        abierto.clavePkcs8.slice(),
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['sign'],
      );
      expect(clave.extractable).toBe(false);
      expect(
        loQueNoCuadra(abierto.certificado, { nifDeLaEmpresa: 'B12345674', ahora: AHORA }),
      ).toEqual([]);
    }
  });

  it('con la contraseña mal, lo dice así', async () => {
    const ac = await laAc();
    const { claves, certificado } = await unCertificado(ac, { titular: DE_LA_SOCIEDAD });
    const fichero = elFichero(claves, [certificado], 'Lur-2026', '3des');
    expect(() => abrirElFichero(fichero, 'otra')).toThrow(ElFicheroNoVale);
    try {
      abrirElFichero(fichero, 'otra');
    } catch (e) {
      expect((e as ElFicheroNoVale).porque).toBe('contrasena');
    }
  });

  it('un fichero que no es un certificado', () => {
    expect(() => abrirElFichero(new Uint8Array([1, 2, 3, 4]), 'x')).toThrow(ElFicheroNoVale);
  });
});

describe('las cuatro comprobaciones de la maqueta', () => {
  it('el de persona física de Ane no vale para Taberna Lur SL', async () => {
    const ac = await laAc();
    const { certificado } = await unCertificado(ac, { titular: DE_ANE });
    const leido = leerCertificado(derDe(certificado));
    expect(loQueNoCuadra(leido, { nifDeLaEmpresa: 'B12345674', ahora: AHORA })).toEqual([
      { que: 'otro_titular', nifDelCertificado: '12345678Z' },
    ]);
    // Pero sí para Ane si fuera autónoma.
    expect(loQueNoCuadra(leido, { nifDeLaEmpresa: '12345678Z', ahora: AHORA })).toEqual([]);
  });

  it('sin la marca de cualificado no vale', async () => {
    const ac = await laAc();
    const { certificado } = await unCertificado(ac, {
      titular: DE_LA_SOCIEDAD,
      cualificado: false,
    });
    expect(
      loQueNoCuadra(leerCertificado(derDe(certificado)), {
        nifDeLaEmpresa: 'B12345674',
        ahora: AHORA,
      }),
    ).toEqual([{ que: 'no_cualificado' }]);
  });

  it('uno autofirmado, como el de Windows del 5-nov, se dice que es autofirmado', async () => {
    const claves = await unaClave();
    const c = forge.pki.createCertificate();
    c.publicKey = claves.publicKey;
    c.serialNumber = '05';
    c.validity.notBefore = new Date('2026-01-01T00:00:00Z');
    c.validity.notAfter = new Date('2027-01-01T00:00:00Z');
    const nombre = [{ shortName: 'CN', value: '6f1c2e9a-0b7d-4c3e-8f5a-1b2c3d4e5f60' }];
    c.setSubject(nombre);
    c.setIssuer(nombre);
    c.sign(claves.privateKey, forge.md.sha256.create());
    const leido = leerCertificado(derDe(c));
    expect(leido.autofirmado).toBe(true);
    expect(
      loQueNoCuadra(leido, { nifDeLaEmpresa: 'B12345674', ahora: AHORA }).map((p) => p.que),
    ).toEqual(['otro_titular', 'autofirmado']);
  });

  it('caducado, y los días que le quedan para los avisos', async () => {
    const ac = await laAc();
    const { certificado } = await unCertificado(ac, {
      titular: DE_LA_SOCIEDAD,
      desde: new Date('2024-05-03T00:00:00Z'),
      hasta: new Date('2026-05-03T00:00:00Z'),
    });
    const leido = leerCertificado(derDe(certificado));
    expect(loQueNoCuadra(leido, { nifDeLaEmpresa: 'B12345674', ahora: AHORA })).toEqual([
      { que: 'caducado', hasta: new Date('2026-05-03T00:00:00Z') },
    ]);
    const bueno = leerCertificado(
      derDe((await unCertificado(ac, { titular: DE_LA_SOCIEDAD })).certificado),
    );
    expect(diasQueLeQuedan(bueno, new Date('2028-09-12T00:00:00Z'))).toBe(30);
    expect(diasQueLeQuedan(bueno, new Date('2028-10-11T00:00:00Z'))).toBe(1);
  });

  it('el NIF dentro de los atributos, con sus prefijos', () => {
    expect(elNifDentro('VATES-B12345674')).toBe('B12345674');
    expect(elNifDentro('IDCES-12345678Z')).toBe('12345678Z');
    expect(elNifDentro('12345678z')).toBe('12345678Z');
    expect(elNifDentro('PASES-AB123')).toBeNull();
    expect(elNifDentro(null)).toBeNull();
  });
});

/** Una respuesta OCSP como la de la FNMT, firmada por quien se diga. */
function unaRespuestaOcsp(
  pregunta: Uint8Array,
  o: {
    readonly estado: 'bueno' | 'revocado';
    readonly cuando: Date;
    readonly firmante: forge.pki.rsa.PrivateKey;
    readonly emisorDelFirmante: forge.pki.Certificate;
    readonly certificadosDentro?: forge.pki.Certificate[];
  },
): Uint8Array {
  const peticion = forge.asn1.fromDer(String.fromCharCode(...pregunta));
  const certId = (
    ((peticion.value as forge.asn1.Asn1[])[0]?.value as forge.asn1.Asn1[])[0]
      ?.value as forge.asn1.Asn1[]
  )[0]?.value as forge.asn1.Asn1[];
  const tiempo = (d: Date): forge.asn1.Asn1 =>
    forge.asn1.create(
      Class.UNIVERSAL,
      Type.GENERALIZEDTIME,
      false,
      forge.asn1.dateToGeneralizedTime(d),
    );
  const estado =
    o.estado === 'bueno'
      ? forge.asn1.create(Class.CONTEXT_SPECIFIC, 0, false, '')
      : forge.asn1.create(Class.CONTEXT_SPECIFIC, 1, true, [
          tiempo(new Date('2026-11-20T10:00:00Z')),
        ]);
  const datos = forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
    forge.asn1.create(Class.CONTEXT_SPECIFIC, 1, true, [
      forge.pki.distinguishedNameToAsn1(o.emisorDelFirmante.subject),
    ]),
    tiempo(o.cuando),
    forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
      forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
        certId[0] as forge.asn1.Asn1,
        estado,
        tiempo(o.cuando),
      ]),
    ]),
  ]);
  const md = forge.md.sha256.create();
  md.update(forge.asn1.toDer(datos).getBytes());
  const firma = o.firmante.sign(md);
  const basica = forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
    datos,
    forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
      forge.asn1.create(
        Class.UNIVERSAL,
        Type.OID,
        false,
        forge.asn1.oidToDer('1.2.840.113549.1.1.11').getBytes(),
      ),
      forge.asn1.create(Class.UNIVERSAL, Type.NULL, false, ''),
    ]),
    forge.asn1.create(Class.UNIVERSAL, Type.BITSTRING, false, `\u0000${firma}`),
    ...(o.certificadosDentro === undefined
      ? []
      : [
          forge.asn1.create(Class.CONTEXT_SPECIFIC, 0, true, [
            forge.asn1.create(
              Class.UNIVERSAL,
              Type.SEQUENCE,
              true,
              o.certificadosDentro.map((c) => forge.pki.certificateToAsn1(c)),
            ),
          ]),
        ]),
  ]);
  const respuesta = forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
    forge.asn1.create(Class.UNIVERSAL, Type.ENUMERATED, false, '\u0000'),
    forge.asn1.create(Class.CONTEXT_SPECIFIC, 0, true, [
      forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
        forge.asn1.create(
          Class.UNIVERSAL,
          Type.OID,
          false,
          forge.asn1.oidToDer('1.3.6.1.5.5.7.48.1.1').getBytes(),
        ),
        forge.asn1.create(
          Class.UNIVERSAL,
          Type.OCTETSTRING,
          false,
          forge.asn1.toDer(basica).getBytes(),
        ),
      ]),
    ]),
  ]);
  return Uint8Array.from(forge.asn1.toDer(respuesta).getBytes(), (ch) => ch.charCodeAt(0));
}

describe('¿está revocado? (OCSP)', () => {
  it('bueno, firmado por el emisor', async () => {
    const ac = await laAc();
    const { certificado } = await unCertificado(ac, { titular: DE_LA_SOCIEDAD });
    const pregunta = laPreguntaOcsp(derDe(certificado), derDe(ac.certificado));
    const respuesta = unaRespuestaOcsp(pregunta, {
      estado: 'bueno',
      cuando: new Date('2026-11-30T17:00:00Z'),
      firmante: ac.claves.privateKey,
      emisorDelFirmante: ac.certificado,
    });
    expect(
      leerLaRespuestaOcsp(respuesta, {
        certificado: derDe(certificado),
        emisor: derDe(ac.certificado),
        ahora: AHORA,
      }),
    ).toEqual({ estado: 'bueno', comprobadoEn: AHORA });
  });

  it('revocado, con su fecha', async () => {
    const ac = await laAc();
    const { certificado } = await unCertificado(ac, { titular: DE_LA_SOCIEDAD });
    const pregunta = laPreguntaOcsp(derDe(certificado), derDe(ac.certificado));
    const respuesta = unaRespuestaOcsp(pregunta, {
      estado: 'revocado',
      cuando: new Date('2026-11-30T17:00:00Z'),
      firmante: ac.claves.privateKey,
      emisorDelFirmante: ac.certificado,
    });
    expect(
      leerLaRespuestaOcsp(respuesta, {
        certificado: derDe(certificado),
        emisor: derDe(ac.certificado),
        ahora: AHORA,
      }),
    ).toEqual({ estado: 'revocado', desde: new Date('2026-11-20T10:00:00Z') });
  });

  it('una respuesta firmada por otro no vale, aunque diga «bueno»', async () => {
    const ac = await laAc();
    const intruso = await unaClave();
    const { certificado } = await unCertificado(ac, { titular: DE_LA_SOCIEDAD });
    const pregunta = laPreguntaOcsp(derDe(certificado), derDe(ac.certificado));
    const respuesta = unaRespuestaOcsp(pregunta, {
      estado: 'bueno',
      cuando: new Date('2026-11-30T17:00:00Z'),
      firmante: intruso.privateKey,
      emisorDelFirmante: ac.certificado,
    });
    const leida = leerLaRespuestaOcsp(respuesta, {
      certificado: derDe(certificado),
      emisor: derDe(ac.certificado),
      ahora: AHORA,
    });
    expect(leida.estado).toBe('no_vale');
  });

  it('un respondedor con permiso del emisor sí vale; uno sin permiso, no', async () => {
    const ac = await laAc();
    const { certificado } = await unCertificado(ac, { titular: DE_LA_SOCIEDAD });
    const respondedor = await unaClave();
    const delegado = forge.pki.createCertificate();
    delegado.publicKey = respondedor.publicKey;
    delegado.serialNumber = '0a';
    delegado.validity.notBefore = new Date('2026-01-01T00:00:00Z');
    delegado.validity.notAfter = new Date('2027-01-01T00:00:00Z');
    delegado.setSubject([{ shortName: 'CN', value: 'Servidor OCSP de pruebas' }]);
    delegado.setIssuer(LA_FNMT_DE_MENTIRA);
    // forge no conoce el nombre «OCSPSigning»: se pone por su OID.
    delegado.setExtensions([{ name: 'extKeyUsage', '1.3.6.1.5.5.7.3.9': true }]);
    delegado.sign(ac.claves.privateKey, forge.md.sha256.create());
    const pregunta = laPreguntaOcsp(derDe(certificado), derDe(ac.certificado));
    const conPermiso = unaRespuestaOcsp(pregunta, {
      estado: 'bueno',
      cuando: new Date('2026-11-30T17:00:00Z'),
      firmante: respondedor.privateKey,
      emisorDelFirmante: delegado,
      certificadosDentro: [delegado],
    });
    expect(
      leerLaRespuestaOcsp(conPermiso, {
        certificado: derDe(certificado),
        emisor: derDe(ac.certificado),
        ahora: AHORA,
      }),
    ).toEqual({ estado: 'bueno', comprobadoEn: AHORA });

    const sinPermiso = forge.pki.createCertificate();
    sinPermiso.publicKey = respondedor.publicKey;
    sinPermiso.serialNumber = '0b';
    sinPermiso.validity.notBefore = new Date('2026-01-01T00:00:00Z');
    sinPermiso.validity.notAfter = new Date('2027-01-01T00:00:00Z');
    sinPermiso.setSubject([{ shortName: 'CN', value: 'Cualquiera' }]);
    sinPermiso.setIssuer(LA_FNMT_DE_MENTIRA);
    sinPermiso.sign(ac.claves.privateKey, forge.md.sha256.create());
    const sinElPermiso = unaRespuestaOcsp(pregunta, {
      estado: 'bueno',
      cuando: new Date('2026-11-30T17:00:00Z'),
      firmante: respondedor.privateKey,
      emisorDelFirmante: sinPermiso,
      certificadosDentro: [sinPermiso],
    });
    expect(
      leerLaRespuestaOcsp(sinElPermiso, {
        certificado: derDe(certificado),
        emisor: derDe(ac.certificado),
        ahora: AHORA,
      }).estado,
    ).toBe('no_vale');
  });

  it('una respuesta de hace dos semanas no vale', async () => {
    const ac = await laAc();
    const { certificado } = await unCertificado(ac, { titular: DE_LA_SOCIEDAD });
    const pregunta = laPreguntaOcsp(derDe(certificado), derDe(ac.certificado));
    const vieja = unaRespuestaOcsp(pregunta, {
      estado: 'bueno',
      cuando: new Date('2026-11-16T17:00:00Z'),
      firmante: ac.claves.privateKey,
      emisorDelFirmante: ac.certificado,
    });
    expect(
      leerLaRespuestaOcsp(vieja, {
        certificado: derDe(certificado),
        emisor: derDe(ac.certificado),
        ahora: AHORA,
      }),
    ).toEqual({ estado: 'no_vale', porque: 'La respuesta es demasiado vieja.' });
  });

  it('una respuesta de otro certificado no vale', async () => {
    const ac = await laAc();
    const { certificado } = await unCertificado(ac, { titular: DE_LA_SOCIEDAD });
    const { certificado: otro } = await unCertificado(ac, { titular: DE_ANE, serie: '77' });
    const preguntaDelOtro = laPreguntaOcsp(derDe(otro), derDe(ac.certificado));
    const respuesta = unaRespuestaOcsp(preguntaDelOtro, {
      estado: 'bueno',
      cuando: new Date('2026-11-30T17:00:00Z'),
      firmante: ac.claves.privateKey,
      emisorDelFirmante: ac.certificado,
    });
    expect(
      leerLaRespuestaOcsp(respuesta, {
        certificado: derDe(certificado),
        emisor: derDe(ac.certificado),
        ahora: AHORA,
      }).estado,
    ).toBe('no_vale');
  });
});
