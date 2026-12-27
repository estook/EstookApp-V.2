import { describe, expect, it } from 'vitest';
import { losPasosDelCierre } from './losPasos.ts';

describe('los pasos de cerrar el día', () => {
  it('con el APPCC, cuatro pasos; sin él, los tres de siempre', () => {
    expect(losPasosDelCierre(true)).toEqual(['ventas', 'mermas', 'appcc', 'repaso']);
    expect(losPasosDelCierre(false)).toEqual(['ventas', 'mermas', 'repaso']);
  });
});
