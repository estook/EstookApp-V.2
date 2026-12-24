import { describe, expect, it } from 'vitest';
import { crearElSegundoToque, DOBLE_TOQUE_MS } from './elSegundoToque.ts';

describe('el segundo toque de un doble toque', () => {
  const enMandar = { x: 1200, y: 700, en: 1_000 };

  it('en el mismo sitio y enseguida, no cuenta: el botón ya es otro', () => {
    const toques = crearElSegundoToque();
    expect(toques.pasa(enMandar)).toBe(true);
    toques.seHaMandado();
    expect(toques.pasa({ x: 1204, y: 698, en: 1_120 })).toBe(false);
    expect(toques.pasa({ x: 1204, y: 698, en: 1_240 })).toBe(false);
  });

  it('en otro sitio cuenta al momento, y pasado medio segundo, también en el mismo', () => {
    const toques = crearElSegundoToque();
    toques.pasa(enMandar);
    toques.seHaMandado();
    expect(toques.pasa({ x: 60, y: 60, en: 1_050 })).toBe(true);
    const otra = crearElSegundoToque();
    otra.pasa(enMandar);
    otra.seHaMandado();
    expect(otra.pasa({ ...enMandar, en: 1_000 + DOBLE_TOQUE_MS })).toBe(true);
  });

  it('sin haber mandado nada, dos toques seguidos son dos toques: así se piden dos cañas', () => {
    const toques = crearElSegundoToque();
    expect(toques.pasa(enMandar)).toBe(true);
    expect(toques.pasa({ ...enMandar, en: 1_080 })).toBe(true);
  });
});
