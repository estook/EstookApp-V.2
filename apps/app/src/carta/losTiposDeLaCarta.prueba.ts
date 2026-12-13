import { describe, expect, it } from 'vitest';
import { comoTipo, losPorRevisar } from './losTiposDeLaCarta.ts';
import type { UnPlato } from './contrato.ts';

describe('los tipos de la carta (0185)', () => {
  // El espacio que no se parte: «10» y «%» nunca quedan en dos líneas.
  it('cada tipo se lee como en la maqueta, y sin regla, una raya', () => {
    expect(comoTipo(0.1)).toBe('10\u00a0%');
    expect(comoTipo(0.04)).toBe('4\u00a0%');
    expect(comoTipo(0.21)).toBe('21\u00a0%');
    expect(comoTipo(0.07)).toBe('7\u00a0%');
    expect(comoTipo(0.095)).toBe('9,5\u00a0%');
    expect(comoTipo(null)).toBe('—');
    expect(comoTipo(undefined)).toBe('—');
  });

  it('por revisar, solo lo dudoso que sigue en la carta; una API de antes no deja ninguno', () => {
    const plato = (que: Partial<UnPlato>) => ({ activo: true, ...que }) as UnPlato;
    const dudoso = {
      categoria: 'bebida_refrescante_azucarada',
      elegida: false,
      dudaCon: 'bebida_refrescante',
      porque: 'Puede llevar azúcar',
    } as const;
    expect(
      losPorRevisar([
        plato({ id: 'a', paraHacienda: dudoso }),
        plato({ id: 'b', paraHacienda: { ...dudoso, dudaCon: null } }),
        plato({ id: 'c', activo: false, paraHacienda: dudoso }),
        plato({ id: 'd' }),
      ]).map((p) => p.id),
    ).toEqual(['a']);
  });
});
