import { describe, expect, it } from 'vitest';
import { fechaOperativa, masDias } from './tiempo.ts';
import { avisoDelTotalQueFalta, losTotalesQueFaltan } from './total-del-dia.ts';

const VIERNES = fechaOperativa('2026-12-25');
const AYER = masDias(VIERNES, -1);
const puesto = (dia: string, noSeAbrio = false) => ({ dia: fechaOperativa(dia), noSeAbrio });

describe('qué totales faltan (0231)', () => {
  it('quien no ha puesto ninguno solo tiene el de ayer: no debe una semana', () => {
    expect(losTotalesQueFaltan([], AYER)).toEqual([AYER]);
  });

  it('desde el primero que se puso, los que no están, y como mucho siete días atrás', () => {
    expect(losTotalesQueFaltan([puesto('2026-12-21'), puesto('2026-12-23')], AYER)).toEqual([
      '2026-12-22',
      AYER,
    ]);
    expect(losTotalesQueFaltan([puesto('2026-11-01')], AYER)).toHaveLength(7);
  });

  it('el día que siempre cierra no se pregunta: hacen falta dos seguidos cerrados', () => {
    const resto = ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-22', '2026-12-23', AYER];
    const uno = [puesto('2026-12-14', true), ...resto.map((d) => puesto(d))];
    expect(losTotalesQueFaltan(uno, AYER)).toEqual(['2026-12-21']);
    expect(losTotalesQueFaltan([puesto('2026-12-07', true), ...uno], AYER)).toEqual([]);
  });
});

describe('el aviso de la mañana (0232)', () => {
  it('dice de qué día es y para qué sirve ponerlo', () => {
    expect(avisoDelTotalQueFalta('Casa Pura', [AYER], AYER, true)).toEqual({
      titulo: 'Falta el total de ayer en Casa Pura',
      detalle: 'Con él sabes cuánto se fue en género y en personal. Una foto del cierre basta.',
    });
    expect(avisoDelTotalQueFalta('Casa Pura', ['2026-12-21'], AYER, true)?.titulo).toBe(
      'Falta el total de un día en Casa Pura',
    );
    expect(avisoDelTotalQueFalta('Casa Pura', ['2026-12-22', AYER], AYER, true)?.titulo).toBe(
      'Faltan los totales de 2 días en Casa Pura',
    );
  });

  it('a quien no ha empezado, o lo tiene todo puesto, no se le dice nada', () => {
    expect(avisoDelTotalQueFalta('Casa Pura', [AYER], AYER, false)).toBeNull();
    expect(avisoDelTotalQueFalta('Casa Pura', [], AYER, true)).toBeNull();
  });
});
