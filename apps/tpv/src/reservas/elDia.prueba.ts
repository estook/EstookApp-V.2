import { describe, expect, it } from 'vitest';
import { elDiaEnLetra, masDias } from './elDia.ts';

describe('el día de las reservas', () => {
  it('hoy, mañana y los demás', () => {
    expect(elDiaEnLetra('2026-12-25', '2026-12-25')).toBe('Hoy, viernes, 25 de diciembre');
    expect(elDiaEnLetra('2026-12-26', '2026-12-25')).toBe('Mañana, sábado, 26 de diciembre');
    expect(elDiaEnLetra('2026-12-31', '2026-12-25')).toBe('Jueves, 31 de diciembre');
    expect(masDias('2026-12-31', 1)).toBe('2027-01-01');
  });

  // Dos veces en producción, en diciembre: se tocaba la flecha antes de que llegaran las reservas (0219).
  it('mientras llegan no se rompe ni dice una fecha que no existe', () => {
    expect(elDiaEnLetra('', '')).toBe('Hoy');
    expect(elDiaEnLetra('2026-12-26', '')).toBe('Sábado, 26 de diciembre');
  });
});
