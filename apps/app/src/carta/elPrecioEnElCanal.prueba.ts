import { describe, expect, it } from 'vitest';
import type { UnCanal } from './contrato.ts';
import { elPrecioEnElCanal, loQueDiceElPrecioDelCanal } from './elPrecioEnElCanal.ts';

const UBER: UnCanal = {
  canal: 'uber_eats',
  nombre: 'Uber Eats',
  tipo: 'plataforma',
  disponible: true,
  activo: true,
  comisionPorcentaje: 30,
  envaseCentimos: 10,
  comisionHabitual: 30,
};
const GLOVO: UnCanal = { ...UBER, canal: 'glovo', nombre: 'Glovo' };
const MAS_15 = { porcentaje: 15, redondeo: 10 } as const;
const MAS_0 = { porcentaje: 0, redondeo: 10 } as const;

/** Sin el espacio duro de los euros, para leerlo mejor. */
const llano = (texto: string | undefined) => texto?.replace(/\s/g, ' ');

/** La ficha del plato y Carta online dicen lo mismo (17-dic, la burrata de IKATZ). */
describe('el precio de Uber en la ficha del plato', () => {
  it('sin precio propio y con + 0 %, el de sala, y te quedan lo mismo que en Carta online', () => {
    const dice = loQueDiceElPrecioDelCanal({
      canal: UBER,
      precioDeSala: 1900,
      precioPropio: null,
      reglaDeUber: MAS_0,
    });
    expect(llano(dice)).toBe(
      'Igual que sala (19,00 €) · Uber Eats se lleva 5,80 €: te quedan 13,20 €',
    );
  });

  it('con la regla de Carta online, dice el precio que sube y no «igual que sala»', () => {
    const dice = loQueDiceElPrecioDelCanal({
      canal: UBER,
      precioDeSala: 1900,
      precioPropio: null,
      reglaDeUber: MAS_15,
    });
    expect(llano(dice)).toBe(
      'Sala + 15 %, la regla de Carta online (21,90 €) · Uber Eats se lleva 6,67 €: te quedan 15,23 €',
    );
    expect(
      elPrecioEnElCanal({
        canal: UBER,
        precioDeSala: 1900,
        precioPropio: null,
        reglaDeUber: MAS_15,
      }),
    ).toBe(2190);
  });

  it('con su precio propio manda él, y la regla no lo toca', () => {
    const dice = loQueDiceElPrecioDelCanal({
      canal: UBER,
      precioDeSala: 690,
      precioPropio: 1200,
      reglaDeUber: MAS_15,
    });
    expect(llano(dice)).toBe('Uber Eats se lleva 3,70 €: te quedan 8,30 €');
    expect(
      elPrecioEnElCanal({
        canal: UBER,
        precioDeSala: 690,
        precioPropio: 1200,
        reglaDeUber: MAS_15,
      }),
    ).toBe(1200);
  });

  it('sin la regla (una API de antes o sin Uber), el de sala, como siempre', () => {
    expect(
      elPrecioEnElCanal({
        canal: UBER,
        precioDeSala: 1900,
        precioPropio: null,
        reglaDeUber: undefined,
      }),
    ).toBe(1900);
  });

  it('la regla es solo de Uber: Glovo sigue con el de sala hasta Glovo · 2', () => {
    expect(
      elPrecioEnElCanal({
        canal: GLOVO,
        precioDeSala: 1900,
        precioPropio: null,
        reglaDeUber: MAS_15,
      }),
    ).toBe(1900);
  });
});
