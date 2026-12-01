/**
 * **¿Está revocado?** Se le pregunta al emisor por OCSP (RFC 6960), como hace la FNMT
 * (`http://ocspusu.cert.fnmt.es/...`, en el propio certificado).
 *
 * La especificación de firma de la AEAT (v0.1.5, apartado 3) pide un certificado «no revocado» en
 * la fecha del registro. La caja pregunta al ponerlo, al arrancar y cada día; sin internet, en
 * cuanto vuelve, y lo apunta. Aquí solo se arma la pregunta y se lee la respuesta **comprobando su
 * firma**: una respuesta que no firmó el emisor (o alguien a quien el emisor dio permiso) no vale,
 * para que nadie en la red pueda hacer pasar por bueno un certificado revocado. La llamada la hace
 * la caja.
 */

import forge from 'node-forge';
import { aBinario, deBinario } from './leer.ts';

const OID_SHA1 = '1.3.14.3.2.26';
const OID_RESPUESTA_BASICA = '1.3.6.1.5.5.7.48.1.1';
const OID_FIRMA_OCSP = '1.3.6.1.5.5.7.3.9';
const { Class, Type } = forge.asn1;

type Asn1 = forge.asn1.Asn1;

/**
 * `fromDer` sin descodificar las cadenas de bits: forge lo admite, aunque sus tipos solo hablen de
 * `strict`. Así la clave del emisor y la firma llegan tal cual.
 */
const leerDer = forge.asn1.fromDer as unknown as (
  bytes: string,
  opciones: { readonly decodeBitStrings: boolean },
) => Asn1;

const hijos = (a: Asn1 | undefined): Asn1[] => (Array.isArray(a?.value) ? a.value : []);

/** El número de la etiqueta, para las de contexto ([0], [1]…). */
const etiqueta = (a: Asn1): number => a.type;

/** Los campos de `tbsCertificate`: con la versión explícita delante o sin ella. */
function camposDelTbs(der: Uint8Array): Asn1[] {
  const tbs = hijos(leerDer(aBinario(der), { decodeBitStrings: false }))[0];
  const campos = hijos(tbs);
  return campos[0]?.tagClass === Class.CONTEXT_SPECIFIC ? campos.slice(1) : campos;
}

function sha1(binario: string): string {
  const md = forge.md.sha1.create();
  md.update(binario);
  return md.digest().getBytes();
}

/** El identificador del certificado por el que se pregunta (`CertID`, con SHA-1, como todos). */
function elCertId(certificado: Uint8Array, emisor: Uint8Array): Asn1 {
  const campos = camposDelTbs(certificado);
  const serie = campos[0];
  const nombreDelEmisor = campos[2];
  const claveDelEmisor = hijos(camposDelTbs(emisor)[5])[1];
  if (serie === undefined || nombreDelEmisor === undefined || claveDelEmisor === undefined) {
    throw new Error('No se puede leer el certificado para preguntar si está revocado.');
  }
  const bitsDeLaClave = (claveDelEmisor.value as string).slice(1);
  return forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
    forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
      forge.asn1.create(Class.UNIVERSAL, Type.OID, false, forge.asn1.oidToDer(OID_SHA1).getBytes()),
      forge.asn1.create(Class.UNIVERSAL, Type.NULL, false, ''),
    ]),
    forge.asn1.create(
      Class.UNIVERSAL,
      Type.OCTETSTRING,
      false,
      sha1(forge.asn1.toDer(nombreDelEmisor).getBytes()),
    ),
    forge.asn1.create(Class.UNIVERSAL, Type.OCTETSTRING, false, sha1(bitsDeLaClave)),
    forge.asn1.create(Class.UNIVERSAL, Type.INTEGER, false, serie.value),
  ]);
}

/** **La pregunta**: un `OCSPRequest` para mandar por POST con `application/ocsp-request`. */
export function laPreguntaOcsp(certificado: Uint8Array, emisor: Uint8Array): Uint8Array {
  const peticion = forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
    forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
      forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [
        forge.asn1.create(Class.UNIVERSAL, Type.SEQUENCE, true, [elCertId(certificado, emisor)]),
      ]),
    ]),
  ]);
  return deBinario(forge.asn1.toDer(peticion).getBytes());
}

export type LoQueDiceElEmisor =
  | { readonly estado: 'bueno'; readonly comprobadoEn: Date }
  | { readonly estado: 'revocado'; readonly desde: Date }
  | { readonly estado: 'desconocido' }
  | { readonly estado: 'no_vale'; readonly porque: string };

function fechaGeneralizada(a: Asn1 | undefined): Date | null {
  if (a === undefined || typeof a.value !== 'string') return null;
  try {
    return forge.asn1.generalizedTimeToDate(a.value);
  } catch {
    return null;
  }
}

function verificaCon(
  certificado: forge.pki.Certificate,
  datosFirmados: string,
  firma: string,
  algoritmo: string,
): boolean {
  const md =
    algoritmo === forge.pki.oids.sha256WithRSAEncryption
      ? forge.md.sha256.create()
      : algoritmo === forge.pki.oids.sha1WithRSAEncryption
        ? forge.md.sha1.create()
        : algoritmo === forge.pki.oids.sha512WithRSAEncryption
          ? forge.md.sha512.create()
          : null;
  if (md === null) return false;
  md.update(datosFirmados);
  try {
    return (certificado.publicKey as forge.pki.rsa.PublicKey).verify(md.digest().getBytes(), firma);
  } catch {
    return false;
  }
}

/**
 * **Lee la respuesta** y comprueba que la firmó el emisor del certificado o un respondedor al que
 * el emisor dio permiso (con su uso «firma OCSP»), que habla de este certificado y que no es vieja.
 */
export function leerLaRespuestaOcsp(
  respuesta: Uint8Array,
  datos: { readonly certificado: Uint8Array; readonly emisor: Uint8Array; readonly ahora: Date },
): LoQueDiceElEmisor {
  try {
    const raiz = leerDer(aBinario(respuesta), { decodeBitStrings: false });
    const [estado, bytes] = hijos(raiz);
    if (estado === undefined || (estado.value as string).charCodeAt(0) !== 0) {
      return { estado: 'no_vale', porque: 'El emisor no ha contestado bien.' };
    }
    const [tipo, contenido] = hijos(hijos(bytes)[0]);
    if (tipo === undefined || forge.asn1.derToOid(tipo.value as string) !== OID_RESPUESTA_BASICA) {
      return { estado: 'no_vale', porque: 'La respuesta no es de las que se entienden.' };
    }
    const basica = leerDer(contenido?.value as string, { decodeBitStrings: false });
    const [datosDeLaRespuesta, algoritmoDeFirma, firma, certificadosDentro] = hijos(basica);
    if (datosDeLaRespuesta === undefined || algoritmoDeFirma === undefined || firma === undefined) {
      return { estado: 'no_vale', porque: 'A la respuesta le falta una parte.' };
    }
    const algoritmo = forge.asn1.derToOid(hijos(algoritmoDeFirma)[0]?.value as string);
    const datosFirmados = forge.asn1.toDer(datosDeLaRespuesta).getBytes();
    const valorDeLaFirma = (firma.value as string).slice(1);

    const emisor = forge.pki.certificateFromAsn1(forge.asn1.fromDer(aBinario(datos.emisor)));
    // Se vuelven a leer desde su DER: forge necesita la clave pública ya descodificada.
    const candidatos = hijos(hijos(certificadosDentro)[0]).map((c) =>
      forge.pki.certificateFromAsn1(forge.asn1.fromDer(forge.asn1.toDer(c).getBytes())),
    );
    let firmadaBien = verificaCon(emisor, datosFirmados, valorDeLaFirma, algoritmo);
    if (!firmadaBien) {
      firmadaBien = candidatos.some((c) => {
        const eku = c.getExtension('extKeyUsage') as Record<string, unknown> | null;
        const conPermiso = eku !== null && eku[OID_FIRMA_OCSP] === true;
        let delEmisor = false;
        try {
          delEmisor = emisor.verify(c);
        } catch {
          delEmisor = false;
        }
        return conPermiso && delEmisor && verificaCon(c, datosFirmados, valorDeLaFirma, algoritmo);
      });
    }
    if (!firmadaBien) {
      return { estado: 'no_vale', porque: 'La respuesta no la ha firmado el emisor.' };
    }

    const campos = hijos(datosDeLaRespuesta);
    const sinVersion =
      campos[0]?.tagClass === Class.CONTEXT_SPECIFIC && etiqueta(campos[0]) === 0
        ? campos.slice(1)
        : campos;
    const respuestas = hijos(sinVersion[2]);
    const serieQueBusco = camposDelTbs(datos.certificado)[0]?.value as string;
    for (const una of respuestas) {
      const [certId, estadoDelCertificado, desde] = hijos(una);
      if (hijos(certId)[3]?.value !== serieQueBusco) continue;
      const cuando = fechaGeneralizada(desde);
      if (cuando === null || datos.ahora.getTime() - cuando.getTime() > 7 * 86_400_000) {
        return { estado: 'no_vale', porque: 'La respuesta es demasiado vieja.' };
      }
      if (cuando.getTime() - datos.ahora.getTime() > 5 * 60_000) {
        return { estado: 'no_vale', porque: 'La respuesta tiene una fecha por delante.' };
      }
      if (estadoDelCertificado !== undefined && etiqueta(estadoDelCertificado) === 0)
        return { estado: 'bueno', comprobadoEn: datos.ahora };
      if (estadoDelCertificado !== undefined && etiqueta(estadoDelCertificado) === 1) {
        const revocadoEn = fechaGeneralizada(hijos(estadoDelCertificado)[0]);
        return { estado: 'revocado', desde: revocadoEn ?? cuando };
      }
      return { estado: 'desconocido' };
    }
    return { estado: 'no_vale', porque: 'La respuesta habla de otro certificado.' };
  } catch {
    return { estado: 'no_vale', porque: 'La respuesta no se puede leer.' };
  }
}
