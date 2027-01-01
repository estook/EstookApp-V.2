import { describe, expect, it } from 'vitest';
import {
  edad,
  ibanBonito,
  ibanValido,
  laEntrada,
  losCamposQueNoAcepta,
  loQueFaltaEnElPaso,
  papelesParaSubir,
  papelesQueSePiden,
  type Formulario,
} from './elFormulario.ts';

const HOY = '2026-12-03';

const jpg = { mime: 'image/jpeg' as const, base64: 'AAAA', nombre: 'foto.jpg' };

const autonomo: Formulario = {
  forma: 'autonomo',
  nombreFiscal: 'Elena Prueba Costa',
  nif: '12345678Z',
  correo: 'elena@ejemplo.es',
  telefono: '+34 600 000 000',
  calle: 'Paseo Marítimo 1',
  codigoPostal: '29016',
  ciudad: 'Málaga',
  provincia: 'Málaga',
  nombre: 'Elena',
  apellidos: 'Prueba Costa',
  nacimiento: '1985-03-02',
  nacionalidad: 'ES',
  documento: 'dni',
  numero: '12345678z',
  caduca: '2031-01-01',
  domicilioIgual: true,
  domCalle: '',
  domCodigoPostal: '',
  domCiudad: '',
  personas: [],
  iban: 'ES91 2100 0418 4502 0005 1332',
  titular: 'Elena Prueba Costa',
  banco: 'CaixaBank',
  bic: 'caix es bb xxx',
  empleados: '3',
  facturacion: 18_000_000,
  constituida: '2021-02-01',
  balance: 1_200_000,
  nacioEn: 'ES',
  expedidoEn: '',
  ticketMedio: 1850,
  alMes: 3_000_000,
  aparatos: '2',
  papeles: { identidad: [jpg, jpg], domicilio: [jpg], cuenta: [jpg], negocio: [jpg] },
  acepta: true,
};

describe('el formulario del cobro con tarjeta', () => {
  it('el IBAN: con su control, y de cuatro en cuatro', () => {
    expect(ibanValido('ES91 2100 0418 4502 0005 1332')).toBe(true);
    expect(ibanValido('ES92 2100 0418 4502 0005 1332')).toBe(false);
    expect(ibanValido('PT50 0002 0123 1234 5678 9015 4')).toBe(false);
    expect(ibanBonito('es9121000418450200051332')).toBe('ES91 2100 0418 4502 0005 1332');
  });

  it('la edad, el día del cumpleaños y el de antes', () => {
    expect(edad('2008-12-03', HOY)).toBe(18);
    expect(edad('2008-12-04', HOY)).toBe(17);
  });

  it('un autónomo bien rellenado no tiene nada pendiente en ningún paso', () => {
    for (const paso of [0, 1, 2, 3]) expect(loQueFaltaEnElPaso(paso, autonomo, HOY)).toEqual({});
  });

  it('dice qué falta, campo a campo', () => {
    const mal = {
      ...autonomo,
      nif: 'B12345674',
      caduca: '2026-01-01',
      iban: 'ES00 1234',
      papeles: { identidad: [jpg] },
      acepta: false,
    };
    expect(Object.keys(loQueFaltaEnElPaso(0, mal, HOY))).toEqual(['nif']);
    expect(loQueFaltaEnElPaso(1, mal, HOY)['caduca']).toMatch(/caducado/);
    expect(Object.keys(loQueFaltaEnElPaso(2, mal, HOY))).toEqual(['iban']);
    expect(loQueFaltaEnElPaso(3, mal, HOY)).toMatchObject({
      identidad: 'Falta la otra cara.',
      domicilio: 'Falta este.',
      acepta: expect.any(String) as string,
    });
  });

  it('lo que se manda: el autónomo entero, el IBAN limpio y el DNI en mayúsculas', () => {
    const entrada = laEntrada(autonomo);
    expect(entrada).toMatchObject({
      forma: 'autonomo',
      cuenta: { iban: 'ES9121000418450200051332' },
      aparatos: 2,
      acepta_las_condiciones: true,
    });
    const [el] = entrada['personas'] as { documento: { numero: string }; domicilio: unknown }[];
    expect(el?.documento.numero).toBe('12345678Z');
    expect(el?.domicilio).toEqual(entrada['direccion']);
  });

  it('lo que pide el proveedor del autónomo: cargo, parte, nacimiento, cifras, banco y BIC', () => {
    const entrada = laEntrada(autonomo);
    expect(entrada['cuenta']).toEqual({
      iban: 'ES9121000418450200051332',
      titular: 'Elena Prueba Costa',
      bic: 'CAIXESBBXXX',
      banco: 'CaixaBank',
    });
    // El balance también: Tapaya se lo pide al autónomo (lo que vale lo que tiene en el negocio).
    expect(entrada['cifras']).toEqual({
      empleados: 3,
      facturacion: 18_000_000,
      constituida: '2021-02-01',
      balance: 1_200_000,
    });
    const [el] = entrada['personas'] as Record<string, unknown>[];
    expect(el).toMatchObject({ cargo: 'Titular', porcentaje: 100, nacio_en: 'ES' });
    // Con DNI no hay lugar de expedición que mandar.
    expect(el).not.toHaveProperty('expedido_en');
  });

  it('con pasaporte, dónde se expidió: se pide y se manda', () => {
    const conPasaporte: Formulario = { ...autonomo, documento: 'pasaporte', numero: 'PAB123456' };
    expect(loQueFaltaEnElPaso(1, conPasaporte, HOY)['expedidoEn']).toMatch(/pasaporte/);
    const bien = { ...conPasaporte, expedidoEn: ' Lisboa ' };
    expect(loQueFaltaEnElPaso(1, bien, HOY)).toEqual({});
    const [el] = laEntrada(bien)['personas'] as Record<string, unknown>[];
    expect(el?.['expedido_en']).toBe('Lisboa');
  });

  it('las cifras, el país de nacimiento, el banco y el BIC se piden', () => {
    const vacio: Formulario = {
      ...autonomo,
      empleados: '',
      facturacion: null,
      constituida: '',
      balance: null,
      nacioEn: '',
      banco: ' ',
      bic: '',
    };
    expect(Object.keys(loQueFaltaEnElPaso(0, vacio, HOY))).toEqual([
      'empleados',
      'facturacion',
      'constituida',
      'balance',
    ]);
    expect(loQueFaltaEnElPaso(0, vacio, HOY)['constituida']).toMatch(/Hacienda/);
    expect(loQueFaltaEnElPaso(0, vacio, HOY)['balance']).toMatch(/negocio/);
    expect(Object.keys(loQueFaltaEnElPaso(1, vacio, HOY))).toEqual(['nacioEn']);
    expect(Object.keys(loQueFaltaEnElPaso(2, vacio, HOY))).toEqual(['banco', 'bic']);
    // Un BIC de fuera de España, o mal escrito, no vale; con espacios y en minúsculas, sí.
    expect(loQueFaltaEnElPaso(2, { ...autonomo, bic: 'DEUTDEFFXXX' }, HOY)['bic']).toMatch(
      /España/,
    );
    expect(loQueFaltaEnElPaso(2, { ...autonomo, bic: 'CAIXES' }, HOY)).toHaveProperty('bic');
    expect(loQueFaltaEnElPaso(2, { ...autonomo, bic: 'bsch es mm' }, HOY)).toEqual({});
    // Una fecha que no ha llegado no es la de un alta.
    expect(loQueFaltaEnElPaso(0, { ...autonomo, constituida: '2027-01-01' }, HOY)).toHaveProperty(
      'constituida',
    );
  });

  it('de una sociedad, cada persona con su correo, lo que hace, su cargo y su parte', () => {
    const sociedad: Formulario = {
      ...autonomo,
      forma: 'sociedad',
      nif: 'B12345674',
      personas: [
        {
          correo: 'ane@ejemplo.es',
          administra: true,
          socio: true,
          firma: true,
          cargo: 'Administradora única',
          porcentaje: '60',
        },
        {
          correo: 'jon@ejemplo.es',
          administra: false,
          socio: true,
          firma: false,
          cargo: 'Socio',
          porcentaje: '40,5',
        },
      ],
      constituida: '2019-05-20',
      balance: 25_000_000,
      papeles: { cuenta: [jpg] },
    };
    expect(papelesQueSePiden(sociedad)).toEqual({
      obligatorios: ['cuenta'],
      opcionales: ['sociedad'],
    });
    expect(loQueFaltaEnElPaso(0, sociedad, HOY)).toEqual({});
    expect(loQueFaltaEnElPaso(1, sociedad, HOY)).toEqual({});
    expect(laEntrada(sociedad)['personas']).toEqual([
      {
        correo: 'ane@ejemplo.es',
        socio: true,
        administrador: true,
        firma: true,
        contacto: true,
        cargo: 'Administradora única',
        porcentaje: 60,
      },
      {
        correo: 'jon@ejemplo.es',
        socio: true,
        administrador: false,
        firma: false,
        contacto: false,
        cargo: 'Socio',
        porcentaje: 40.5,
      },
    ]);
    expect(laEntrada(sociedad)['cifras']).toEqual({
      empleados: 3,
      facturacion: 18_000_000,
      constituida: '2019-05-20',
      balance: 25_000_000,
    });
    // Sin cargo, o socio sin parte, no se sigue; sin balance, tampoco.
    const aMedias: Formulario = {
      ...sociedad,
      balance: null,
      personas: sociedad.personas.map((p) => ({ ...p, cargo: '', porcentaje: '' })),
    };
    expect(Object.keys(loQueFaltaEnElPaso(0, aMedias, HOY))).toEqual(['balance']);
    expect(Object.keys(loQueFaltaEnElPaso(1, aMedias, HOY))).toEqual([
      'cargo0',
      'porcentaje0',
      'cargo1',
      'porcentaje1',
    ]);
    // Quien no es socio no tiene parte: no se le pide y se manda 0.
    const sinParte: Formulario = {
      ...sociedad,
      personas: sociedad.personas.slice(0, 1).map((p) => ({ ...p, socio: false, porcentaje: '' })),
    };
    expect(loQueFaltaEnElPaso(1, sinParte, HOY)).toEqual({});
    expect((laEntrada(sinParte)['personas'] as { porcentaje: number }[])[0]?.porcentaje).toBe(0);
    expect(papelesParaSubir(sociedad).map((p) => p.papel)).toEqual(['cuenta']);
  });

  it('con pasaporte se pide la hoja de la foto, no las dos caras del DNI', () => {
    expect(papelesQueSePiden({ forma: 'autonomo', documento: 'pasaporte' }).obligatorios[0]).toBe(
      'pasaporte',
    );
  });
});

describe('lo que el proveedor no acepta, marcado en su campo', () => {
  it('cada campo de su alta va a su paso y a su casilla', () => {
    const campos = [
      { paso: 'identity', campo: 'registrationNumber', mensaje: 'Invalid' },
      { paso: null, campo: 'kyb.bankAccounts[0].iban', mensaje: 'Invalid' },
      { paso: 'kyb', campo: 'individual.dateOfBirth', mensaje: 'Invalid' },
      { paso: 'kyb', campo: 'individual.address.postalCode', mensaje: 'Invalid' },
      { paso: 'address', campo: 'city', mensaje: 'Invalid' },
      { paso: 'terminal', campo: 'expectedMonthlyTurnover', mensaje: 'Invalid' },
    ];
    expect(losCamposQueNoAcepta(campos, autonomo)).toEqual([
      { paso: 0, campo: 'nif' },
      { paso: 2, campo: 'iban' },
      { paso: 1, campo: 'nacimiento' },
      // Con el domicilio igual que el negocio, se marca la dirección del negocio.
      { paso: 0, campo: 'codigoPostal' },
      { paso: 0, campo: 'ciudad' },
      { paso: 2, campo: 'alMes' },
    ]);
    expect(
      losCamposQueNoAcepta([{ campo: 'kyb.individual.address.line1' }], {
        ...autonomo,
        domicilioIgual: false,
      }),
    ).toEqual([{ paso: 1, campo: 'domCalle' }]);
  });

  it('de una sociedad, el correo de cada persona; lo que no es del formulario no se marca', () => {
    expect(
      losCamposQueNoAcepta(
        [
          { campo: 'kyb.company.people[1].email' },
          { campo: 'kyb.company.people[0].role' },
          { campo: 'algoQueNoConocemos' },
        ],
        { ...autonomo, forma: 'sociedad' },
      ),
    ).toEqual([
      { paso: 1, campo: 'persona1' },
      { paso: 1, campo: 'personas' },
    ]);
    expect(losCamposQueNoAcepta(null, autonomo)).toEqual([]);
    // Con su porqué, si se sabe: el NIF que ya cobra en otro local.
    expect(
      losCamposQueNoAcepta(
        [{ paso: 'identity', campo: 'registrationNumber', porque: 'Ya está en tu otro local.' }],
        autonomo,
      ),
    ).toEqual([{ paso: 0, campo: 'nif', porque: 'Ya está en tu otro local.' }]);
  });

  it('el 422 de IKATZ del 3-dic: cada campo que pidió, en su casilla', () => {
    const campos = [
      'terminal.productDescriptionAnswers.giftVouchers',
      'company.people[0].ownershipPercentage',
      'company.people[0].title',
      'identity.incorporationDate',
      'business.numberOfEmployees',
      'business.annualTurnover',
      'business.balanceSheetTotal',
      'kyb.bankAccount.bic',
      'kyb.bankAccount.bankName',
    ].map((campo) => ({ campo }));
    expect(losCamposQueNoAcepta(campos, { ...autonomo, forma: 'sociedad' })).toEqual([
      // Lo de las tarjetas regalo lo pone Estook: no es de ninguna casilla.
      { paso: 1, campo: 'porcentaje0' },
      { paso: 1, campo: 'cargo0' },
      { paso: 0, campo: 'constituida' },
      { paso: 0, campo: 'empleados' },
      { paso: 0, campo: 'facturacion' },
      { paso: 0, campo: 'balance' },
      { paso: 2, campo: 'bic' },
      { paso: 2, campo: 'banco' },
    ]);
    expect(
      losCamposQueNoAcepta(
        [
          { campo: 'kyb.individual.placeOfBirthCountryId' },
          { campo: 'kyb.individual.passportPlaceOfIssue' },
        ],
        autonomo,
      ),
    ).toEqual([
      { paso: 1, campo: 'nacioEn' },
      { paso: 1, campo: 'expedidoEn' },
    ]);
  });
});
