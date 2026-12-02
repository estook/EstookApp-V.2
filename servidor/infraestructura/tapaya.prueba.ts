import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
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
