import { describe, expect, it } from 'vitest';
import type { LaMesa, PlatoDeLaCuenta } from '../datos/tipos.ts';
import { PASE_DEL_POSTRE } from '@estook/dominio';
import {
  comoVaElPase,
  elNombreDeLaPestana,
  elNumeroDelPase,
  elPaseDeLaComida,
  elPaseQueSeAnade,
  laPestanaDeFabrica,
  laPestanaQueVale,
  lasPestanasDeLosPases,
  losPasesQueSeEligen,
} from './losPases.ts';

/** Las pestañas de los pases encima de la cuenta (T2, Anexo 11.10 y 11.15). */
function unaMesa(platos: Partial<PlatoDeLaCuenta>[], pases: LaMesa['pases'] = []): LaMesa {
  return {
    cuentaId: 'c',
    titulo: 'Mesa 6',
    tipo: 'mesa',
    mesaId: 'm',
    personas: 2,
    camarero: 'Sara',
    porPases: true,
    notaParaCocina: null,
    conPrisa: false,
    cocinaLlamaEn: null,
    abierta: true,
    minutos: 10,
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

describe('los pases en pestañas', () => {
  it('un plato no está atado a un pase (28-oct): ni se puede saber desde su página', async () => {
    const losPases = await import('./losPases.ts');
    expect('laPestanaDeLaPagina' in losPases).toBe(false);
  });

  it('Bebidas no es un pase, y el postre es el 9 por dentro, siempre el último', () => {
    expect(elNumeroDelPase('bebidas')).toBeNull();
    expect(elNumeroDelPase(2)).toBe(2);
    expect(PASE_DEL_POSTRE).toBe(9);
    expect(elNombreDeLaPestana(PASE_DEL_POSTRE)).toBe('Postre');
    expect(elNombreDeLaPestana(1)).toBe('P1');
  });

  it('las cinco pestañas: Bebidas · P1 · P2 · Postre · P3', () => {
    expect(lasPestanasDeLosPases(unaMesa([]))).toEqual(['bebidas', 1, 2, PASE_DEL_POSTRE, 3]);
  });

  it('«Extra» es P3, y en cuanto se marcha pasa a P4 (Richi, 4-dic)', () => {
    const conP3 = unaMesa([{ pase: 3 }], [{ numero: 3, marchadoEn: null, haSalido: false }]);
    expect(elPaseQueSeAnade(conP3)).toBe(3);
    const marchado = unaMesa([{ pase: 3 }], [{ numero: 3, marchadoEn: 'ya', haSalido: false }]);
    expect(elPaseQueSeAnade(marchado)).toBe(4);
    expect(lasPestanasDeLosPases(marchado).at(-1)).toBe(4);
  });

  it('lo marchado se cierra: no se elige, y la marcada pasa sola al que se añade', () => {
    const conP1 = unaMesa([{ pase: 1 }], [{ numero: 1, marchadoEn: 'ya', haSalido: false }]);
    expect(losPasesQueSeEligen(conP1)).toEqual([2, 3, PASE_DEL_POSTRE]);
    expect(laPestanaQueVale(conP1, 1)).toBe(3);
    expect(laPestanaQueVale(conP1, 2)).toBe(2);
    expect(laPestanaQueVale(conP1, 'bebidas')).toBe('bebidas');
  });

  it('la comida va al último abierto con algo, y nunca a uno cerrado ni al postre', () => {
    expect(elPaseDeLaComida(unaMesa([]))).toBe(1);
    const p1Fuera = unaMesa([{ pase: 1 }], [{ numero: 1, marchadoEn: 'ya', haSalido: false }]);
    expect(elPaseDeLaComida(p1Fuera)).toBe(2);
    const conPostre = unaMesa(
      [
        { pase: 2, estado: 'en_espera' },
        { pase: PASE_DEL_POSTRE, estado: 'en_espera' },
      ],
      [
        { numero: 2, marchadoEn: null, haSalido: false },
        { numero: PASE_DEL_POSTRE, marchadoEn: null, haSalido: false },
      ],
    );
    expect(elPaseDeLaComida(conPostre)).toBe(2);
    const losDosFuera = unaMesa(
      [{ pase: 1 }, { pase: 2 }],
      [
        { numero: 1, marchadoEn: 'ya', haSalido: true },
        { numero: 2, marchadoEn: 'ya', haSalido: false },
      ],
    );
    expect(elPaseDeLaComida(losDosFuera)).toBe(3);
  });

  it('una mesa sin nada empieza en Bebidas; con P1 fuera, en P2', () => {
    expect(laPestanaDeFabrica(unaMesa([]))).toBe('bebidas');
    const conElPrimeroFuera = unaMesa(
      [{ pase: 1, estado: 'salio' }],
      [{ numero: 1, marchadoEn: 'ya', haSalido: true }],
    );
    expect(laPestanaDeFabrica(conElPrimeroFuera)).toBe(2);
  });

  it('cada pestaña dice cómo va su pase', () => {
    const mesa = unaMesa(
      [{ pase: 1 }, { pase: 2, estado: 'en_espera' }],
      [
        { numero: 1, marchadoEn: 'ya', haSalido: true },
        { numero: 2, marchadoEn: null, haSalido: false },
      ],
    );
    expect(comoVaElPase(mesa, 1)).toBe('salio');
    expect(comoVaElPase(mesa, 2)).toBe('en_espera');
    expect(comoVaElPase(mesa, 3)).toBeNull();
  });
});
