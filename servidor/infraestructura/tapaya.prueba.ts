import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CODIGO_DEL_CONTRATO,
  contratoDelAviso,
  EL_NIF_YA_ESTA,
  elAltaDe,
  esperaLaFirma,
  loQueNoAceptaDe,
  loQueFaltaDe,
  tapayaDeVerdad,
  TapayaNoContesta,
  TapayaNoLoAcepta,
  TapayaSinPreparar,
  esDatoDelDueno,
  esEnlaceDeTapaya,
  laOfertaDe,
  cuerpoDelAlta,
  entornoDeTapaya,
  estadoDelAlta,
  firmarComoTapaya,
  laFirmaEsDeTapaya,
  nifLimpio,
  nombreEnElBanco,
  RAIZ_DE_TAPAYA,
  type DatosDelAlta,
} from './tapaya.ts';

describe('la firma de los avisos de Tapaya (0161)', () => {
  const cuerpo = '{"id":"019a0000-0000-7000-8000-000000000010","type":"webhook.test"}';
  const secreto = 'twhsec_prueba';
  const ahora = 1_793_361_600;

  it('es la que da el ejemplo de su documentación: HMAC-SHA256 de «t.cuerpo» con el secreto entero', async () => {
    const suya = createHmac('sha256', Buffer.from(secreto, 'utf8'))
      .update(`${String(ahora)}.`, 'utf8')
      .update(Buffer.from(cuerpo, 'utf8'))
      .digest('hex');
    expect(await laFirmaEsDeTapaya(cuerpo, `t=${String(ahora)},v1=${suya}`, secreto, ahora)).toBe(
      true,
    );
    expect(await firmarComoTapaya(cuerpo, secreto, ahora)).toBe(`t=${String(ahora)},v1=${suya}`);
  });

  it('no vale con otro secreto, con el cuerpo tocado, ni pasados cinco minutos', async () => {
    const firma = await firmarComoTapaya(cuerpo, secreto, ahora);
    expect(await laFirmaEsDeTapaya(cuerpo, firma, 'twhsec_otro', ahora)).toBe(false);
    expect(await laFirmaEsDeTapaya(`${cuerpo} `, firma, secreto, ahora)).toBe(false);
    expect(await laFirmaEsDeTapaya(cuerpo, firma, secreto, ahora + 301)).toBe(false);
    expect(await laFirmaEsDeTapaya(cuerpo, firma, secreto, ahora - 301)).toBe(false);
    expect(await laFirmaEsDeTapaya(cuerpo, firma, secreto, ahora + 299)).toBe(true);
  });

  it('no vale sin cabecera, mal escrita, ni con un secreto que no es suyo (sin «twhsec_»)', async () => {
    const firma = await firmarComoTapaya(cuerpo, secreto, ahora);
    expect(await laFirmaEsDeTapaya(cuerpo, null, secreto, ahora)).toBe(false);
    expect(await laFirmaEsDeTapaya(cuerpo, firma.replace('v1=', 'v0='), secreto, ahora)).toBe(
      false,
    );
    expect(await laFirmaEsDeTapaya(cuerpo, `${firma},v1=${'0'.repeat(64)}`, secreto, ahora)).toBe(
      false,
    );
    expect(await laFirmaEsDeTapaya(cuerpo, firma.toUpperCase(), secreto, ahora)).toBe(false);
    const sinPrincipio = await firmarComoTapaya(cuerpo, 'prueba', ahora);
    expect(await laFirmaEsDeTapaya(cuerpo, sinPrincipio, 'prueba', ahora)).toBe(false);
    expect(await laFirmaEsDeTapaya(cuerpo, firma, '', ahora)).toBe(false);
  });
});

describe('el entorno de Tapaya', () => {
  it('es el de pruebas salvo que se diga «real»', () => {
    expect(entornoDeTapaya(undefined)).toBe('pruebas');
    expect(entornoDeTapaya('produccion')).toBe('pruebas');
    expect(entornoDeTapaya('real')).toBe('real');
    expect(RAIZ_DE_TAPAYA.pruebas).toBe('https://api.sandbox.tapaya.com');
    expect(RAIZ_DE_TAPAYA.real).toBe('https://api.tapaya.com');
  });
});

describe('el estado del alta, de Tapaya al de Estook', () => {
  it('sin alta, sin empezar', () => {
    expect(estadoDelAlta(null)).toBe('sin_empezar');
  });

  it('el tono dice quién mueve ficha', () => {
    expect(estadoDelAlta({ onboardingTone: 'actionRequired' })).toBe('falta_algo');
    expect(estadoDelAlta({ onboardingTone: 'inProgress' })).toBe('revisando');
    expect(estadoDelAlta({ onboardingTone: 'ended' })).toBe('rechazado');
  });

  it('manda el canal de tienda: en marcha es activado aunque lo online lo rechacen', () => {
    expect(estadoDelAlta({ onboardingTone: 'live', channels: { inStore: 'processing' } })).toBe(
      'activado',
    );
    expect(estadoDelAlta({ onboardingTone: 'live', channels: { inStore: 'rejected' } })).toBe(
      'rechazado',
    );
    expect(estadoDelAlta({ stage: 'rejected', onboardingTone: 'inProgress' })).toBe('rechazado');
  });

  it('lo que no conoce nunca enciende el cobro', () => {
    expect(estadoDelAlta({ onboardingTone: 'algoNuevo' })).toBe('revisando');
    expect(estadoDelAlta({})).toBe('revisando');
    expect(estadoDelAlta({ onboardingTone: 'live', channels: { inStore: 'notRequested' } })).toBe(
      'revisando',
    );
  });
});

describe('el formulario de Estook, en lo que pide el alta de Tapaya', () => {
  const autonomo: DatosDelAlta = {
    localId: '0f6c2a1e-7d3b-4c55-9a10-2b8e6f4d1c00',
    nombreDelLocal: 'Taberna Lur',
    tipoDeLocal: 'bar',
    forma: 'autonomo',
    nombreFiscal: 'Ane Etxeberria Goñi',
    nif: '12345678-z',
    correo: 'ane@ejemplo.es',
    telefono: '+34600000000',
    direccion: { linea1: 'Calle Mayor 3', ciudad: 'Bilbao', codigoPostal: '48001' },
    personas: [
      {
        correo: 'ane@ejemplo.es',
        nombre: 'Ane',
        apellidos: 'Etxeberria Goñi',
        nacimiento: '1980-05-21',
        nacionalidad: 'ES',
        nacioEn: 'FR',
        documento: { tipo: 'dni', numero: '12345678Z', caduca: '2030-01-01' },
        domicilio: { linea1: 'Calle Alta 1', ciudad: 'Bilbao', codigoPostal: '48002' },
        socio: true,
        administrador: true,
        firma: true,
        contacto: true,
        porcentaje: 100,
        cargo: 'Titular',
      },
    ],
    cuenta: {
      iban: 'es91 2100 0418 4502 0005 1332',
      titular: 'Ane Etxeberria Goñi',
      bic: 'caix es bb',
      banco: 'CaixaBank',
    },
    cifras: {
      empleados: 3,
      facturacion: 18_000_000,
      constituida: '2021-02-01',
      balance: 1_200_000,
    },
    ticketMedio: 1240,
    alMes: 2_400_000,
    aparatos: 2,
    suCarta: null,
  };

  it('un autónomo: solo cobro en tienda, su NIF limpio, España, euros y él como persona', () => {
    const cuerpo = cuerpoDelAlta(autonomo);
    expect(cuerpo.capability).toBe(2);
    expect(cuerpo.merchantToken).toBe(autonomo.localId);
    expect(cuerpo.identity.businessTypeId).toBe(1);
    expect(cuerpo.identity.taxId).toBe('12345678Z');
    expect(cuerpo.identity.registrationNumber).toBe('12345678Z');
    expect(cuerpo.address.countryId).toBe(724);
    expect(cuerpo.kyb.bankAccounts[0]).toMatchObject({
      isPrimary: true,
      iban: 'ES9121000418450200051332',
      currencyId: 978,
    });
    expect(cuerpo.kyb.company).toBeNull();
    expect(cuerpo.kyb.individual).toMatchObject({
      firstName: 'Ane',
      officialIdType: 2,
      nationalityCountryId: 724,
      role: { isOwner: true, isAuthorizedSignatory: true },
    });
  });

  it('lo de hostelería no se pregunta: el bar es 5813, con su nombre en el banco', () => {
    const cuerpo = cuerpoDelAlta(autonomo);
    expect(cuerpo.terminal.mcc).toBe('5813');
    expect(cuerpo.terminal.statementDescriptor).toBe('TABERNA LUR');
    expect(cuerpo.terminal.softposDevices).toBe(2);
    expect(cuerpo.productDescriptionAnswers.products.length).toBeGreaterThanOrEqual(20);
    expect(cuerpo.productDescriptionAnswers.salesLocation).toEqual(['fixed']);
    expect(cuerpoDelAlta({ ...autonomo, tipoDeLocal: 'restaurante' }).terminal.mcc).toBe('5812');
  });

  it('una sociedad: sus personas, de las que basta el correo', () => {
    const cuerpo = cuerpoDelAlta({
      ...autonomo,
      forma: 'sociedad',
      nombreFiscal: 'Lur Taberna S.L.',
      nif: 'B12345678',
      personas: [
        { correo: 'ane@ejemplo.es', socio: true, administrador: true, firma: true, contacto: true },
        {
          correo: 'jon@ejemplo.es',
          socio: true,
          administrador: false,
          firma: false,
          contacto: false,
        },
      ],
    });
    expect(cuerpo.identity.businessTypeId).toBe(2);
    expect(cuerpo.kyb.individual).toBeNull();
    expect(cuerpo.kyb.company?.people.map((p) => p.email)).toEqual([
      'ane@ejemplo.es',
      'jon@ejemplo.es',
    ]);
  });

  it('lo que pidió su 422 del 3-dic: cargo, parte, cifras, constitución, banco y BIC', () => {
    const cuerpo = cuerpoDelAlta({
      ...autonomo,
      forma: 'sociedad',
      nif: 'B12345678',
      personas: [
        {
          correo: 'ane@ejemplo.es',
          socio: true,
          administrador: true,
          firma: true,
          contacto: true,
          porcentaje: 60,
          cargo: 'Administradora única',
        },
      ],
      cifras: {
        empleados: 5,
        facturacion: 30_000_000,
        constituida: '2019-05-20',
        balance: 25_000_000,
      },
    });
    expect(cuerpo.productDescriptionAnswers.giftVouchers).toBe(false);
    expect(cuerpo.kyb.company?.people[0]).toMatchObject({
      ownershipPercentage: 60,
      title: 'Administradora única',
    });
    expect(cuerpo.identity.incorporationDate).toBe('2019-05-20');
    expect(cuerpo.business).toMatchObject({
      numberOfEmployees: 5,
      annualTurnover: 30_000_000,
      balanceSheetTotal: 25_000_000,
    });
    // El BIC, sin espacios y en mayúsculas.
    expect(cuerpo.kyb.bankAccounts[0]).toMatchObject({ bic: 'CAIXESBB', bankName: 'CaixaBank' });
  });

  it('el autónomo: titular, su país de nacimiento, desde cuándo y lo que vale su negocio', () => {
    const cuerpo = cuerpoDelAlta(autonomo);
    expect(cuerpo.kyb.individual).toMatchObject({
      title: 'Titular',
      ownershipPercentage: 100,
      placeOfBirthCountryId: 250,
      passportPlaceOfIssue: null,
    });
    expect(cuerpo.identity.incorporationDate).toBe('2021-02-01');
    // Tapaya lo exige también al autónomo (sus rutas de validar, 3-dic).
    expect(cuerpo.business.balanceSheetTotal).toBe(1_200_000);
    const conPasaporte = cuerpoDelAlta({
      ...autonomo,
      personas: autonomo.personas.map((p) => ({
        ...p,
        documento: { tipo: 'pasaporte' as const, numero: 'PAB123456', caduca: '2030-01-01' },
        expedidoEn: 'Lisboa',
      })),
    });
    expect(conPasaporte.kyb.individual?.passportPlaceOfIssue).toBe('Lisboa');
  });

  it('el nombre en el banco: de 5 a 22 letras, sin tildes ni símbolos', () => {
    expect(nombreEnElBanco('Bar Peña')).toBe('BAR PENA');
    expect(nombreEnElBanco('Lur')).toBe('LUR ESTOOK');
    expect(nombreEnElBanco('Restaurante Asador del Puerto Viejo')).toHaveLength(22);
    expect(nombreEnElBanco('Café «El Rincón» ☕')).toBe('CAFE EL RINCON');
  });

  it('el NIF, sin espacios, puntos, guiones ni «ES»', () => {
    expect(nifLimpio(' es b-12.345.678 ')).toBe('B12345678');
  });
});

describe('lo que contesta Tapaya, en lo que guarda Estook', () => {
  it('su 422, campo a campo', () => {
    expect(
      loQueNoAceptaDe({
        errors: [
          { step: 'identity', field: 'registrationNumber', message: 'Ya existe', code: 'DUP' },
          { message: '' },
        ],
      }),
    ).toEqual([
      { paso: 'identity', campo: 'registrationNumber', mensaje: 'Ya existe', codigo: 'DUP' },
      { paso: null, campo: null, mensaje: 'Hay un dato que no vale.', codigo: null },
    ]);
    expect(loQueNoAceptaDe(null)).toEqual([]);
  });

  it('su estado: con lo que falta y su motivo; si contesta, nunca «sin empezar»', () => {
    expect(
      elAltaDe({
        pipeline: {
          onboardingTone: 'actionRequired',
          actionRequired: { reason: 'Falta el domicilio', items: [{ code: 'document' }] },
        },
      }),
    ).toEqual({
      estado: 'falta_algo',
      internet: 'no_pedido',
      motivo: 'Falta el domicilio',
      loQueFalta: [
        {
          item: null,
          codigo: 'document',
          persona: null,
          nombre: null,
          papeles: [],
          texto: null,
          comoSeContesta: null,
          pedido: true,
          deLaPersona: null,
        },
      ],
    });
    expect(elAltaDe({})).toEqual({
      estado: 'revisando',
      internet: 'no_pedido',
      motivo: null,
      loQueFalta: [],
    });
    // Revisando, pero con un papel sin subir: se dice, con el nombre de la persona.
    expect(
      elAltaDe({
        pipeline: {
          onboardingTone: 'inProgress',
          missingItems: [{ code: 'document', personId: 'p1', documentType: 3 }],
        },
        stakeholders: [{ personId: 'p1', firstName: 'Ane', lastName: 'Etxeberria' }],
      }).loQueFalta,
    ).toEqual([
      {
        item: null,
        codigo: 'document',
        persona: 'p1',
        nombre: 'Ane Etxeberria',
        papeles: [3],
        texto: null,
        comoSeContesta: null,
        pedido: false,
        deLaPersona: null,
      },
    ]);
    expect(
      elAltaDe({ pipeline: { onboardingTone: 'live', channels: { inStore: 'processing' } } }),
    ).toEqual({ estado: 'activado', internet: 'no_pedido', motivo: null, loQueFalta: [] });
  });

  it('cobrando ya en el local, lo que piden para internet no se pierde', () => {
    const pipeline = {
      onboardingTone: 'actionRequired',
      channels: { inStore: 'processing', online: 'pending' },
    };
    expect(
      elAltaDe({
        pipeline: {
          ...pipeline,
          actionRequired: { reason: 'Falta la web', items: [{ code: 'custom' }] },
        },
      }),
    ).toMatchObject({
      estado: 'activado',
      internet: 'revisando',
      motivo: 'Falta la web',
      loQueFalta: [{ codigo: 'custom', pedido: true }],
    });
    // Sin nada que pedir, solo se espera; y con internet en marcha, no falta nada.
    expect(elAltaDe({ pipeline })).toMatchObject({ motivo: null, loQueFalta: [] });
    expect(
      elAltaDe({
        pipeline: {
          channels: { inStore: 'processing', online: 'processing' },
          missingItems: [{ code: 'bankStatement' }],
        },
      }),
    ).toMatchObject({ estado: 'activado', internet: 'activado', loQueFalta: [] });
  });
});

describe('lo que falta', () => {
  it('lo pedido va primero, cada cosa una vez, y un código sin papel trae los suyos', () => {
    const falta = loQueFaltaDe(
      {
        actionRequired: {
          items: [
            { itemId: 'i1', code: 'bankStatement', answerType: 'file' },
            {
              itemId: 'i2',
              code: 'custom',
              description: '¿Abres los domingos?',
              answerType: 'singleLine',
            },
          ],
        },
        missingItems: [{ code: 'bankStatement' }, { code: 'proofOfBusiness' }, { nada: 1 }],
      },
      [],
    );
    expect(falta.map((f) => [f.codigo, f.item, f.pedido, f.papeles])).toEqual([
      ['bankStatement', 'i1', true, [5]],
      ['custom', 'i2', true, []],
      ['proofOfBusiness', null, false, [8]],
    ]);
    expect(falta[1]?.texto).toBe('¿Abres los domingos?');
  });

  it('lo de una persona sale una vez, con en qué va y hasta cuándo vale su enlace (IKATZ, 3-dic)', () => {
    // Lo que contestó el Tapaya de pruebas para IKATZ: la invitación y sus datos, de la misma
    // persona, y sin su nombre (Tapaya no lo devuelve hasta que lo pone ella).
    const falta = loQueFaltaDe(
      {
        missingItems: [
          { code: 'stakeholderInvite', personId: 'p1' },
          { code: 'stakeholderKyb', personId: 'p1' },
          { code: 'stakeholderKyb', personId: 'p2' },
        ],
      },
      [
        {
          personId: 'p1',
          firstName: null,
          lastName: null,
          email: 'richi@ejemplo.es',
          state: 'pending',
          rejectedMsg: null,
          inviteExpiresAt: '2026-12-10T19:02:22.951246Z',
        },
        { personId: 'p2', firstName: 'Ane', state: 'rejected', rejectedMsg: 'La foto no se lee' },
      ],
    );
    expect(falta.map((f) => [f.codigo, f.persona, f.nombre, f.deLaPersona])).toEqual([
      [
        'stakeholderInvite',
        'p1',
        'richi@ejemplo.es',
        { enQueVa: 'sin_empezar', motivo: null, caduca: '2026-12-10T19:02:22.951246Z' },
      ],
      [
        'stakeholderKyb',
        'p2',
        'Ane',
        { enQueVa: 'rechazada', motivo: 'La foto no se lee', caduca: null },
      ],
    ]);
    // Un estado que añadan mañana se lee como «sin empezar»: se le sigue ofreciendo su enlace.
    expect(
      loQueFaltaDe({ missingItems: [{ code: 'stakeholderKyb', personId: 'p3' }] }, [
        { personId: 'p3', state: 'algoNuevo' },
      ])[0]?.deLaPersona?.enQueVa,
    ).toBe('sin_empezar');
  });

  it('el enlace de una persona solo vale si es una página segura de Tapaya', () => {
    expect(esEnlaceDeTapaya('https://platform.tapaya.com/stakeholder/abc')).toBe(true);
    expect(esEnlaceDeTapaya('https://tapaya.com/x')).toBe(true);
    expect(esEnlaceDeTapaya('http://platform.tapaya.com/x')).toBe(false);
    expect(esEnlaceDeTapaya('https://tapaya.com.malo.es/x')).toBe(false);
    expect(esEnlaceDeTapaya('https://eviltapaya.com/x')).toBe(false);
    expect(esEnlaceDeTapaya('no es un enlace')).toBe(false);
  });
});

describe('el Tapaya de verdad', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const datos: DatosDelAlta = {
    localId: 'local-1',
    nombreDelLocal: 'Taberna Lur',
    tipoDeLocal: 'bar',
    forma: 'sociedad',
    nombreFiscal: 'Lur S.L.',
    nif: 'B12345678',
    correo: 'lur@ejemplo.es',
    telefono: '+34600000000',
    direccion: { linea1: 'Calle Mayor 3', ciudad: 'Bilbao', codigoPostal: '48001' },
    personas: [
      { correo: 'ane@ejemplo.es', socio: true, administrador: true, firma: true, contacto: true },
    ],
    cuenta: {
      iban: 'ES9121000418450200051332',
      titular: 'Lur S.L.',
      bic: 'CAIXESBBXXX',
      banco: 'CaixaBank',
    },
    cifras: {
      empleados: 5,
      facturacion: 30_000_000,
      constituida: '2019-05-20',
      balance: 25_000_000,
    },
    ticketMedio: 1200,
    alMes: 1_000_000,
    aparatos: 1,
    suCarta: null,
  };

  /** Las ofertas de precio que tiene la organización: el alta las lee antes, aparte de lo demás. */
  let ofertas: unknown = [];

  function contestar(...respuestas: { estado: number; cuerpo: unknown }[]) {
    const llamadas: { url: string; init: RequestInit }[] = [];
    let i = 0;
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
      if (url.includes('/commission-profiles')) {
        return Promise.resolve(new Response(JSON.stringify(ofertas), { status: 200 }));
      }
      llamadas.push({ url, init });
      const r = respuestas[Math.min(i, respuestas.length - 1)];
      i += 1;
      return Promise.resolve(
        new Response(JSON.stringify(r?.cuerpo ?? null), { status: r?.estado ?? 500 }),
      );
    });
    return llamadas;
  }

  it('sin clave no hay Tapaya, y sin decir «real» es el de pruebas', () => {
    expect(tapayaDeVerdad(undefined, undefined)).toBeNull();
    expect(tapayaDeVerdad('  ', 'real')).toBeNull();
    expect(tapayaDeVerdad('sk_prueba', undefined)?.entorno).toBe('pruebas');
    expect(tapayaDeVerdad('sk_prueba', 'real')?.entorno).toBe('real');
  });

  it('las cuentas que lo prueban con el de pruebas, y sin ponerlas, ninguna', () => {
    expect(tapayaDeVerdad('sk_prueba', undefined, undefined)?.pruebanEn).toEqual([]);
    expect(
      tapayaDeVerdad('sk_prueba', undefined, ' IKATZ, otra-cuenta ,, no vale!')?.pruebanEn,
    ).toEqual(['ikatz', 'otra-cuenta']);
  });

  it('un papel: en multipart, con el procesador de tienda, su tipo y el documento de la persona', async () => {
    const llamadas = contestar({ estado: 200, cuerpo: { frontFileId: 'f1' } });
    const tapaya = tapayaDeVerdad('sk_prueba', undefined);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    await tapaya?.subirUnPapel('comercio-9', {
      papel: 'identidad',
      delantera: { formato: 'image/jpeg', bytes: jpg },
      trasera: { formato: 'image/jpeg', bytes: jpg },
      documentoDeLaPersona: '12345678Z',
    });
    expect(llamadas[0]?.url).toBe(
      'https://api.sandbox.tapaya.com/integrator/merchant/comercio-9/document',
    );
    const enviado = llamadas[0]?.init.body as FormData;
    expect(enviado).toBeInstanceOf(FormData);
    expect(enviado.get('paymentProcessorId')).toBe('5');
    expect(enviado.get('documentType')).toBe('2');
    expect(enviado.get('relatedOfficialIdNumber')).toBe('12345678Z');
    expect((enviado.get('frontFile') as File).type).toBe('image/jpeg');
    expect((enviado.get('backFile') as File).name).toBe('identidad-detras.jpeg');
    // El tipo lo pone `fetch` con su separador: si lo pusiéramos nosotros, se rompería.
    expect(llamadas[0]?.init.headers as Record<string, string>).not.toHaveProperty('Content-Type');
  });

  it('un papel que no acepta (400) se dice; contestar una petición la manda a revisar', async () => {
    contestar({ estado: 400, cuerpo: { message: 'El fichero no es legible' } });
    const tapaya = tapayaDeVerdad('sk_prueba', undefined);
    const pdf = {
      formato: 'application/pdf' as const,
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    };
    await expect(
      tapaya?.subirUnPapel('comercio-9', { papel: 'cuenta', delantera: pdf }),
    ).rejects.toBeInstanceOf(TapayaNoLoAcepta);

    const llamadas = contestar({ estado: 200, cuerpo: {} }, { estado: 200, cuerpo: {} });
    await tapaya?.contestar('comercio-9', 'item-1', { texto: 'Abrimos de 12 a 24' });
    expect(llamadas[0]?.url).toBe(
      'https://api.sandbox.tapaya.com/integrator/merchant/comercio-9/onboarding/action-required/items/item-1/text',
    );
    expect(JSON.parse(llamadas[0]?.init.body as string)).toEqual({ text: 'Abrimos de 12 a 24' });
    expect(llamadas[1]?.url).toBe(
      'https://api.sandbox.tapaya.com/integrator/merchant/comercio-9/onboarding/action-required/submit',
    );
    expect(llamadas[1]?.init.body).toBeUndefined();

    const otras = contestar({ estado: 200, cuerpo: {} }, { estado: 200, cuerpo: {} });
    await tapaya?.contestar('comercio-9', 'item-2', { delantera: pdf, tipo: 3 });
    expect(otras[0]?.url).toContain('/action-required/items/item-2/files');
    expect((otras[0]?.init.body as FormData).get('documentType')).toBe('3');
  });

  it('el nombre al pagar: se lee lo que hay, y se devuelve entero con el del local (0282)', async () => {
    const puesto = {
      displayName: null,
      useOrganizationDefaults: true,
      applePayEnabled: true,
      googlePayEnabled: false,
      primaryColor: null,
      defaultSuccessUrl: '',
      defaultCancelUrl: '',
      allowedRedirectOrigins: [],
    };
    const llamadas = contestar({ estado: 200, cuerpo: puesto }, { estado: 200, cuerpo: {} });
    const tapaya = tapayaDeVerdad('sk_prueba', undefined);
    await tapaya?.ponerElNombre('comercio-9', ' Taberna Lur ');
    expect(llamadas.map((l) => l.init.method)).toEqual(['GET', 'PUT']);
    expect(llamadas[1]?.url).toBe(
      'https://api.sandbox.tapaya.com/integrator/merchant/comercio-9/checkout-settings',
    );
    // Los siete que exige, y nada más que el nombre cambiado.
    expect(JSON.parse(llamadas[1]?.init.body as string)).toEqual({
      displayName: 'Taberna Lur',
      useOrganizationDefaults: true,
      applePayEnabled: true,
      googlePayEnabled: false,
      primaryColor: null,
      defaultSuccessUrl: 'https://estook.com',
      defaultCancelUrl: 'https://estook.com',
      allowedRedirectOrigins: ['https://estook.com'],
    });

    // Ya puesto, no se vuelve a mandar.
    const otra = contestar({ estado: 200, cuerpo: { ...puesto, displayName: 'Taberna Lur' } });
    await tapaya?.ponerElNombre('comercio-9', 'Taberna Lur');
    expect(otra).toHaveLength(1);
  });

  it('pasado de peticiones, es que no contesta: nada que arreglar del dueño ni de Estook (0282)', async () => {
    contestar({ estado: 429, cuerpo: {} });
    await expect(
      tapayaDeVerdad('sk_prueba', undefined)?.darDeAlta(datos, null),
    ).rejects.toBeInstanceOf(TapayaNoContesta);
  });

  it('el alta: la clave tal cual, a su API de pruebas, y luego la IP del dueño', async () => {
    const llamadas = contestar(
      { estado: 201, cuerpo: { merchantId: 'comercio-9', processors: [] } },
      { estado: 200, cuerpo: {} },
    );
    const tapaya = tapayaDeVerdad('sk_prueba', undefined);
    expect(await tapaya?.darDeAlta(datos, '203.0.113.42')).toEqual({
      comercio: 'comercio-9',
      ipApuntada: true,
    });
    expect(llamadas[0]?.url).toBe('https://api.sandbox.tapaya.com/integrator/merchant/onboarding');
    expect((llamadas[0]?.init.headers as Record<string, string>)['Authorization']).toBe(
      'sk_prueba',
    );
    expect(llamadas[1]?.url).toBe(
      'https://api.sandbox.tapaya.com/integrator/merchant/comercio-9/processor',
    );
    expect(JSON.parse(llamadas[1]?.init.body as string)).toMatchObject({
      paymentProcessorId: 5,
      capability: 2,
      signerIp: '203.0.113.42',
    });
    const conLaIp = JSON.parse(llamadas[1]?.init.body as string) as Record<string, unknown>;
    expect(conLaIp).not.toHaveProperty('final');
    // Solo el canal que se pide, y con lo que vende: sin eso, su API contesta 400.
    expect(conLaIp).not.toHaveProperty('online');
    expect(conLaIp['terminal']).toMatchObject({
      mcc: '5813',
      productDescriptionAnswers: { salesLocation: ['fixed'] },
    });
  });

  it('con su carta online, la IP va con los dos canales, cada uno con lo que vende', async () => {
    const llamadas = contestar(
      { estado: 201, cuerpo: { merchantId: 'comercio-9', processors: [] } },
      { estado: 200, cuerpo: {} },
    );
    await tapayaDeVerdad('sk_prueba', undefined)?.darDeAlta(
      { ...datos, suCarta: 'taberna-lur' },
      '203.0.113.42',
    );
    expect(JSON.parse(llamadas[1]?.init.body as string)).toMatchObject({
      capability: 1,
      terminal: { productDescriptionAnswers: { salesLocation: ['fixed'] } },
      online: {
        url: 'https://www.estook.com/carta/taberna-lur',
        productDescriptionAnswers: { fulfilment: ['collection', 'shipping'] },
      },
    });
  });

  it('si no apunta la IP del dueño, el alta sigue hecha, pero se dice (para soporte)', async () => {
    contestar(
      { estado: 201, cuerpo: { merchantId: 'comercio-9', processors: [] } },
      { estado: 409, cuerpo: { errorCode: 'PROC-0003' } },
    );
    const tapaya = tapayaDeVerdad('sk_prueba', undefined);
    expect(await tapaya?.darDeAlta(datos, '203.0.113.42')).toEqual({
      comercio: 'comercio-9',
      ipApuntada: false,
    });
    // Sin IP no se manda nada más, y no se dice nada.
    contestar({ estado: 201, cuerpo: { merchantId: 'comercio-9', processors: [] } });
    expect(await tapaya?.darDeAlta(datos, null)).toEqual({ comercio: 'comercio-9' });
  });

  it('su 422 no crea nada y dice qué campo; lo demás es que no contesta', async () => {
    contestar({ estado: 422, cuerpo: { errors: [{ field: 'iban', message: 'No vale' }] } });
    const tapaya = tapayaDeVerdad('sk_prueba', undefined);
    await expect(tapaya?.darDeAlta(datos, null)).rejects.toBeInstanceOf(TapayaNoLoAcepta);
    contestar({ estado: 500, cuerpo: { message: 'caído' } });
    await expect(tapaya?.darDeAlta(datos, null)).rejects.toBeInstanceOf(TapayaNoContesta);
    contestar({ estado: 404, cuerpo: null });
    await expect(tapaya?.elAlta('comercio-9')).rejects.toBeInstanceOf(TapayaNoContesta);
  });

  it('el 400 de la comisión (lo que contestó a IKATZ el 3-dic) es de nuestro lado, no «no contesta»', async () => {
    contestar({
      estado: 400,
      cuerpo: {
        errorCode: 'API-0001',
        message:
          'Set a default commission profile for every requested processor, or select commission profiles explicitly.',
        errors: null,
      },
    });
    const tapaya = tapayaDeVerdad('sk_prueba', undefined);
    const fallo = await tapaya?.darDeAlta(datos, null).catch((e: unknown) => e);
    expect(fallo).toBeInstanceOf(TapayaSinPreparar);
    expect((fallo as TapayaSinPreparar).estado).toBe(400);
    expect((fallo as TapayaSinPreparar).codigo).toBe('API-0001');
    expect((fallo as TapayaSinPreparar).message).toContain('commission profile');
  });

  it('un 400 con campos del dueño se le marcan; con campos que pone Estook, es nuestro', async () => {
    contestar({
      estado: 400,
      cuerpo: {
        errorCode: 'API-0001',
        message: 'Validation failed',
        errors: [{ field: 'identity.registrationNumber', message: 'Invalid' }],
      },
    });
    const tapaya = tapayaDeVerdad('sk_prueba', undefined);
    await expect(tapaya?.darDeAlta(datos, null)).rejects.toBeInstanceOf(TapayaNoLoAcepta);
    contestar({
      estado: 422,
      cuerpo: { errors: [{ step: 'terminal', field: 'mcc', message: 'Not allowed' }] },
    });
    await expect(tapaya?.darDeAlta(datos, null)).rejects.toBeInstanceOf(TapayaSinPreparar);
  });

  it('una clave que no vale (401) es nuestra en todo, también al mirar cómo va', async () => {
    contestar({ estado: 401, cuerpo: { errorCode: 'API-0002', message: 'Unauthorized' } });
    const tapaya = tapayaDeVerdad('sk_mala', undefined);
    await expect(tapaya?.darDeAlta(datos, null)).rejects.toBeInstanceOf(TapayaSinPreparar);
    await expect(tapaya?.elAlta('comercio-9')).rejects.toBeInstanceOf(TapayaSinPreparar);
    const pdf = { formato: 'application/pdf' as const, bytes: new Uint8Array([0x25, 0x50]) };
    await expect(
      tapaya?.subirUnPapel('comercio-9', { papel: 'cuenta', delantera: pdf }),
    ).rejects.toBeInstanceOf(TapayaSinPreparar);
  });

  it('si el alta se hizo y no llegó la respuesta, volver a darle recupera el comercio', async () => {
    // Un 409 al repetir: el comercio de este local ya está, y se busca por nuestro token.
    const llamadas = contestar(
      { estado: 409, cuerpo: { errorCode: 'API-0010', message: 'Conflict' } },
      {
        estado: 200,
        cuerpo: [
          { merchantId: 'otro', merchantToken: 'local-2' },
          { merchantId: 'comercio-9', merchantToken: 'local-1' },
        ],
      },
    );
    const tapaya = tapayaDeVerdad('sk_prueba', undefined);
    expect(await tapaya?.darDeAlta(datos, null)).toEqual({ comercio: 'comercio-9' });
    expect(llamadas[1]?.url).toBe(
      'https://api.sandbox.tapaya.com/integrator/merchant?includeInactive=true',
    );
    // Sin respuesta (tiempo agotado) y sin comercio: sigue siendo que no contesta.
    vi.stubGlobal('fetch', () => Promise.reject(new DOMException('tarde', 'TimeoutError')));
    await expect(tapaya?.darDeAlta(datos, null)).rejects.toBeInstanceOf(TapayaNoContesta);
    // Un 409 sin comercio de este local: es nuestro, no del dueño.
    contestar(
      { estado: 409, cuerpo: { errorCode: 'API-0010', message: 'Conflict' } },
      { estado: 200, cuerpo: [] },
    );
    await expect(tapaya?.darDeAlta(datos, null)).rejects.toBeInstanceOf(TapayaSinPreparar);
  });

  it('el NIF repetido puede ser este mismo local, con la respuesta perdida: se recupera', async () => {
    const repetido = {
      estado: 422,
      cuerpo: {
        errors: [
          {
            step: 'identity',
            field: 'registrationNumber',
            message: 'A merchant with this registration number is already onboarded.',
            code: EL_NIF_YA_ESTA,
          },
        ],
      },
    };
    const tapaya = tapayaDeVerdad('sk_prueba', undefined);
    contestar(repetido, {
      estado: 200,
      cuerpo: [{ merchantId: 'comercio-9', merchantToken: 'local-1' }],
    });
    expect(await tapaya?.darDeAlta(datos, null)).toEqual({ comercio: 'comercio-9' });
    // Si lo tiene otro local, es que no vale: se marca el NIF, con su código.
    contestar(repetido, {
      estado: 200,
      cuerpo: [{ merchantId: 'comercio-3', merchantToken: 'local-2' }],
    });
    const fallo = await tapaya?.darDeAlta(datos, null).catch((e: unknown) => e);
    expect(fallo).toBeInstanceOf(TapayaNoLoAcepta);
    expect((fallo as TapayaNoLoAcepta).errores[0]).toMatchObject({
      campo: 'registrationNumber',
      codigo: EL_NIF_YA_ESTA,
    });
  });

  it('la oferta de precio: la de por defecto, o la única activa; con varias sin marcar, ninguna', async () => {
    const oferta = (id: string, isDefault: boolean, isEnable = true) => ({
      id,
      isDefault,
      isEnable,
    });
    expect(laOfertaDe([oferta('pruebas', false)])).toBe('pruebas');
    expect(laOfertaDe([oferta('a', false), oferta('b', true)])).toBe('b');
    expect(laOfertaDe([oferta('a', false), oferta('b', false)])).toBeNull();
    expect(laOfertaDe([oferta('retirada', true, false), oferta('viva', false)])).toBe('viva');
    expect(laOfertaDe(null)).toBeNull();

    // Va en el alta como `commissionProfileIds`, leída de las de tienda.
    ofertas = [oferta('9a1c7d3e-0000-4000-8000-000000000001', false)];
    const llamadas = contestar({ estado: 201, cuerpo: { merchantId: 'comercio-9' } });
    const tapaya = tapayaDeVerdad('sk_prueba', undefined);
    await tapaya?.darDeAlta(datos, null);
    expect(JSON.parse(llamadas[0]?.init.body as string)).toMatchObject({
      commissionProfileIds: ['9a1c7d3e-0000-4000-8000-000000000001'],
    });
    // Sin ofertas, no se manda el campo: decide Tapaya con la suya por defecto.
    ofertas = [];
    const sin = contestar({ estado: 201, cuerpo: { merchantId: 'comercio-9' } });
    await tapaya?.darDeAlta(datos, null);
    expect(JSON.parse(sin[0]?.init.body as string)).not.toHaveProperty('commissionProfileIds');
  });

  it('el enlace de una persona: sin correo, con `sendEmail=false`; con correo, sin él', async () => {
    const enlace = 'https://platform.tapaya.com/stakeholder/el-enlace';
    const llamadas = contestar({
      estado: 200,
      cuerpo: { inviteUrl: enlace, expiresAt: '2026-12-10T19:02:22Z' },
    });
    const tapaya = tapayaDeVerdad('sk_prueba', undefined);
    expect(await tapaya?.invitar('comercio-9', 'p1', false)).toEqual({
      como: 'hecho',
      enlace,
      caduca: '2026-12-10T19:02:22Z',
    });
    expect(llamadas[0]?.url).toBe(
      'https://api.sandbox.tapaya.com/integrator/merchant/comercio-9/stakeholder/p1/invite/resend?sendEmail=false',
    );
    expect(llamadas[0]?.init.method).toBe('POST');
    await tapaya?.invitar('comercio-9', 'p1', true);
    expect(llamadas[1]?.url).toBe(
      'https://api.sandbox.tapaya.com/integrator/merchant/comercio-9/stakeholder/p1/invite/resend',
    );
  });

  it('el correo otra vez antes de 10 minutos espera; si ya no le falta nada, «ya está»', async () => {
    const tapaya = tapayaDeVerdad('sk_prueba', undefined);
    contestar({ estado: 409, cuerpo: { errorCode: 'API-0032', message: 'Try after 19:12 UTC' } });
    expect(await tapaya?.invitar('comercio-9', 'p1', true)).toEqual({ como: 'espera' });
    contestar({ estado: 409, cuerpo: { message: 'Nothing left to complete' } });
    expect(await tapaya?.invitar('comercio-9', 'p1', true)).toEqual({ como: 'ya_esta' });
    // Una persona que no tiene, o un enlace que no es suyo: de nuestro lado, nunca se abre.
    contestar({ estado: 404, cuerpo: { message: 'Stakeholder not found' } });
    await expect(tapaya?.invitar('comercio-9', 'p9', false)).rejects.toBeInstanceOf(
      TapayaSinPreparar,
    );
    contestar({ estado: 200, cuerpo: { inviteUrl: 'https://malo.es/x' } });
    await expect(tapaya?.invitar('comercio-9', 'p1', false)).rejects.toBeInstanceOf(
      TapayaSinPreparar,
    );
  });

  it('cómo va: su `onboarding/status`, ya traducido', async () => {
    const llamadas = contestar({
      estado: 200,
      cuerpo: { pipeline: { onboardingTone: 'ended', stage: 'rejected' } },
    });
    const tapaya = tapayaDeVerdad('sk_prueba', 'real');
    expect(await tapaya?.elAlta('comercio-9')).toEqual({
      estado: 'rechazado',
      internet: 'no_pedido',
      motivo: null,
      loQueFalta: [],
    });
    expect(llamadas[0]?.url).toBe(
      'https://api.tapaya.com/integrator/merchant/comercio-9/onboarding/status',
    );
  });
});

describe('el contrato (revisión del 3-dic)', () => {
  /** Lo que contesta Tapaya mientras espera la firma, con la persona que firma. */
  const esperandoLaFirma = (pipeline: Record<string, unknown>) => ({
    pipeline: { missingItems: [], actionRequired: null, ...pipeline },
    stakeholders: [
      {
        personId: 'p1',
        firstName: 'Ane',
        lastName: 'Etxeberria',
        email: 'ane@ejemplo.es',
        isAuthorizedSignatory: true,
        state: 'accepted',
      },
      { personId: 'p2', email: 'socio@ejemplo.es', isAuthorizedSignatory: false },
    ],
  });

  it('esperando la firma, falta algo: firmar el contrato, con el correo de quien firma', () => {
    // Con su tono «el dueño mueve ficha»: antes salía «Necesitamos una cosa más» sin nada.
    const alta = elAltaDe(
      esperandoLaFirma({
        stage: 'waitingForSignature',
        onboardingStage: 'waitingForSignature',
        onboardingTone: 'actionRequired',
        currentStep: 'agreementSigned',
      }),
    );
    expect(alta).toEqual({
      estado: 'falta_algo',
      internet: 'no_pedido',
      motivo: null,
      loQueFalta: [
        {
          item: null,
          codigo: CODIGO_DEL_CONTRATO,
          persona: 'p1',
          nombre: 'ane@ejemplo.es',
          papeles: [],
          texto: null,
          comoSeContesta: null,
          pedido: false,
          deLaPersona: null,
          contrato: 'por_llegar',
        },
      ],
    });
    // Y con su tono «revisando»: igual, que el contrato no lo firma Tapaya.
    expect(
      elAltaDe(esperandoLaFirma({ onboardingTone: 'inProgress', currentStep: 'agreementSigned' }))
        .estado,
    ).toBe('falta_algo');
  });

  it('sin saber quién firma, la línea va sin nadie; sin esperar la firma, no hay línea', () => {
    const sinNadie = elAltaDe({ pipeline: { onboardingStage: 'waitingForSignature' } });
    expect(sinNadie.loQueFalta[0]).toMatchObject({ persona: null, nombre: null });
    expect(esperaLaFirma(null)).toBe(false);
    expect(esperaLaFirma({ onboardingStage: 'processorReview', currentStep: 'kybCheck' })).toBe(
      false,
    );
  });

  it('lo que contestó a IKATZ el 3-dic: firma «hecha» sin firmar (en pruebas), activado', () => {
    // `agreementSigned` sale «done» con `inferred: true` y `currentStep` nulo: no hay contrato.
    const ikatz = {
      pipeline: {
        stage: 'live',
        onboardingStage: 'liveInStore',
        onboardingTone: 'live',
        currentStep: null,
        steps: [{ step: 'agreementSigned', status: 'done', inferred: true }],
        channels: { inStore: 'processing', online: 'notRequested' },
        actionRequired: null,
        missingItems: [],
      },
      stakeholders: [{ personId: 'p1', isAuthorizedSignatory: true, state: 'accepted' }],
    };
    expect(elAltaDe(ikatz)).toEqual({
      estado: 'activado',
      internet: 'no_pedido',
      motivo: null,
      loQueFalta: [],
    });
  });

  it('rechazado manda sobre la firma: no se pide firmar lo que ya no sigue', () => {
    expect(
      elAltaDe(esperandoLaFirma({ stage: 'rejected', currentStep: 'agreementSigned' })),
    ).toEqual({ estado: 'rechazado', internet: 'no_pedido', motivo: null, loQueFalta: [] });
  });

  it('sus cuatro avisos del contrato, en lo que se enseña; los demás no dicen nada', () => {
    expect(contratoDelAviso('merchant.agreement.sent')).toBe('enviado');
    expect(contratoDelAviso('merchant.agreement.signed')).toBe('firmado');
    expect(contratoDelAviso('merchant.agreement.declined')).toBe('rechazado');
    expect(contratoDelAviso('merchant.agreement.canceled')).toBe('caducado');
    expect(contratoDelAviso('merchant.agreement.viewed')).toBeNull();
    expect(contratoDelAviso('merchant.onboarding.approved')).toBeNull();
  });
});

describe('de quién es un dato que no acepta', () => {
  it('lo que escribe el dueño, suyo; lo que pone Estook, nuestro', () => {
    expect(esDatoDelDueno('identity', 'registrationNumber')).toBe(true);
    expect(esDatoDelDueno(null, 'kyb.bankAccounts[0].iban')).toBe(true);
    expect(esDatoDelDueno('kyb', 'individual.nationalityCountryId')).toBe(true);
    expect(esDatoDelDueno('terminal', 'averageItemValue')).toBe(true);
    expect(esDatoDelDueno('terminal', 'mcc')).toBe(false);
    expect(esDatoDelDueno(null, 'terminal.statementDescriptor')).toBe(false);
    expect(esDatoDelDueno(null, 'productDescriptionAnswers.products')).toBe(false);
    expect(esDatoDelDueno(null, 'commissionProfileIds')).toBe(false);
    expect(esDatoDelDueno(null, 'name')).toBe(false);
    expect(esDatoDelDueno(null, 'address.countryId')).toBe(false);
    // Lo que no se reconoce se le enseña al dueño, en vez de esconderlo.
    expect(esDatoDelDueno('kyb', 'algoNuevo')).toBe(true);
  });
});
