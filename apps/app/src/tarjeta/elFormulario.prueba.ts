import { describe, expect, it } from 'vitest';
import {
  edad,
  ibanBonito,
  ibanValido,
  laEntrada,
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

  it('de una sociedad, cada persona solo con su correo y lo que hace', () => {
    const sociedad: Formulario = {
      ...autonomo,
      forma: 'sociedad',
      nif: 'B12345674',
      personas: [
        { correo: 'ane@ejemplo.es', administra: true, socio: true, firma: true },
        { correo: 'jon@ejemplo.es', administra: false, socio: true, firma: false },
      ],
      papeles: { cuenta: [jpg] },
    };
    expect(papelesQueSePiden(sociedad)).toEqual({
      obligatorios: ['cuenta'],
      opcionales: ['sociedad'],
    });
    expect(loQueFaltaEnElPaso(1, sociedad, HOY)).toEqual({});
    expect(laEntrada(sociedad)['personas']).toEqual([
      { correo: 'ane@ejemplo.es', socio: true, administrador: true, firma: true, contacto: true },
      {
        correo: 'jon@ejemplo.es',
        socio: true,
        administrador: false,
        firma: false,
        contacto: false,
      },
    ]);
    expect(papelesParaSubir(sociedad).map((p) => p.papel)).toEqual(['cuenta']);
  });

  it('con pasaporte se pide la hoja de la foto, no las dos caras del DNI', () => {
    expect(papelesQueSePiden({ forma: 'autonomo', documento: 'pasaporte' }).obligatorios[0]).toBe(
      'pasaporte',
    );
  });
});
