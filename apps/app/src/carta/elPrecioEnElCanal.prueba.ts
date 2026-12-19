import { describe, expect, it } from 'vitest';
import type { UnCanal } from './contrato.ts';
import { loQueDiceElPrecioDelCanal } from './elPrecioEnElCanal.ts';

const GLOVO: UnCanal = {
  canal: 'glovo',
  nombre: 'Glovo',
  tipo: 'plataforma',
  disponible: true,
  activo: true,
  comisionPorcentaje: 30,
  envaseCentimos: 10,
  comisionHabitual: 30,
};

/** Sin el espacio duro de los euros, para leerlo mejor. */
const llano = (texto: string | undefined) => texto?.replace(/\s/g, ' ');

describe('el precio de una plataforma en la ficha del plato', () => {
  it('sin precio propio, el de sala, con la comisión y el envase', () => {
    expect(
      llano(loQueDiceElPrecioDelCanal({ canal: GLOVO, precioDeSala: 1900, precioPropio: null })),
    ).toBe('Igual que sala (19,00 €) · Glovo se lleva 5,80 €: te quedan 13,20 €');
  });

  it('con su precio propio manda él', () => {
    expect(
      llano(loQueDiceElPrecioDelCanal({ canal: GLOVO, precioDeSala: 690, precioPropio: 1200 })),
    ).toBe('Glovo se lleva 3,70 €: te quedan 8,30 €');
  });
});
