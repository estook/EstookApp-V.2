import { describe, expect, it } from 'vitest';
import { elRepartoDeCien, frenteASuObjetivo, losTrozosDeLaBarra } from './las-cuentas.ts';

describe('de lo que se vende, cuánto se va (0232)', () => {
  it('los tres enteros suman cien, también cuando los decimales no', () => {
    expect(elRepartoDeCien({ genero: 34.6, personal: 30.96 })).toEqual({
      genero: 35,
      personal: 31,
      queda: 34,
    });
    expect(elRepartoDeCien({ genero: 33.4, personal: 33.4 }).queda).toBe(34);
  });

  it('sin poder ver uno, no se dice lo que queda: saldría restando', () => {
    expect(elRepartoDeCien({ genero: 30, personal: null })).toEqual({
      genero: 30,
      personal: null,
      queda: null,
    });
  });

  it('si se ha ido más de lo que se ha vendido, lo que queda sale en negativo', () => {
    expect(elRepartoDeCien({ genero: 90, personal: 25 }).queda).toBe(-15);
  });

  it('frente a su objetivo, como la maqueta', () => {
    expect(frenteASuObjetivo(35, 30)).toEqual({ texto: '5 puntos sobre tu objetivo', como: 'mal' });
    expect(frenteASuObjetivo(31.2, 30)?.texto).toBe('1 punto sobre tu objetivo');
    expect(frenteASuObjetivo(30.4, 30)).toEqual({ texto: 'Dentro de tu objetivo', como: 'bien' });
    expect(frenteASuObjetivo(30, null)).toBeNull();
  });

  it('la barra se llena siempre, y nunca pasa de su ancho', () => {
    const suma = (t: ReturnType<typeof losTrozosDeLaBarra>) => t.genero + t.personal + t.queda;
    expect(losTrozosDeLaBarra({ genero: 35, personal: 31 })).toEqual({
      genero: 35,
      personal: 31,
      queda: 34,
    });
    const pasada = losTrozosDeLaBarra({ genero: 150, personal: 50 });
    expect(pasada).toEqual({ genero: 75, personal: 25, queda: 0 });
    expect(suma(losTrozosDeLaBarra({ genero: null, personal: 20 }))).toBe(100);
  });
});
