import { describe, expect, it } from 'vitest';
import { losAjustesDeSerie } from '@estook/dominio';
import {
  comoVaLaTraduccion,
  conLaLengua,
  lasLenguasEnCorto,
  loQueFalta,
  loQueSeEnsenaEnCorto,
  paraGuardar,
  type LaCartaOnlineDelLocal,
} from './laCartaOnline.ts';

const conSecciones = (cuantas: number) =>
  ({
    carta: {
      secciones: Array.from({ length: cuantas }, (_, i) => ({ id: String(i) })),
    } as unknown as LaCartaOnlineDelLocal['carta'],
  }) satisfies Pick<LaCartaOnlineDelLocal, 'carta'>;
const serie = losAjustesDeSerie(false);

describe('lo que se enseña en el QR, en una línea', () => {
  it('toda la carta, con lo demás y sus idiomas', () => {
    expect(
      loQueSeEnsenaEnCorto(conSecciones(6), {
        ...serie,
        menuDelDia: true,
        alergenos: true,
        idiomas: true,
      }),
    ).toEqual({
      titulo: 'Toda la carta',
      nota: '6 secciones, menú del día y alérgenos · en castellano e inglés',
    });
  });

  it('con alguna quitada dice cuántas, y sin nada más no se queda una coma suelta', () => {
    expect(
      loQueSeEnsenaEnCorto(conSecciones(2), {
        ...serie,
        ocultas: ['1'],
        menuDelDia: false,
        alergenos: false,
        idiomas: false,
      }),
    ).toEqual({ titulo: '1 de tus 2 secciones', nota: '1 sección · en castellano' });
  });
});

describe('las lenguas de la carta (0266)', () => {
  const conTodo = { ...serie, lenguas: ['es', 'en'] as const };

  it('se dicen en castellano, y en su orden', () => {
    expect(lasLenguasEnCorto({ ...serie, lenguas: ['es'] })).toBe('castellano');
    expect(lasLenguasEnCorto({ ...serie, lenguas: ['en', 'es', 'ca'] })).toBe(
      'castellano, catalán e inglés',
    );
    expect(lasLenguasEnCorto({ ...serie, lenguas: ['es', 'eu'] })).toBe('castellano y euskera');
  });

  it('poner una no quita las demás, y quitar el inglés lo dice también como antes', () => {
    const conCatalan = { ...conTodo, ...conLaLengua(conTodo, 'ca', true) };
    expect(paraGuardar(conCatalan)).toMatchObject({
      idiomas: true,
      idiomas_elegidos: ['en', 'ca'],
    });
    const sinIngles = { ...conCatalan, ...conLaLengua(conCatalan, 'en', false) };
    expect(paraGuardar(sinIngles)).toMatchObject({ idiomas: false, idiomas_elegidos: ['ca'] });
  });

  it('con una API de antes, solo el inglés, y no se le manda lo que no entiende', () => {
    expect(conLaLengua(serie, 'ca', true)).toEqual({});
    expect(conLaLengua(serie, 'en', false)).toEqual({ idiomas: false });
    expect(paraGuardar(serie)).not.toHaveProperty('idiomas_elegidos');
  });

  it('lo que falta es de las lenguas puestas', () => {
    const datos = {
      ingles: { textos: [], faltan: 5 },
      otras: { ca: { textos: [], faltan: 3 } },
    };
    expect(loQueFalta(datos, ['es', 'ca'])).toBe(3);
    expect(loQueFalta(datos, ['es', 'ca', 'en'])).toBe(8);
    expect(loQueFalta({ ingles: datos.ingles }, ['es', 'en'])).toBe(5);
  });

  it('mientras falta algo por traducir, se dice; y entera, nada (0268)', () => {
    const con = (faltan: number, fogon = true) => ({
      ingles: { textos: [], faltan },
      otras: {},
      fogon,
    });
    expect(comoVaLaTraduccion(con(0), 'en', false)).toBeNull();
    expect(comoVaLaTraduccion(con(12), 'en', false)).toBe('Traduciendo. Faltan 12 textos');
    expect(comoVaLaTraduccion(con(1), 'en', true)).toBe(
      'Falta 1 texto. Se vuelve a probar cada hora',
    );
    expect(comoVaLaTraduccion(con(12, false), 'en', false)).toMatch(/escríbelos tú$/);
  });
});
