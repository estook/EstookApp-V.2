import { describe, expect, it } from 'vitest';
import { loQueSeRelee } from './losToques.ts';

describe('qué se vuelve a leer con cada toque', () => {
  it('la sala, con lo del servicio; la carta y lo de Productos, con lo de la carta (0197)', () => {
    expect(loQueSeRelee('servicio:l-1')).toEqual([['sala']]);
    expect(loQueSeRelee('carta:l-1')).toContainEqual(['carta_de_la_sala']);
    expect(loQueSeRelee('carta:l-1')).toContainEqual(['botonera']);
    // La carta pesa: no se relee con cada plato que se tacha.
    expect(loQueSeRelee('servicio:l-1')).not.toContainEqual(['carta_de_la_sala']);
  });

  it('la caja, con lo suyo, y no con cada plato ni con la carta (0225)', () => {
    expect(loQueSeRelee('caja:l-1')).toEqual([['caja']]);
    expect(loQueSeRelee('servicio:l-1')).not.toContainEqual(['caja']);
    expect(loQueSeRelee('carta:l-1')).not.toContainEqual(['caja']);
  });

  it('lo que no es suyo, nada', () => {
    expect(loQueSeRelee('impresion:l-1')).toEqual([]);
  });
});
