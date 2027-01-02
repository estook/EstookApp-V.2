import { describe, expect, it } from 'vitest';
import { cacheDeLaApp } from './cacheDeLaApp.ts';
import { sePuedeRepetir } from './loQueNoSeRepite.ts';

/** Una pantalla que no te toca se quedaba «Cargando» mientras se preguntaba otra vez lo mismo. */
describe('lo que no se repite', () => {
  it('un «no te toca» no se pregunta dos veces, venga como venga', () => {
    expect(sePuedeRepetir(new Error('sin_permiso'))).toBe(false);
    expect(sePuedeRepetir({ error: { codigo: 'sin_permiso' } })).toBe(false);
  });

  it('un fallo de la red, sí', () => {
    expect(sePuedeRepetir(new Error('sin_conexion'))).toBe(true);
    expect(sePuedeRepetir(new TypeError('Failed to fetch'))).toBe(true);
    expect(sePuedeRepetir(null)).toBe(true);
  });

  it('y es lo que hacen todas las lecturas de la app', () => {
    const retry = cacheDeLaApp.getDefaultOptions().queries?.retry;
    if (typeof retry !== 'function') throw new Error('la caché ya no decide qué se repite');
    expect(retry(0, new Error('sin_permiso'))).toBe(false);
    expect(retry(0, new Error('sin_conexion'))).toBe(true);
    expect(retry(1, new Error('sin_conexion'))).toBe(false);
  });
});
