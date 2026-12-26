import { describe, expect, it } from 'vitest';
import { coloresDeLosRestaurantes } from './iniciales.ts';

const cuantos = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: String(i), nombre: `Bar ${String(i)}` }));

describe('el color de cada restaurante', () => {
  it('con ocho o menos, ninguno se repite', () => {
    for (const n of [2, 5, 8]) {
      expect(new Set(coloresDeLosRestaurantes(cuantos(n)).values()).size).toBe(n);
    }
  });

  it('con veinte, todos tienen el suyo y se reparten por igual', () => {
    const veces = new Map<string, number>();
    for (const c of coloresDeLosRestaurantes(cuantos(20)).values()) {
      veces.set(c, (veces.get(c) ?? 0) + 1);
    }
    expect(Math.max(...veces.values()) - Math.min(...veces.values())).toBeLessThanOrEqual(1);
  });

  it('al abrir otro, los que ya estaban siguen con su color', () => {
    const antes = coloresDeLosRestaurantes(cuantos(4));
    const luego = coloresDeLosRestaurantes(cuantos(5));
    for (const [id, color] of antes) expect(luego.get(id)).toBe(color);
  });
});
