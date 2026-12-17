import { describe, expect, it } from 'vitest';
import {
  elAnchoEnLaBarra,
  elCosteDeLaCantidad,
  elCosteDelCafe,
  laCuenta,
  laMediaDeLosRefrescos,
  loQueLlevaDicho,
} from './paraAnadir.ts';

// Las cuentas de la maqueta «Las bebidas en su sitio» (0190, la parte 3), hechas a mano.

describe('«Añadir bebida»: las cuentas', () => {
  it('la caña: 200 ml a 2,20 € el litro cuestan 0,44 €, y a 2,20 € te deja 1,56 €', () => {
    // 2,20 € el litro: 0,22 céntimos el mililitro, 220 milésimas.
    const coste = elCosteDeLaCantidad({ ml: 220, g: null, ud: null }, 200, 'ml');
    expect(coste).toBe(44_000);
    const cuenta = laCuenta(220, 0.1, coste);
    expect(cuenta).toEqual({
      costeCentimos: 44,
      sinIvaCentimos: 200,
      dejaCentimos: 156,
      porciento: 78,
    });
    expect(elAnchoEnLaBarra(44_000, 200)).toBeCloseTo(22);
  });

  it('sin el precio, sin el IVA o sin el coste, «Te deja» no se inventa', () => {
    expect(laCuenta(null, 0.1, 44_000)).toBeNull();
    expect(laCuenta(220, null, 44_000)).toBeNull();
    expect(laCuenta(220, 0.1, null)).toBeNull();
    expect(elCosteDeLaCantidad({ ml: null, g: null, ud: 50_000 }, 200, 'ml')).toBeNull();
    expect(elCosteDeLaCantidad({ ml: null, g: null, ud: 50_000 }, 2, 'ud')).toBe(100_000);
  });

  it('el combinado: la dosis más lo que cuesta de media el refresco que se elige', () => {
    const refrescos = [
      { productoId: 'cola', nombre: 'Coca-Cola', costeMilesimas: 50_000 },
      { productoId: 'zero', nombre: 'Coca-Cola Zero', costeMilesimas: 42_000 },
      { productoId: 'tonica', nombre: 'Tónica', costeMilesimas: null },
    ];
    expect(laMediaDeLosRefrescos(refrescos, new Set(['cola', 'zero']))).toBe(46_000);
    // Solo, con hielo: sin refresco.
    expect(laMediaDeLosRefrescos(refrescos, new Set())).toBe(0);
    // Uno sin precio: la media no se inventa.
    expect(laMediaDeLosRefrescos(refrescos, new Set(['cola', 'tonica']))).toBeNull();
    // Ron, 50 ml a 1 €, y el refresco, 0,46 €: la copa a 8 € deja 5,81 €, el 80 %.
    const cuenta = laCuenta(800, 0.1, 100_000 + 46_000);
    expect(cuenta?.dejaCentimos).toBe(581);
    expect(cuenta?.porciento).toBe(80);
  });

  it('el café: el del almacén por lo suyo, el escrito por su kilo, lo demás más o menos', () => {
    const conLeche = [
      {
        que: 'cafe' as const,
        cantidad: 7,
        unidad: 'g' as const,
        productoId: 'c',
        costeDeUnoMilesimas: 1800,
      },
      {
        que: 'leche' as const,
        cantidad: 120,
        unidad: 'ml' as const,
        productoId: null,
        costeDeUnoMilesimas: null,
      },
    ];
    // 7 g a 18 € el kilo: 12,6 céntimos; 120 ml a 0,95 € el litro: 11,4.
    expect(elCosteDelCafe(conLeche, { kiloDeCafe: null, litroDeLeche: 95 })).toEqual({
      milesimas: 24_000,
      aproximado: false,
    });
    // Sin el litro escrito, la leche sale más o menos (1 € el litro), y se dice.
    const aproximado = elCosteDelCafe(conLeche, { kiloDeCafe: null, litroDeLeche: null });
    expect(aproximado.aproximado).toBe(true);
    expect(aproximado.milesimas).toBeCloseTo(12_600 + 12_000, 0);
  });

  it('lo que lleva cada café, como en la maqueta', () => {
    const linea = (
      que: 'cafe' | 'leche' | 'brandy' | 'te',
      cantidad: number,
      unidad: 'g' | 'ml' | 'ud',
    ) => ({
      que,
      cantidad,
      unidad,
      productoId: null,
      costeDeUnoMilesimas: null,
    });
    expect(
      loQueLlevaDicho({
        clave: 'cortado',
        lleva: [linea('cafe', 7, 'g'), linea('leche', 30, 'ml')],
      }),
    ).toBe('7 g + 30 ml de leche');
    expect(loQueLlevaDicho({ clave: 'americano', lleva: [linea('cafe', 7, 'g')] })).toBe(
      '7 g + agua',
    );
    expect(
      loQueLlevaDicho({
        clave: 'carajillo',
        lleva: [linea('cafe', 7, 'g'), linea('brandy', 30, 'ml')],
      }),
    ).toBe('7 g + 30 ml de brandy');
    expect(loQueLlevaDicho({ clave: 'te', lleva: [linea('te', 1, 'ud')] })).toBe('1 bolsita');
  });
});
