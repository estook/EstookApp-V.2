import { describe, expect, it } from 'vitest';
import { losPasosDelRecorrido } from './losPasos.ts';

/** El recorrido de la primera vez, según el puesto (0285). */
const dice = (pasos: ReturnType<typeof losPasosDelRecorrido>) =>
  pasos.flatMap((p) => [p.frase.movil, p.frase.escritorio]).join(' ');

describe('el recorrido, a cada uno lo suyo', () => {
  it('a la sala, sus apps y sus atajos; ni el Almacén ni «Editar»', () => {
    const pasos = losPasosDelRecorrido({
      puesto: 'sala',
      apps: ['Carta', 'Calendario'],
      ficha: true,
    });
    expect(pasos.map((p) => p.donde)).toEqual(['menu', 'hacer', 'buscar', 'panel']);
    expect(pasos[0]?.frase.movil).toContain('tus apps: Carta y Calendario.');
    expect(pasos[1]?.titulo).toBe('Fichar y Fogón');
    expect(dice(pasos)).not.toMatch(/Almacén|proveedor|Editar/);
  });

  it('a la cocina tampoco se le habla de editar su Panel, que es fijo', () => {
    const pasos = losPasosDelRecorrido({ puesto: 'cocina', apps: ['Almacén'], ficha: true });
    expect(dice(pasos)).not.toContain('Editar');
    expect(pasos[0]?.frase.movil).toContain('tus apps: Almacén.');
  });

  it('a quien lleva el local, las tres primeras y cómo se cambia el Panel', () => {
    const pasos = losPasosDelRecorrido({
      puesto: 'gerente',
      apps: ['Almacén', 'Escandallos', 'Carta', 'Calendario'],
      ficha: false,
    });
    expect(pasos[0]?.frase.escritorio).toContain('Almacén, Escandallos, Carta…');
    // Quien no ficha no lo lee.
    expect(pasos[1]?.titulo).toBe('Fogón');
    expect(dice(pasos)).not.toMatch(/fichas/i);
    expect(pasos[3]?.frase.movil).toContain('«Editar»');
  });
});
