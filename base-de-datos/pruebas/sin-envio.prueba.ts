import forge from 'node-forge';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  elRegistroDeAlta,
  elRegistroDeAnulacion,
  elRegistroDeEvento,
  fechaHoraConHuso,
  firmarRegistro,
  tokenDelAparato,
  type DocumentoParaEmitir,
  type ElFirmante,
  type ElSistemaInformatico,
  type FechaOperativa,
} from '@estook/dominio';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **T6 · 3 · Sin envío** (decisión 0158, migración 0146), contra la base, como lo hace la caja que
 * firma con un certificado de prueba hecho aquí:
 *
 *   · sin caja que firme no se elige ni se emite sin envío; con el certificado puesto desde la caja, sí
 *   · el certificado de otra empresa no se pone
 *   · lo que se emite sin envío no va a Verifacti: espera a la caja, y la caja lo firma
 *   · Estook comprueba la firma y la huella y que es ese documento: lo tocado no entra
 *   · la cadena va en orden: lo que no encaja no entra, y repetir lo mismo no hace nada
 *   · queda «Firmado», con su QR de cotejo de facturas no verificables
 *   · los eventos, firmados y en su cadena; anular, firmado por la caja; lo que se le pide a la
 *     caja, con su respuesta
 *   · todo de solo inserción
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const verifacti = verifactiDeMentira();

const ROSA = 'rosa@ejemplo.estook.com';
const NIF = 'B12345674';
const AHORA = new Date(Date.now());

let barCentro: string;
let llaveDeLaCaja: string;
let rosaEnEstook: string;
let firmante: ElFirmante;

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

async function enLaCaja(): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(ROSA, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llaveDeLaCaja);
}

async function unFirmante(): Promise<ElFirmante> {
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
  const binario = (b: ArrayBuffer): string => {
    let s = '';
    for (const x of new Uint8Array(b)) s += String.fromCharCode(x);
    return s;
  };
  const c = forge.pki.createCertificate();
  c.publicKey = forge.pki.publicKeyFromAsn1(
    forge.asn1.fromDer(binario(await crypto.subtle.exportKey('spki', par.publicKey))),
  );
  c.serialNumber = '0a1b2c';
  c.validity.notBefore = new Date(AHORA.getTime() - 86_400_000);
  c.validity.notAfter = new Date(AHORA.getTime() + 700 * 86_400_000);
  c.setSubject([{ shortName: 'CN', value: 'TABERNA LUR SL' }]);
  c.setIssuer([{ shortName: 'CN', value: 'AC de pruebas de Estook' }]);
  c.sign(
    forge.pki.privateKeyFromAsn1(
      forge.asn1.fromDer(binario(await crypto.subtle.exportKey('pkcs8', par.privateKey))),
    ),
    forge.md.sha256.create(),
  );
  return {
    clave: par.privateKey,
    certificado: Uint8Array.from(forge.asn1.toDer(forge.pki.certificateToAsn1(c)).getBytes(), (x) =>
      x.charCodeAt(0),
    ),
    emisor: 'CN=AC de pruebas de Estook',
    numeroDeSerie: BigInt('0x0a1b2c').toString(),
  };
}

interface PorFirmar {
  clase: 'alta' | 'anulacion';
  documentoId: string;
  anulacionId: string | null;
  documento: DocumentoParaEmitir;
  numSerie: string;
  fechaDelAlta: string | null;
}
interface LoQueTiene {
  activa: boolean;
  empresa: { nif: string; nombre: string; entorno: 'pruebas' | 'real'; zonaHoraria: string };
  productor: { nombre: string; nif: string } | null;
  sistema: { nombre: string; id: string; version: string };
  multiplesOT: boolean;
  caja: { numeroInstalacion: string } | null;
  ultimaFirma: { orden: number; huella: string } | null;
  ultimoEvento: { orden: number; huella: string } | null;
  porFirmar: PorFirmar[];
  peticiones: { id: string; clase: string }[];
}

const loQueTiene = async (): Promise<LoQueTiene> =>
  losDatos<LoQueTiene>(
    await api.ejecutar(null, 'lo_que_tiene_que_hacer_la_caja', { llave: llaveDeLaCaja }),
  );

function elSistema(t: LoQueTiene): ElSistemaInformatico {
  if (t.productor === null || t.caja === null) throw new Error('Falta el productor o la caja.');
  return {
    nombreRazon: t.productor.nombre,
    nif: t.productor.nif,
    nombreSistema: t.sistema.nombre,
    id: t.sistema.id,
    version: t.sistema.version,
    numeroInstalacion: t.caja.numeroInstalacion,
    multiplesOT: t.multiplesOT,
  };
}

/** Lo que haría la caja con un alta: escribirla, firmarla y mandar la copia. */
async function firmarYSubir(t: LoQueTiene, p: PorFirmar, orden: number) {
  const generadoEn = fechaHoraConHuso(new Date(Date.now()), t.empresa.zonaHoraria);
  const anterior =
    t.ultimaFirma === null
      ? null
      : { nif: NIF, numSerie: 'X', fechaExpedicion: '01-01-2026', huella: t.ultimaFirma.huella };
  const escrito =
    p.clase === 'alta'
      ? await elRegistroDeAlta({
          emisor: { nif: t.empresa.nif, nombre: t.empresa.nombre },
          documento: p.documento,
          fechaExpedicion: generadoEn.slice(0, 10) as FechaOperativa,
          anterior,
          sistema: elSistema(t),
          generadoEn,
        })
      : await elRegistroDeAnulacion({
          emisor: { nif: t.empresa.nif, nombre: t.empresa.nombre },
          numSerie: p.numSerie,
          fechaExpedicion: p.fechaDelAlta ?? '',
          anterior,
          sistema: elSistema(t),
          generadoEn,
        });
  const xml = await firmarRegistro(escrito.xml, {
    firmante,
    cuando: generadoEn,
    id: `firma-${String(orden)}`,
  });
  return {
    xml,
    huella: escrito.huella,
    subir: (cambios: Record<string, unknown> = {}) =>
      api.ejecutar(null, 'guardar_lo_firmado', {
        llave: llaveDeLaCaja,
        documentoId: p.documentoId,
        ...(p.anulacionId === null ? {} : { anulacionId: p.anulacionId }),
        clase: p.clase,
        orden,
        xml,
        huella: escrito.huella,
        huellaAnterior: t.ultimaFirma?.huella ?? null,
        generadoEn,
        ...cambios,
      }),
  };
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifacti, pdf: pdfDeMentira() });
  barCentro = await base.localPorCodigo('bar-centro');
  firmante = await unFirmante();
  await comoDuena(
    `insert into estook.suscripcion (organizacion_id, estado, de_la_casa)
     select organizacion_id, 'activa', true from estook.local where id = $1
     on conflict (organizacion_id) do update set de_la_casa = true`,
    [barCentro],
  );
  // Una empresa de verdad (no la de pruebas de Verifacti), en el entorno de pruebas.
  const [empresa] = await comoDuena<{ id: string }>(
    `insert into estook.empresa (organizacion_id, nif, nombre, persona, calle, numero, codigo_postal,
                                 municipio, provincia, en_sii, foral, comprobada_en)
     select organizacion_id, $2, 'Taberna Lur SL', 'juridica', 'Calle del Sol', '12', '26001',
            'Logroño', 'La Rioja', false, 'no', now()
       from estook.local where id = $1
     returning id`,
    [barCentro, NIF],
  );
  await comoDuena(`update estook.local set empresa_id = $2 where id = $1`, [
    barCentro,
    empresa?.id,
  ]);
  await comoDuena(
    `update plataforma.productor set nombre = 'Productor de pruebas', nif = '12345678Z'`,
  );
  rosaEnEstook = await api.entrar(ROSA);
  losDatos(
    await api.ejecutar(rosaEnEstook, 'poner_las_series', {
      ticket: 'T-LUR',
      factura: 'F-LUR',
      rectificativa: 'R-LUR',
      otro_programa: false,
    }),
  );
  llaveDeLaCaja = losDatos<{ llave: string }>(
    await api.ejecutar(rosaEnEstook, 'vincular_el_primer_aparato', {
      local_id: barCentro,
      funcion: 'caja',
      nombre: 'Caja de barra',
      cajon_nuevo: 'Caja de barra',
    }),
  ).llave;
  rosaEnEstook = await api.entrar(ROSA);
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('sin envío, de punta a punta contra la base', () => {
  const desde = new Date(AHORA.getTime() - 86_400_000).toISOString();
  const hasta = new Date(AHORA.getTime() + 700 * 86_400_000).toISOString();

  it('sin caja que firme, «sin envío» no se elige', async () => {
    const fallo = await api.ejecutar(rosaEnEstook, 'elegir_la_modalidad', {
      modalidad: 'sin_envio',
    });
    expect(elFallo(fallo)).toBe('faltan_datos');
  });

  it('el certificado de otra empresa no se pone, y fuera de la caja tampoco', async () => {
    const otra = await api.ejecutar(await enLaCaja(), 'poner_el_certificado_de_la_caja', {
      numeroInstalacion: '20261130180500',
      nif: '12345678Z',
      nombre: 'ANE ETXEBERRIA',
      emisor: 'CN=AC de pruebas de Estook',
      numeroDeSerie: '658220',
      desde,
      hasta,
    });
    expect(elFallo(otra)).toBe('faltan_datos');
    const enEstook = await api.ejecutar(rosaEnEstook, 'poner_el_certificado_de_la_caja', {
      numeroInstalacion: '20261130180500',
      nif: NIF,
      nombre: 'TABERNA LUR SL',
      emisor: 'CN=AC de pruebas de Estook',
      numeroDeSerie: '658220',
      desde,
      hasta,
    });
    expect(elFallo(enEstook)).not.toBe('no ha fallado (ok)');
  });

  it('con el certificado puesto desde la caja, se elige y empieza ya (en pruebas)', async () => {
    losDatos(
      await api.ejecutar(await enLaCaja(), 'poner_el_certificado_de_la_caja', {
        numeroInstalacion: '20261130180500',
        nif: NIF,
        nombre: 'TABERNA LUR SL',
        emisor: 'CN=AC de pruebas de Estook',
        numeroDeSerie: '658220',
        desde,
        hasta,
      }),
    );
    losDatos(await api.ejecutar(rosaEnEstook, 'elegir_la_modalidad', { modalidad: 'sin_envio' }));
    const t = await loQueTiene();
    expect(t.activa).toBe(true);
    expect(t.caja?.numeroInstalacion).toBe('20261130180500');
    expect(t.productor).toEqual({ nombre: 'Productor de pruebas', nif: '12345678Z' });
    expect(t.porFirmar).toEqual([]);
  });

  it('un ticket sin envío no va a Verifacti: espera a la caja', async () => {
    const llamadas = verifacti.llamadas.length;
    losDatos(await api.ejecutar(rosaEnEstook, 'imprimir_un_ticket_de_prueba', {}));
    expect(verifacti.llamadas.length).toBe(llamadas);
    const t = await loQueTiene();
    expect(t.porFirmar).toHaveLength(1);
    expect(t.porFirmar[0]?.clase).toBe('alta');
    expect(t.porFirmar[0]?.numSerie).toMatch(/^T-LUR-\d{4}-000001$/);
    const [doc] = await comoDuena<{ modalidad: string }>(
      `select modalidad from facturacion.documento where id = $1`,
      [t.porFirmar[0]?.documentoId],
    );
    expect(doc?.modalidad).toBe('sin_envio');
    const lista = losDatos<{ documentos: { chapa: { texto: string } }[] }>(
      await api.consultar(rosaEnEstook, 'tickets_y_facturas'),
    );
    expect(lista.documentos[0]?.chapa.texto).toBe('Esperando a la caja');
  });

  it('lo tocado o lo que no encaja no entra; lo bueno sí, y repetirlo no hace nada', async () => {
    const t = await loQueTiene();
    const p = t.porFirmar[0];
    if (p === undefined) throw new Error('No hay nada que firmar.');
    const firmado = await firmarYSubir(t, p, 1);

    // Tocado después de firmar.
    const tocado = firmado.xml.replace(/<sum1:ImporteTotal>[^<]*</, '<sum1:ImporteTotal>0.01<');
    expect(elFallo(await firmado.subir({ xml: tocado }))).toBe('faltan_datos');
    // Fuera de su sitio en la cadena.
    expect(elFallo(await firmado.subir({ orden: 2 }))).toBe('faltan_datos');

    expect(losDatos<{ guardado: boolean }>(await firmado.subir())).toEqual({ guardado: true });
    expect(losDatos<{ guardado: boolean }>(await firmado.subir())).toEqual({ guardado: false });

    const [registro] = await comoDuena<{ estado: string; url: string }>(
      `select estado, url from facturacion.registro where documento_id = $1`,
      [p.documentoId],
    );
    expect(registro?.estado).toBe('Firmado');
    expect(registro?.url).toContain(
      'https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQRNoVerifactu?nif=B12345674&numserie=T-LUR-',
    );
    const lista = losDatos<{ documentos: { chapa: { texto: string } }[] }>(
      await api.consultar(rosaEnEstook, 'tickets_y_facturas'),
    );
    expect(lista.documentos[0]?.chapa.texto).toBe('Firmado');
    expect((await loQueTiene()).porFirmar).toEqual([]);
  });

  it('la copia de lo firmado no se puede cambiar ni borrar', async () => {
    await expect(
      comoDuena(`update facturacion.firma set huella = repeat('A', 64)`),
    ).rejects.toThrow();
    await expect(comoDuena(`delete from facturacion.firma`)).rejects.toThrow();
  });

  it('anular: lo firma la caja, encadenado, y el documento queda anulado', async () => {
    const t0 = await loQueTiene();
    const [doc] = await comoDuena<{ id: string }>(
      `select id from facturacion.documento where local_id = $1 and modalidad = 'sin_envio' limit 1`,
      [barCentro],
    );
    losDatos(
      await api.ejecutar(rosaEnEstook, 'anular_el_documento', {
        documento_id: doc?.id,
        motivo: 'Era de prueba',
      }),
    );
    const t = await loQueTiene();
    expect(t.porFirmar.map((p) => p.clase)).toEqual(['anulacion']);
    const p = t.porFirmar[0];
    if (p === undefined) throw new Error('No hay anulación.');
    expect(p.fechaDelAlta).toMatch(/^\d{2}-\d{2}-\d{4}$/);
    const firmado = await firmarYSubir(t, p, (t0.ultimaFirma?.orden ?? 0) + 1);
    expect(losDatos<{ guardado: boolean }>(await firmado.subir())).toEqual({ guardado: true });
    const lista = losDatos<{ documentos: { chapa: { texto: string } }[] }>(
      await api.consultar(rosaEnEstook, 'tickets_y_facturas'),
    );
    expect(lista.documentos[0]?.chapa.texto).toBe('Anulado');
  });

  it('los eventos, firmados y en su cadena', async () => {
    const t = await loQueTiene();
    const generadoEn = fechaHoraConHuso(new Date(Date.now()), t.empresa.zonaHoraria);
    const evento = await elRegistroDeEvento({
      sistema: elSistema(t),
      obligado: { nif: t.empresa.nif, nombre: t.empresa.nombre },
      tipo: 'empieza_sin_envio',
      datos: { que: 'ninguno' },
      anterior: null,
      generadoEn,
    });
    const xml = await firmarRegistro(evento.xml, { firmante, cuando: generadoEn, id: 'evento-1' });
    const subir = (cambios: Record<string, unknown> = {}) =>
      api.ejecutar(null, 'guardar_los_eventos', {
        llave: llaveDeLaCaja,
        eventos: [
          {
            orden: 1,
            tipo: evento.codigo,
            xml,
            huella: evento.huella,
            huellaAnterior: null,
            generadoEn,
            resumen: 'Elegido por Rosa',
            ...cambios,
          },
        ],
      });
    expect(
      elFallo(
        await subir({
          xml: xml.replace('Elegido', 'x').replace('<sf:TipoEvento>01', '<sf:TipoEvento>02'),
        }),
      ),
    ).toBe('faltan_datos');
    expect(losDatos<{ guardados: number }>(await subir())).toEqual({ guardados: 1 });
    expect(losDatos<{ guardados: number }>(await subir())).toEqual({ guardados: 0 });
    const como = losDatos<{
      eventos: { nombre: string; resumen: string }[];
      registros: { altas: number; anulaciones: number };
    }>(await api.consultar(rosaEnEstook, 'como_va_sin_envio'));
    expect(como.eventos).toEqual([
      expect.objectContaining({ nombre: 'Empieza «Sin envío»', resumen: 'Elegido por Rosa' }),
    ]);
    expect(como.registros).toEqual(expect.objectContaining({ altas: 1, anulaciones: 1 }));
  });

  it('lo que se le pide a la caja: la descarga, con su respuesta', async () => {
    const hoy = AHORA.toISOString().slice(0, 10);
    expect(
      elFallo(
        await api.ejecutar(rosaEnEstook, 'pedir_a_la_caja', {
          clase: 'descarga',
          referencia: 'X1',
          desde: hoy,
          hasta: hoy,
        }),
      ),
    ).toBe('faltan_datos');
    const { id } = losDatos<{ id: string }>(
      await api.ejecutar(rosaEnEstook, 'pedir_a_la_caja', {
        clase: 'descarga',
        desde: hoy,
        hasta: hoy,
      }),
    );
    const t = await loQueTiene();
    expect(t.peticiones.map((p) => p.id)).toEqual([id]);
    const firmas = losDatos<{ firmas: { clase: string }[] }>(
      await api.ejecutar(null, 'las_firmas_del_periodo', {
        llave: llaveDeLaCaja,
        desde: '2020-01-01',
        hasta: '2099-12-31',
      }),
    );
    expect(firmas.firmas.map((f) => f.clase)).toEqual(['alta', 'anulacion']);
    losDatos(
      await api.ejecutar(null, 'contestar_a_la_peticion', {
        llave: llaveDeLaCaja,
        peticionId: id,
        resultado: 'descargado',
        registros: 2,
        contenido: '<registros/>',
      }),
    );
    expect((await loQueTiene()).peticiones).toEqual([]);
    const respuesta = losDatos<{ resultado: string; contenido: string }>(
      await api.consultar(rosaEnEstook, 'la_respuesta_de_la_caja', { peticionId: id }),
    );
    expect(respuesta).toEqual(
      expect.objectContaining({ resultado: 'descargado', contenido: '<registros/>' }),
    );
  });

  it('con otra llave que no es de una caja, nada', async () => {
    expect(
      elFallo(
        await api.ejecutar(null, 'lo_que_tiene_que_hacer_la_caja', { llave: 'x'.repeat(40) }),
      ),
    ).toBe('aparato_retirado');
  });
});

describe('si caduca el certificado (la 2A de Richi)', () => {
  let elTicket: string;

  it('se sigue cobrando: el documento espera a la caja y sale el justificante ya', async () => {
    const [caja] = await comoDuena<{ id: string }>(
      `select id from facturacion.caja_que_firma where local_id = $1 order by desde desc limit 1`,
      [barCentro],
    );
    await comoDuena(
      `insert into facturacion.certificado_de_la_caja
         (caja_id, nif, nombre, emisor, numero_de_serie, desde, hasta, puesto_en)
       values ($1, $2, 'TABERNA LUR SL', 'CN=AC de pruebas de Estook', '658220',
               now() - interval '700 days', now() - interval '1 day', now())`,
      [caja?.id, NIF],
    );
    elTicket = losDatos<{ documentoId: string }>(
      await api.ejecutar(rosaEnEstook, 'imprimir_un_ticket_de_prueba', {}),
    ).documentoId;
    const [justificante] = await comoDuena<{ codigo: string }>(
      `select codigo from facturacion.justificante where documento_id = $1`,
      [elTicket],
    );
    expect(justificante?.codigo).toBeTruthy();
    expect((await loQueTiene()).porFirmar.map((p) => p.documentoId)).toContain(elTicket);
  });

  it('al pasar a VERI*FACTU, lo que esperaba a la caja lo manda Verifacti y la caja ya no', async () => {
    losDatos(await api.ejecutar(rosaEnEstook, 'elegir_la_modalidad', { modalidad: 'verifactu' }));
    const enLaCola = await comoDuena<{ documento_id: string }>(
      `select documento_id::text from facturacion.por_repasar where documento_id = $1`,
      [elTicket],
    );
    expect(enLaCola).toHaveLength(1);
    expect((await loQueTiene()).porFirmar.map((p) => p.documentoId)).not.toContain(elTicket);
  });
});
