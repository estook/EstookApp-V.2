import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  elAltaDe,
  loQueNoAceptaDe,
  tapayaDeVerdad,
  TapayaNoContesta,
  TapayaNoLoAcepta,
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
        documento: { tipo: 'dni', numero: '12345678Z', caduca: '2030-01-01' },
        domicilio: { linea1: 'Calle Alta 1', ciudad: 'Bilbao', codigoPostal: '48002' },
        socio: true,
        administrador: true,
        firma: true,
        contacto: true,
        porcentaje: 100,
      },
    ],
    cuenta: { iban: 'es91 2100 0418 4502 0005 1332', titular: 'Ane Etxeberria Goñi' },
    ticketMedio: 1240,
    alMes: 2_400_000,
    aparatos: 2,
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
      motivo: 'Falta el domicilio',
      loQueFalta: [{ code: 'document' }],
    });
    expect(elAltaDe({})).toEqual({ estado: 'revisando', motivo: null, loQueFalta: [] });
    expect(
      elAltaDe({ pipeline: { onboardingTone: 'live', channels: { inStore: 'processing' } } }),
    ).toEqual({ estado: 'activado', motivo: null, loQueFalta: [] });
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
    cuenta: { iban: 'ES9121000418450200051332', titular: 'Lur S.L.' },
    ticketMedio: 1200,
    alMes: 1_000_000,
    aparatos: 1,
  };

  function contestar(...respuestas: { estado: number; cuerpo: unknown }[]) {
    const llamadas: { url: string; init: RequestInit }[] = [];
    let i = 0;
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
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

  it('el alta: la clave tal cual, a su API de pruebas, y luego la IP del dueño', async () => {
    const llamadas = contestar(
      { estado: 201, cuerpo: { merchantId: 'comercio-9', processors: [] } },
      { estado: 200, cuerpo: {} },
    );
    const tapaya = tapayaDeVerdad('sk_prueba', undefined);
    expect(await tapaya?.darDeAlta(datos, '203.0.113.42')).toEqual({ comercio: 'comercio-9' });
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
    expect(JSON.parse(llamadas[1]?.init.body as string)).not.toHaveProperty('final');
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

  it('cómo va: su `onboarding/status`, ya traducido', async () => {
    const llamadas = contestar({
      estado: 200,
      cuerpo: { pipeline: { onboardingTone: 'ended', stage: 'rejected' } },
    });
    const tapaya = tapayaDeVerdad('sk_prueba', 'real');
    expect(await tapaya?.elAlta('comercio-9')).toEqual({
      estado: 'rechazado',
      motivo: null,
      loQueFalta: [],
    });
    expect(llamadas[0]?.url).toBe(
      'https://api.tapaya.com/integrator/merchant/comercio-9/onboarding/status',
    );
  });
});
