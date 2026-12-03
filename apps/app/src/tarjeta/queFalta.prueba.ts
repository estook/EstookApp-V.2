import { describe, expect, it } from 'vitest';
import { CODIGO_DEL_CONTRATO, type LoQueFalta } from './contrato.ts';
import { laCabezaDeLoQueFalta, laCabezaDelActivado, queFalta } from './queFalta.ts';

/**
 * Lo que falta, en palabras de Estook (0161; Richi, 3-dic): **los 16 códigos del proveedor**
 * (su `MissingItem` y su `ActionRequiredItem`), y uno desconocido, cada uno con su título, qué
 * hay que hacer y cómo se hace. Ninguno se queda en «Un dato más del negocio».
 */

const PERSONA = '01a23d49-4912-79cb-ab71-84eb8f16bf89';
const ITEM = '0b7c1a8e-0000-4000-8000-000000000001';

function falta(cambios: Partial<LoQueFalta>): LoQueFalta {
  return {
    item: null,
    codigo: 'document',
    persona: null,
    nombre: null,
    papeles: [],
    texto: null,
    comoSeContesta: null,
    pedido: false,
    ...cambios,
  };
}

const deLaPersona = (enQueVa: NonNullable<LoQueFalta['deLaPersona']>['enQueVa']) =>
  falta({
    codigo: 'stakeholderKyb',
    persona: PERSONA,
    nombre: 'richi@ejemplo.estook.com',
    deLaPersona: { enQueVa, motivo: null, caduca: '2026-12-10T19:02:22Z' },
  });

describe('lo de una persona: se abre su formulario', () => {
  it('si es quien mira, «tus datos»; si no, con su nombre o su correo', () => {
    expect(queFalta(deLaPersona('sin_empezar'), 'Richi@Ejemplo.estook.com')).toMatchObject({
      titulo: 'Faltan tus datos personales',
      como: 'persona',
      esYo: true,
    });
    expect(queFalta(deLaPersona('sin_empezar'), 'otra@ejemplo.estook.com')).toMatchObject({
      titulo: 'Faltan los datos de richi@ejemplo.estook.com',
      como: 'persona',
      esYo: false,
    });
  });

  it('con los datos puestos le faltan los documentos; subidos, no hay nada que hacer', () => {
    expect(queFalta(deLaPersona('datos'), null)).toMatchObject({
      titulo: 'A richi@ejemplo.estook.com le faltan sus documentos',
      como: 'persona',
    });
    expect(queFalta(deLaPersona('papeles'), null).como).toBe('nada');
    expect(queFalta(deLaPersona('aceptada'), null).como).toBe('nada');
  });

  it('rechazada, con el motivo del banco', () => {
    const rechazada = falta({
      ...deLaPersona('rechazada'),
      deLaPersona: { enQueVa: 'rechazada', motivo: 'La foto no se lee', caduca: null },
    });
    expect(queFalta(rechazada, null)).toMatchObject({
      titulo: 'Hay que corregir los datos de richi@ejemplo.estook.com',
      detalle: 'La foto no se lee',
      como: 'persona',
    });
  });

  it('lo guardado antes del 3-dic, sin en qué va, no se trata como de una persona', () => {
    expect(queFalta(falta({ codigo: 'stakeholderInvite', persona: PERSONA }), null).como).toBe(
      'hablando',
    );
  });
});

describe('los 16 códigos y uno nuevo', () => {
  const casos: readonly [string, Partial<LoQueFalta>, string, string][] = [
    ['bankAccount', {}, 'hablando', 'La cuenta donde cobras'],
    ['stakeholders', {}, 'hablando', 'Quién está al frente del negocio'],
    ['partnershipOwners', {}, 'hablando', 'Los socios'],
    ['identityDetails', {}, 'hablando', 'Los datos del DNI'],
    ['passportDetails', {}, 'hablando', 'Los datos del pasaporte'],
    ['fulfillmentTime', {}, 'hablando', 'Cuánto tardas en servir lo que cobras'],
    ['newStakeholder', {}, 'hablando', 'Hay que añadir a una persona'],
    ['bankStatement', { papeles: [5] }, 'papel', 'Que la cuenta es tuya'],
    ['identityDocument', { papeles: [2, 6] }, 'papel', 'El DNI o el NIE'],
    ['proofOfBusiness', { papeles: [8] }, 'papel', 'Que el negocio es tuyo'],
    ['document', { papeles: [3] }, 'papel', 'Un justificante de domicilio'],
    ['document', { item: ITEM, papeles: [99] }, 'papel', 'Un documento que nos piden'],
    ['custom', { item: ITEM, texto: '¿Abrís los lunes?' }, 'texto', '¿Abrís los lunes?'],
    [
      'custom',
      { item: ITEM, texto: 'La licencia de apertura', comoSeContesta: 'file' },
      'papel',
      'La licencia de apertura',
    ],
    ['stakeholderEmail', { item: ITEM }, 'texto', 'El correo'],
    ['stakeholderPhone', { item: ITEM }, 'texto', 'El teléfono'],
    ['stakeholderEmail', {}, 'hablando', 'El correo'],
    ['algoQueAunNoExiste', {}, 'hablando', 'Una cosa más del negocio'],
  ];

  it.each(casos)('%s %j → %s, «%s»', (codigo, cambios, como, titulo) => {
    const que = queFalta(falta({ codigo, ...cambios }), null);
    expect(que.como).toBe(como);
    expect(que.titulo).toBe(titulo);
    // Siempre dice qué hacer, y lo que se habla dice con quién.
    expect(que.detalle).not.toBeNull();
    if (como === 'hablando') expect(que.detalle).toMatch(/Llámanos o escríbenos|banco/);
  });

  it('los de una persona con su `personId` abren su formulario', () => {
    for (const codigo of ['stakeholderInvite', 'stakeholderKyb', 'identityDetails']) {
      expect(
        queFalta(
          falta({
            codigo,
            persona: PERSONA,
            deLaPersona: { enQueVa: 'sin_empezar', motivo: null, caduca: null },
          }),
          null,
        ).como,
      ).toBe('persona');
    }
  });
});

describe('la cabeza cuando falta algo', () => {
  it('solo tus datos: «Falta un paso: tus datos», sin «Contéstalo aquí»', () => {
    expect(laCabezaDeLoQueFalta([deLaPersona('sin_empezar')], 'richi@ejemplo.estook.com')).toEqual({
      titulo: 'Falta un paso: tus datos',
      detalle: 'Ábrelos aquí abajo y rellénalos. Luego lo revisamos.',
      soloPersonas: true,
    });
  });

  it('con un papel o una pregunta, la de siempre', () => {
    expect(
      laCabezaDeLoQueFalta([deLaPersona('sin_empezar'), falta({ papeles: [3] })], null),
    ).toMatchObject({
      titulo: 'Necesitamos 2 cosas más',
      detalle: 'Contéstalo aquí y lo revisamos enseguida',
      soloPersonas: false,
    });
    // Si nada se contesta desde aquí, no se dice «Contéstalo aquí».
    expect(laCabezaDeLoQueFalta([falta({ codigo: 'fulfillmentTime' })], null)).toMatchObject({
      titulo: 'Necesitamos una cosa más',
      detalle: 'Mira aquí abajo qué falta: lo completamos contigo',
    });
  });
});

describe('el contrato (revisión del 3-dic)', () => {
  const contrato = (
    estado: NonNullable<LoQueFalta['contrato']>,
    nombre: string | null = 'richi@ejemplo.estook.com',
  ) => falta({ codigo: CODIGO_DEL_CONTRATO, persona: PERSONA, nombre, contrato: estado });

  it('por firmar: a quién le ha llegado, y sin botón (se firma en el correo)', () => {
    expect(queFalta(contrato('enviado'), 'richi@ejemplo.estook.com')).toEqual({
      titulo: 'Firma el contrato',
      detalle:
        'Te ha llegado por correo a richi@ejemplo.estook.com. Si no lo encuentras, mira en el correo no deseado o llámanos.',
      como: 'firmar',
      papel: null,
      esYo: true,
    });
    expect(queFalta(contrato('por_llegar'), 'otra@ejemplo.estook.com')).toMatchObject({
      titulo: 'Falta que firme richi@ejemplo.estook.com',
      como: 'firmar',
      esYo: false,
    });
    expect(queFalta(contrato('enviado', null), null)).toMatchObject({
      titulo: 'Firma el contrato',
      detalle: expect.stringContaining(
        'Ha llegado por correo a quien firma por el negocio',
      ) as string,
    });
  });

  it('rechazado o caducado: llamar, que desde aquí no se puede reenviar; firmado, nada', () => {
    expect(queFalta(contrato('rechazado'), null)).toMatchObject({
      titulo: 'El contrato se rechazó',
      como: 'hablando',
    });
    expect(queFalta(contrato('caducado'), null)).toMatchObject({
      titulo: 'El contrato caducó sin firmar',
      detalle: 'Llámanos y te mandamos otro.',
      como: 'hablando',
    });
    expect(queFalta(contrato('firmado'), null).como).toBe('nada');
  });

  it('la cabeza dice el contrato, no «Necesitamos una cosa más»', () => {
    expect(laCabezaDeLoQueFalta([contrato('enviado')], null)).toEqual({
      titulo: 'Falta firmar el contrato',
      detalle: 'Es el último paso: firmado, lo activamos',
      soloPersonas: false,
      contrato: true,
    });
    expect(laCabezaDeLoQueFalta([contrato('caducado')], null)).toMatchObject({
      titulo: 'El contrato caducó',
      contrato: true,
    });
    expect(laCabezaDeLoQueFalta([contrato('firmado')], null).titulo).toBe('Contrato firmado');
  });

  it('sin nada en la lista no dice «mira aquí abajo»', () => {
    expect(laCabezaDeLoQueFalta([], null)).toEqual({
      titulo: 'Necesitamos una cosa más',
      detalle: 'Se resuelve mejor hablando: llámanos o escríbenos',
      soloPersonas: false,
    });
  });
});

describe('la cabeza con el cobro activado (Richi, 3-dic)', () => {
  it('sin aparatos no dice «Ya cobras»: dice lo que falta', () => {
    expect(laCabezaDelActivado(0)).toEqual({
      titulo: 'Cobro con tarjeta activado',
      detalle: 'Falta vincular el teléfono con el que cobras',
    });
  });

  it('con un aparato vinculado, ya cobra', () => {
    expect(laCabezaDelActivado(1)).toEqual({
      titulo: 'Ya cobras con tarjeta',
      detalle: 'Con 1 aparato vinculado',
    });
    expect(laCabezaDelActivado(3).detalle).toBe('Con 3 aparatos vinculados');
  });
});
