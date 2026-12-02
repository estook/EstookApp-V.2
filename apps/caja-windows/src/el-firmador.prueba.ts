import forge from 'node-forge';
import { describe, expect, it } from 'vitest';
import { comprobarLaFirma, leerRegistro, type FechaOperativa } from '@estook/dominio';
import {
  ElFirmador,
  elSoapDelRequerimiento,
  unNumeroDeInstalacion,
  type ManosDelFirmador,
} from './el-firmador.ts';

/**
 * **El firmador de la caja** (T6 · 3, 0158), con un certificado de prueba hecho aquí y un Estook de
 * mentira: pone el certificado, firma lo que espera en orden, apunta los eventos (empieza, la hora,
 * el resumen de 6 horas), no firma con el certificado caducado y contesta a Hacienda. Y sin internet
 * (0159) firma el ticket en su serie, encadenado, y lo sube con su documento al volver.
 */

const AHORA = Date.parse('2027-01-14T20:37:05Z');
const NIF = 'B12345674';

async function unFichero(hasta = new Date('2028-10-12T00:00:00Z')): Promise<Uint8Array> {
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
  const privada = forge.pki.privateKeyFromAsn1(
    forge.asn1.fromDer(binario(await crypto.subtle.exportKey('pkcs8', par.privateKey))),
  );
  const c = forge.pki.createCertificate();
  c.publicKey = forge.pki.publicKeyFromAsn1(
    forge.asn1.fromDer(binario(await crypto.subtle.exportKey('spki', par.publicKey))),
  );
  c.serialNumber = '3c37fcd7';
  c.validity.notBefore = new Date('2026-10-12T00:00:00Z');
  c.validity.notAfter = hasta;
  c.setSubject([
    { type: '2.5.4.97', value: `VATES-${NIF}` },
    { shortName: 'CN', value: 'TABERNA LUR SL' },
  ]);
  c.setIssuer([{ shortName: 'CN', value: 'AC de pruebas' }]);
  const { Class, Type } = forge.asn1;
  const qc = forge.asn1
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
  c.setExtensions([
    { name: 'keyUsage', digitalSignature: true, nonRepudiation: true },
    { id: '1.3.6.1.5.5.7.1.3', value: qc },
  ]);
  c.sign(privada, forge.md.sha256.create());
  const p12 = forge.pkcs12.toPkcs12Asn1(privada, [c], 'Lur-2026', { algorithm: '3des' });
  return Uint8Array.from(forge.asn1.toDer(p12).getBytes(), (x) => x.charCodeAt(0));
}

interface Llamada {
  readonly nombre: string;
  readonly entrada: Record<string, unknown>;
}

function unEstook(
  opciones: {
    activa?: boolean;
    peticion?: boolean;
    horaDeEstook?: () => string;
    sinInternet?: { prefijo: string; ultimos: Record<string, number> };
  } = {},
) {
  let disco: string | null = null;
  let ahora = AHORA;
  let sinRed = false;
  const llamadas: Llamada[] = [];
  const elPrimero = [
    {
      clase: 'alta' as const,
      documentoId: '00000000-0000-4000-8000-000000000431',
      anulacionId: null,
      numSerie: 'T-LUR-2027-000431',
      fechaDelAlta: null,
      documento: {
        tipo: 'F2' as const,
        serie: 'T-LUR-2027-',
        numero: 431,
        fechaOperacion: '2027-01-14' as FechaOperativa,
        descripcion: 'Mesa 4',
        desglose: {
          lineas: [{ regimen: 'iva' as const, tipo: 0.1, base: 1555, cuota: 155, total: 1710 }],
          base: 1555,
          cuota: 155,
          total: 1710,
        },
      },
    },
  ];
  let pendientes = elPrimero;
  const aHacienda: { direccion: string; soap: string }[] = [];
  const manos: ManosDelFirmador = {
    ejecutar: (nombre, entrada) => {
      if (sinRed) return Promise.resolve({ ok: false, error: { codigo: 'sin_conexion' } });
      llamadas.push({ nombre, entrada });
      if (nombre === 'lo_que_tiene_que_hacer_la_caja') {
        return Promise.resolve({
          ok: true,
          datos: {
            activa: opciones.activa ?? true,
            empresa: {
              nif: NIF,
              nombre: 'Taberna Lur SL',
              entorno: 'pruebas',
              zonaHoraria: 'Europe/Madrid',
            },
            productor: { nombre: 'Productor de pruebas', nif: '12345678Z' },
            sistema: { nombre: 'Estook', id: 'ES', version: '1.1' },
            multiplesOT: false,
            caja: null,
            ...(opciones.sinInternet === undefined ? {} : { sinInternet: opciones.sinInternet }),
            porFirmar: pendientes,
            peticiones:
              opciones.peticion === true
                ? [
                    {
                      id: 'p1',
                      clase: 'requerimiento',
                      referencia: 'REQ2027X1',
                      desde: '2027-01-01',
                      hasta: '2027-03-31',
                    },
                  ]
                : [],
            horaDeEstook: opciones.horaDeEstook?.() ?? new Date(ahora).toISOString(),
          },
        } as never);
      }
      if (nombre === 'guardar_lo_firmado') {
        pendientes = pendientes.filter((p) => p.documentoId !== entrada['documentoId']);
        return Promise.resolve({ ok: true, datos: { guardado: true } } as never);
      }
      if (nombre === 'guardar_lo_firmado_sin_internet') {
        return Promise.resolve({ ok: true, datos: { guardado: true } } as never);
      }
      if (nombre === 'las_firmas_del_periodo') {
        const firmadas = llamadas.filter((l) => l.nombre === 'guardar_lo_firmado');
        return Promise.resolve({
          ok: true,
          datos: {
            firmas: firmadas.map((l) => ({ clase: 'alta', xml: String(l.entrada['xml']) })),
          },
        } as never);
      }
      return Promise.resolve({ ok: true, datos: {} } as never);
    },
    ocsp: () => Promise.reject(new Error('sin red')),
    descargar: () => Promise.reject(new Error('sin red')),
    aHacienda: (direccion, soap) => {
      aHacienda.push({ direccion, soap });
      return Promise.resolve(
        '<env:Envelope><tikR:EstadoEnvio>Correcto</tikR:EstadoEnvio></env:Envelope>',
      );
    },
    guardar: (t) => {
      disco = t;
    },
    leer: () => disco,
    ahora: () => ahora,
  };
  return {
    manos,
    llamadas,
    aHacienda,
    disco: () => disco,
    pasar: (ms: number) => {
      ahora += ms;
    },
    cortar: (si: boolean) => {
      sinRed = si;
    },
    /** Estook tiene otro ticket esperando su firma: el siguiente de su serie. */
    otro: () => {
      const [uno] = elPrimero;
      if (uno === undefined) return;
      pendientes = [
        {
          ...uno,
          documentoId: '00000000-0000-4000-8000-000000000432',
          numSerie: 'T-LUR-2027-000432',
          documento: { ...uno.documento, numero: 432 },
        },
      ];
    },
  };
}

/** Un cobro de Mesa 4: dos txakolis y un pintxo, 17,10 € con el 10 % dentro. */
const UN_COBRO = {
  justificante: 'J-4F7A2C91B0',
  lineas: [
    { cantidad: 2, nombre: 'Txakoli', importeCentimos: 900 },
    { cantidad: 1, nombre: 'Gilda', importeCentimos: 810 },
  ],
  totalCentimos: 1710,
  impuesto: { regimen: 'iva' as const, tipo: 0.1 },
  donde: 'Mesa 4 · Saioa',
};

/** Lo subido a Estook, firmado, en el orden de la cadena: el de antes de cada uno es el anterior. */
function laCadenaSubida(
  llamadas: readonly Llamada[],
): { orden: number; huella: string; anterior: string | null }[] {
  return llamadas
    .filter(
      (l) => l.nombre === 'guardar_lo_firmado' || l.nombre === 'guardar_lo_firmado_sin_internet',
    )
    .map((l) => ({
      orden: Number(l.entrada['orden']),
      huella: String(l.entrada['huella']),
      anterior: (l.entrada['huellaAnterior'] as string | null) ?? null,
    }))
    .sort((a, b) => a.orden - b.orden);
}

const eventosSubidos = (llamadas: readonly Llamada[]): string[] =>
  llamadas
    .filter((l) => l.nombre === 'guardar_los_eventos')
    .flatMap((l) => (l.entrada['eventos'] as { tipo: string }[]).map((e) => e.tipo));

describe('el firmador de la caja', () => {
  it('pone el certificado: lo comprueba y no guarda la contraseña', async () => {
    const e = unEstook();
    const f = new ElFirmador(e.manos);
    expect(await f.ponerElCertificado(await unFichero(), 'otra', NIF, 'Europe/Madrid')).toEqual({
      ok: false,
      porque: 'contrasena',
      problemas: [],
    });
    const otra = await f.ponerElCertificado(
      await unFichero(),
      'Lur-2026',
      '12345678Z',
      'Europe/Madrid',
    );
    expect(otra).toEqual(expect.objectContaining({ ok: false, porque: 'no_vale' }));
    const bien = await f.ponerElCertificado(await unFichero(), 'Lur-2026', NIF, 'Europe/Madrid');
    if (!bien.ok) throw new Error('Tenía que valer.');
    expect(bien.revocacion).toBe('sin_preguntar');
    expect(bien.datos.nif).toBe(NIF);
    expect(bien.datos.numeroInstalacion).toBe('20270114213705');
    expect(e.disco()).not.toContain('Lur-2026');
    expect(f.comoVa()).toEqual(
      expect.objectContaining({
        conCertificado: true,
        caducado: false,
        instalacion: '20270114213705',
      }),
    );
  });

  it('firma lo que espera, lo sube con su firma buena, y apunta que empieza sin envío', async () => {
    const e = unEstook();
    const f = new ElFirmador(e.manos);
    await f.ponerElCertificado(await unFichero(), 'Lur-2026', NIF, 'Europe/Madrid');
    await f.trabajar();
    const subida = e.llamadas.find((l) => l.nombre === 'guardar_lo_firmado');
    const xml = String(subida?.entrada['xml']);
    expect(subida?.entrada['orden']).toBe(1);
    expect(subida?.entrada['huellaAnterior']).toBeNull();
    expect((await comprobarLaFirma(xml)).bien).toBe(true);
    expect(leerRegistro(xml)).toEqual(
      expect.objectContaining({
        nif: NIF,
        numSerie: 'T-LUR-2027-000431',
        fechaExpedicion: '14-01-2027',
        importeTotal: '17.10',
      }),
    );
    expect(xml).toContain('<sum1:NumeroInstalacion>20270114213705</sum1:NumeroInstalacion>');
    expect(eventosSubidos(e.llamadas)).toEqual(['01']);
    expect(f.comoVa()).toEqual(expect.objectContaining({ firmados: 1, porSubir: 0, activa: true }));
  });

  it('con la hora dos minutos adelantada, la apunta y firma con la de Estook', async () => {
    const e = unEstook({ horaDeEstook: () => new Date(AHORA - 120_000).toISOString() });
    const f = new ElFirmador(e.manos);
    await f.ponerElCertificado(await unFichero(), 'Lur-2026', NIF, 'Europe/Madrid');
    await f.trabajar();
    const xml = String(e.llamadas.find((l) => l.nombre === 'guardar_lo_firmado')?.entrada['xml']);
    expect(leerRegistro(xml).generadoEn).toBe('2027-01-14T21:35:05+01:00');
    expect(eventosSubidos(e.llamadas)).toEqual(['90', '01']);
  });

  it('a las 6 horas, el resumen; y al apagar, otro', async () => {
    const e = unEstook();
    const f = new ElFirmador(e.manos);
    await f.ponerElCertificado(await unFichero(), 'Lur-2026', NIF, 'Europe/Madrid');
    await f.trabajar();
    e.pasar(6 * 60 * 60 * 1000);
    await f.trabajar();
    await f.alApagar();
    expect(eventosSubidos(e.llamadas)).toEqual(['01', '10', '10']);
  });

  it('con el certificado caducado no firma: lo que espera se queda esperando', async () => {
    const e = unEstook();
    const f = new ElFirmador(e.manos);
    await f.ponerElCertificado(
      await unFichero(new Date('2027-01-15T00:00:00Z')),
      'Lur-2026',
      NIF,
      'Europe/Madrid',
    );
    e.pasar(2 * 24 * 60 * 60 * 1000);
    await f.trabajar();
    expect(e.llamadas.some((l) => l.nombre === 'guardar_lo_firmado')).toBe(false);
    expect(f.comoVa().caducado).toBe(true);
  });

  it('contesta a un requerimiento: los registros tal cual, con la referencia y el fin', async () => {
    const e = unEstook({ peticion: true });
    const f = new ElFirmador(e.manos);
    await f.ponerElCertificado(await unFichero(), 'Lur-2026', NIF, 'Europe/Madrid');
    await f.trabajar();
    expect(e.aHacienda).toHaveLength(1);
    expect(e.aHacienda[0]?.direccion).toBe(
      'https://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/RequerimientoSOAP',
    );
    expect(e.aHacienda[0]?.soap).toContain(
      '<sum1:RefRequerimiento>REQ2027X1</sum1:RefRequerimiento><sum1:FinRequerimiento>S</sum1:FinRequerimiento>',
    );
    expect(e.aHacienda[0]?.soap).toContain('<sum:RegistroFactura><sum1:RegistroAlta');
    const contestada = e.llamadas.find((l) => l.nombre === 'contestar_a_la_peticion');
    expect(contestada?.entrada).toEqual(
      expect.objectContaining({ peticionId: 'p1', resultado: 'mandado', registros: 1 }),
    );
  });

  it('sin internet firma el ticket en su serie, encadenado, y al volver lo sube con su documento', async () => {
    const e = unEstook({ sinInternet: { prefijo: 'T-LUR', ultimos: { 'T-LUR-C-2027-': 11 } } });
    const f = new ElFirmador(e.manos);
    await f.ponerElCertificado(await unFichero(), 'Lur-2026', NIF, 'Europe/Madrid');
    await f.trabajar();
    expect(f.comoVa().firmaSinInternet).toBe(true);

    e.cortar(true);
    e.pasar(60_000);
    const uno = await f.firmarSinInternet(UN_COBRO);
    const dos = await f.firmarSinInternet({ ...UN_COBRO, justificante: 'J-4F7A2C91B1' });
    // Sigue la serie de la caja donde la dejó Estook, sin huecos.
    expect(uno?.numero).toBe('T-LUR-C-2027-000012');
    expect(dos?.numero).toBe('T-LUR-C-2027-000013');
    expect(uno?.qr).toBe(
      'https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQRNoVerifactu?nif=B12345674&numserie=T-LUR-C-2027-000012&fecha=14-01-2027&importe=17.10',
    );
    expect(uno?.ticket.documento.desglose).toEqual({
      lineas: [{ regimen: 'iva', tipo: 0.1, base: 1555, cuota: 155, total: 1710 }],
      base: 1555,
      cuota: 155,
      total: 1710,
    });
    expect(f.comoVa()).toEqual(expect.objectContaining({ firmados: 3, porSubir: 2 }));
    // Lo firmado ya está en el disco, antes de que nadie lo imprima.
    expect(e.disco()).toContain('T-LUR-C-2027-000013');

    e.cortar(false);
    await f.trabajar();
    const subidas = e.llamadas.filter((l) => l.nombre === 'guardar_lo_firmado_sin_internet');
    expect(
      subidas.map((l) => [l.entrada['serie'], l.entrada['numero'], l.entrada['orden']]),
    ).toEqual([
      ['T-LUR-C-2027-', 12, 2],
      ['T-LUR-C-2027-', 13, 3],
    ]);
    expect(subidas[0]?.entrada).toEqual(
      expect.objectContaining({
        justificante: 'J-4F7A2C91B0',
        fecha: '2027-01-14',
        donde: 'Mesa 4 · Saioa',
        lineas: [
          { nombre: 'Txakoli', cantidad: 2, importe: 900, regimen: 'iva', tipo: 0.1 },
          { nombre: 'Gilda', cantidad: 1, importe: 810, regimen: 'iva', tipo: 0.1 },
        ],
      }),
    );
    const xml = String(subidas[0]?.entrada['xml']);
    expect((await comprobarLaFirma(xml)).bien).toBe(true);
    expect(leerRegistro(xml)).toEqual(
      expect.objectContaining({
        numSerie: 'T-LUR-C-2027-000012',
        numSerieAnterior: 'T-LUR-2027-000431',
        importeTotal: '17.10',
        cuotaTotal: '1.55',
      }),
    );
    const cadena = laCadenaSubida(e.llamadas);
    expect(cadena.map((c) => c.orden)).toEqual([1, 2, 3]);
    cadena.forEach((c, i) => {
      expect(c.anterior).toBe(i === 0 ? null : cadena[i - 1]?.huella);
    });
    expect(f.comoVa().porSubir).toBe(0);
  });

  it('sin «sin envío» en marcha, sin la serie o con el certificado caducado: justificante', async () => {
    // Sin la serie: una API de antes no la dice.
    const sinSerie = unEstook();
    const a = new ElFirmador(sinSerie.manos);
    await a.ponerElCertificado(await unFichero(), 'Lur-2026', NIF, 'Europe/Madrid');
    await a.trabajar();
    expect(await a.firmarSinInternet(UN_COBRO)).toBeNull();

    // Sin envío no iba en marcha.
    const apagada = unEstook({ activa: false, sinInternet: { prefijo: 'T-LUR', ultimos: {} } });
    const b = new ElFirmador(apagada.manos);
    await b.ponerElCertificado(await unFichero(), 'Lur-2026', NIF, 'Europe/Madrid');
    await b.trabajar();
    expect(await b.firmarSinInternet(UN_COBRO)).toBeNull();

    // El certificado caducó mientras no había internet.
    const caduca = unEstook({ sinInternet: { prefijo: 'T-LUR', ultimos: {} } });
    const c = new ElFirmador(caduca.manos);
    await c.ponerElCertificado(
      await unFichero(new Date('2027-01-15T00:00:00Z')),
      'Lur-2026',
      NIF,
      'Europe/Madrid',
    );
    await c.trabajar();
    expect(await c.firmarSinInternet(UN_COBRO)).not.toBeNull();
    caduca.pasar(2 * 24 * 60 * 60 * 1000);
    expect(await c.firmarSinInternet(UN_COBRO)).toBeNull();

    // Lo que no cuadra al céntimo no se firma: sale el justificante y Estook lo hace al volver.
    expect(await c.firmarSinInternet({ ...UN_COBRO, totalCentimos: 1711 })).toBeNull();
  });

  it('con internet y sin él a la vez, una sola cadena: nunca dos detrás del mismo', async () => {
    const e = unEstook({ sinInternet: { prefijo: 'T-LUR', ultimos: {} } });
    const f = new ElFirmador(e.manos);
    await f.ponerElCertificado(await unFichero(), 'Lur-2026', NIF, 'Europe/Madrid');
    await f.trabajar();
    e.otro();
    // La vuelta firma el 432 de Estook mientras llegan dos cobros sin internet.
    const [, uno, dos] = await Promise.all([
      f.trabajar(),
      f.firmarSinInternet(UN_COBRO),
      f.firmarSinInternet({ ...UN_COBRO, justificante: 'J-4F7A2C91B1' }),
    ]);
    expect([uno?.numero, dos?.numero]).toEqual(['T-LUR-C-2027-000001', 'T-LUR-C-2027-000002']);
    await f.trabajar();
    const cadena = laCadenaSubida(e.llamadas);
    expect(cadena.map((c) => c.orden)).toEqual([1, 2, 3, 4]);
    cadena.forEach((c, i) => {
      expect(c.anterior).toBe(i === 0 ? null : cadena[i - 1]?.huella);
    });
  });

  it('el SOAP sin «FinRequerimiento» en las tandas de en medio, y el número de instalación', () => {
    const soap = elSoapDelRequerimiento({
      obligado: { nif: NIF, nombre: 'A & B' },
      referencia: 'X1',
      fin: false,
      registros: [],
    });
    expect(soap).not.toContain('FinRequerimiento');
    expect(soap).toContain('<sum1:NombreRazon>A &amp; B</sum1:NombreRazon>');
    expect(unNumeroDeInstalacion(new Date('2026-11-30T17:05:00Z'), 'Europe/Madrid')).toBe(
      '20261130180500',
    );
  });
});
