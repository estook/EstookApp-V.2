import { describe, expect, it } from 'vitest';
import { contraste } from './color.ts';
import { losColoresDelCartel } from '@estook/dominio';

describe('los colores del cartel de los envases', () => {
  it.each(['#ffe600', '#ffffff', '#ff7a00', '#9be7c4', '#0b7476', '#101010', null, 'azul'])(
    'la letra blanca se lee encima de %s',
    (color) => {
      const { medio, oscuro } = losColoresDelCartel(color);
      expect(contraste('#ffffff', medio)).toBeGreaterThanOrEqual(4.5);
      expect(contraste('#ffffff', oscuro)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('un color que ya se lee no se toca', () => {
    expect(losColoresDelCartel('#1E6B52').medio).toBe('#1e6b52');
  });
});
