import { describe, expect, it } from 'vitest';
import {
  laComisionEnPalabras,
  loMismoEnTodos,
  porQueNoValeLaComision,
  type Comision,
} from '@estook/dominio';
import {
  COMISION_EN_BLANCO,
  elBorradorDe,
  laComisionDelBorrador,
} from './borrador-de-la-comision.ts';

/** Lo que se escribe al pactar una comisión, y lo que se guarda (0248). */
describe('la comisión que se está escribiendo', () => {
  it('cada tipo guarda lo suyo, y el pago inicial es un añadido de los otros dos', () => {
    const lineal = laComisionDelBorrador(COMISION_EN_BLANCO);
    expect(laComisionEnPalabras(lineal)).toBe('20 % siempre');
    const con = laComisionDelBorrador({ ...COMISION_EN_BLANCO, conInicial: true });
    expect(con.inicial?.mes).toBe(2);
    const inicial = laComisionDelBorrador({ ...COMISION_EN_BLANCO, tipo: 'inicial' });
    expect(inicial).toMatchObject({ tipo: 'inicial', escalones: [], inicial: { mes: 2 } });
    const escalonado = laComisionDelBorrador({ ...COMISION_EN_BLANCO, tipo: 'escalonado' });
    expect(laComisionEnPalabras(escalonado)).toBe('20 → 15 → 10 → 5 %');
    for (const c of [lineal, con, inicial, escalonado]) {
      expect(porQueNoValeLaComision(c)).toBeNull();
    }
  });

  it('al cambiarla se parte de la suya: ida y vuelta queda igual', () => {
    const unas: readonly Comision[] = [
      { tipo: 'lineal', escalones: [{ meses: 6, menos: loMismoEnTodos(12.5) }], inicial: null },
      {
        tipo: 'escalonado',
        escalones: [
          { meses: 3, menos: { ...loMismoEnTodos(30), pro: 40 } },
          { meses: null, menos: loMismoEnTodos(5) },
        ],
        inicial: { mes: 1, importes: { gestion: 0, esencial: 0, pro: 3000, pay: 3000 } },
      },
      {
        tipo: 'escalonado',
        escalones: [{ meses: 4, menos: loMismoEnTodos(10) }],
        inicial: null,
      },
      {
        tipo: 'inicial',
        escalones: [],
        inicial: { mes: 3, importes: { gestion: 500, esencial: 500, pro: 500, pay: 500 } },
      },
    ];
    for (const c of unas) expect(laComisionDelBorrador(elBorradorDe(c))).toEqual(c);
    expect(elBorradorDe(unas[1] ?? null).igual).toBe(false);
    expect(elBorradorDe(null)).toEqual(COMISION_EN_BLANCO);
  });
});
