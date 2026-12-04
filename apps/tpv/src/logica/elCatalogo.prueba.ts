import { describe, expect, it } from 'vitest';
import { PASE_DEL_POSTRE } from '@estook/dominio';
import type { LaMesa, PlatoDeLaCuenta } from '../datos/tipos.ts';
import {
  elPaseDeLaSeccion,
  elTamanoDe,
  lasInicialesDelPlato,
  leerLosTamanos,
} from './elCatalogo.ts';

/** El catálogo de la mesa (0162, entrega 2 · 2): tamaños, iniciales y el pase de cada sección. */
function unaMesa(platos: Partial<PlatoDeLaCuenta>[], pases: LaMesa['pases'] = []): LaMesa {
  return {
    cuentaId: 'c',
    titulo: 'Mesa 2',
    tipo: 'mesa',
    mesaId: 'm',
    personas: 2,
    camarero: 'Ana',
    porPases: true,
    notaParaCocina: null,
    conPrisa: false,
    cocinaLlamaEn: null,
    abierta: true,
    minutos: 24,
    totalCentimos: 0,
    platos: platos.map((p, i) => ({
      id: `l${String(i)}`,
      platoId: 'p',
      menuId: null,
      parteDe: null,
      nombre: 'Plato',
      cantidad: 1,
      precioCentimos: 1000,
      destino: 'cocina',
      pase: 1,
      nota: null,
      estado: 'en_marcha',
      salioEn: null,
      motivoDeQuitar: null,
      vuelve: null,
      ...p,
    })),
    pases,
    loSiguiente: { que: 'pedir' },
  };
}

describe('los tres tamaños, por sección y en este aparato', () => {
  it('de fábrica, Normal', () => {
    expect(elTamanoDe(leerLosTamanos(null), 'carnes')).toBe('normal');
  });

  it('lo guardado de cada sección se respeta', () => {
    const tamanos = leerLosTamanos('{"postres":"grande","vinos":"lista"}');
    expect(elTamanoDe(tamanos, 'postres')).toBe('grande');
    expect(elTamanoDe(tamanos, 'vinos')).toBe('lista');
    expect(elTamanoDe(tamanos, 'carnes')).toBe('normal');
  });

  it('lo que no es un tamaño, o no se lee, vuelve a Normal sin romper la mesa', () => {
    expect(leerLosTamanos('{"postres":"enorme","vinos":3}')).toEqual({});
    expect(leerLosTamanos('esto no es')).toEqual({});
    expect(leerLosTamanos('["grande"]')).toEqual({});
  });
});

describe('las iniciales de un plato sin foto', () => {
  it('la primera letra de sus dos primeras palabras con sentido, como en la maqueta', () => {
    expect(lasInicialesDelPlato('Carrillera al vino')).toBe('CV');
    expect(lasInicialesDelPlato('Costillas a la barbacoa')).toBe('CB');
    expect(lasInicialesDelPlato('Tarta de queso')).toBe('TQ');
    expect(lasInicialesDelPlato('Coca-Cola')).toBe('CC');
  });

  it('una palabra, una letra; y nunca vacío', () => {
    expect(lasInicialesDelPlato('Brownie')).toBe('B');
    expect(lasInicialesDelPlato('ñoquis caseros')).toBe('ÑC');
    expect(lasInicialesDelPlato('  ')).toBe('·');
  });
});

describe('al tocar una sección se marca su pase (la maqueta de cristal)', () => {
  it('lo de beber, a Bebidas; los postres, al Postre', () => {
    const mesa = unaMesa([]);
    expect(elPaseDeLaSeccion('bebida', 2, mesa, [])).toBe('bebidas');
    expect(elPaseDeLaSeccion('postre', 1, mesa, [])).toBe(PASE_DEL_POSTRE);
  });

  it('con el postre ya marchado, los postres van al pase que se añade', () => {
    const mesa = unaMesa(
      [{ pase: PASE_DEL_POSTRE }],
      [{ numero: PASE_DEL_POSTRE, marchadoEn: 'ya', haSalido: false }],
    );
    expect(elPaseDeLaSeccion('postre', 1, mesa, [])).toBe(3);
  });

  it('la comida se queda en el pase que eligió el camarero, si sigue abierto', () => {
    const mesa = unaMesa([{ pase: 1 }], [{ numero: 1, marchadoEn: 'ya', haSalido: false }]);
    expect(elPaseDeLaSeccion('comida', 2, mesa, [])).toBe(2);
  });

  it('viniendo de Bebidas, del Postre o de un pase cerrado, la comida va a la de la comida', () => {
    const mesa = unaMesa([{ pase: 1 }], [{ numero: 1, marchadoEn: 'ya', haSalido: false }]);
    expect(elPaseDeLaSeccion('comida', 'bebidas', mesa, [])).toBe(2);
    expect(elPaseDeLaSeccion('comida', PASE_DEL_POSTRE, mesa, [])).toBe(2);
    expect(elPaseDeLaSeccion('comida', 1, mesa, [])).toBe(2);
  });
});
