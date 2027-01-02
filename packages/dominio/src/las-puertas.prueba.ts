import { describe, expect, it } from 'vitest';
import {
  COMO_SE_DICE_LO_QUE_FALTA,
  LO_QUE_FALTA_PARA_VENDER,
  esLoQueFaltaParaVender,
  faltanSusAlergenos,
  loQueFaltaDeQuienVende,
} from './las-puertas.ts';

const ENTERO = {
  nif: 'B12345674',
  telefono: '600 11 22 33',
  correo: 'hola@barcentro.es',
};

describe('lo que falta para vender', () => {
  it('cada cosa se dice con sus palabras', () => {
    for (const falta of LO_QUE_FALTA_PARA_VENDER) {
      expect(COMO_SE_DICE_LO_QUE_FALTA[falta]).toMatch(/^(Faltan?|Donde) .+\.$/);
    }
  });

  it('solo valen las que dice la base', () => {
    expect(esLoQueFaltaParaVender('falta_la_serie')).toBe(true);
    expect(esLoQueFaltaParaVender('otra_cosa')).toBe(false);
    expect(esLoQueFaltaParaVender(null)).toBe(false);
  });
});

describe('quién vende por internet', () => {
  it('con todo puesto, no falta nada', () => {
    expect(loQueFaltaDeQuienVende(ENTERO)).toEqual([]);
  });

  it('dice cada cosa que falta, y un espacio no cuenta como puesto', () => {
    expect(loQueFaltaDeQuienVende({ ...ENTERO, nif: null })).toEqual(['empresa']);
    expect(loQueFaltaDeQuienVende({ ...ENTERO, telefono: '  ' })).toEqual(['telefono']);
    expect(loQueFaltaDeQuienVende({ nif: null, telefono: null, correo: null })).toEqual([
      'empresa',
      'telefono',
      'correo',
    ]);
  });
});

describe('los alérgenos de un plato', () => {
  const plato = { alergenos: [], deLaReceta: [], sinAlergenos: false, categoria: 'alimento' };

  it('sin ninguno puesto no quiere decir que no lleve: le faltan', () => {
    expect(faltanSusAlergenos(plato)).toBe(true);
    expect(faltanSusAlergenos({ ...plato, categoria: null })).toBe(true);
  });

  it('con uno, con los de su receta, o diciendo que no lleva ninguno, no faltan', () => {
    expect(faltanSusAlergenos({ ...plato, alergenos: ['gluten'] })).toBe(false);
    expect(faltanSusAlergenos({ ...plato, deLaReceta: ['huevos'] })).toBe(false);
    expect(faltanSusAlergenos({ ...plato, sinAlergenos: true })).toBe(false);
  });

  it('un refresco no se pregunta; una cerveza o un vino, sí', () => {
    expect(faltanSusAlergenos({ ...plato, categoria: 'bebida_refrescante' })).toBe(false);
    expect(faltanSusAlergenos({ ...plato, categoria: 'bebida_refrescante_azucarada' })).toBe(false);
    expect(faltanSusAlergenos({ ...plato, categoria: 'bebida_alcoholica' })).toBe(true);
  });
});
