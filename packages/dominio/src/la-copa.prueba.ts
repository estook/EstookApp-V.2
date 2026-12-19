import { describe, expect, it } from 'vitest';
import { elConQueDe, esUnaCopa, type GrupoQueSeMira } from './la-copa.ts';
import type { ProductoQueSeMira } from './bebidas.ts';

/** Qué botón es una copa y cuáles son sus refrescos (0199, parte 2, punto 12). */
const brugal: ProductoQueSeMira = {
  nombre: 'Ron Brugal Añejo',
  unidad: 'ml',
  categoria: 'Licores y destilados',
};
const vermut: ProductoQueSeMira = {
  nombre: 'Vermut rojo',
  unidad: 'ml',
  categoria: 'Vinos y cava',
};
const cola: ProductoQueSeMira = { nombre: 'Coca-Cola', unidad: 'ud', categoria: 'Refrescos' };
const patatas: ProductoQueSeMira = { nombre: 'Patatas', unidad: 'g', categoria: 'Verduras' };

const grupo = (
  nombre: string,
  productos: readonly (ProductoQueSeMira | null)[],
  maximo = 1,
): GrupoQueSeMira => ({
  nombre,
  maximo,
  opciones: productos.map((producto) => ({ producto, quitaAlgo: false })),
});
const conQue = grupo('¿Con qué?', [cola, null]);
const guarnicion = grupo('Guarnición', [patatas, null]);

describe('la copa y sus refrescos', () => {
  it('de una botella de copas, aunque no pregunte nada (el chupito)', () => {
    expect(esUnaCopa(brugal, [])).toBe(true);
    expect(elConQueDe([], true)).toBeNull();
  });

  it('de lo demás, solo si pregunta «¿Con qué?» (el vermut con sifón)', () => {
    expect(esUnaCopa(vermut, [])).toBe(false);
    expect(esUnaCopa(vermut, [grupo('¿Con qué? · Vermut', [cola])])).toBe(true);
  });

  it('una hamburguesa que pregunta su bebida o su guarnición no es una copa', () => {
    expect(esUnaCopa(null, [grupo('Bebida', [cola]), guarnicion])).toBe(false);
    expect(esUnaCopa(null, [grupo('¿Con qué lo quieres?', [patatas])])).toBe(false);
  });

  it('sus refrescos son el «¿Con qué?», y en una botella también el que se llame de otra forma', () => {
    expect(elConQueDe([guarnicion, conQue], true)).toBe(conQue);
    const refrescos = grupo('Refrescos', [cola]);
    expect(elConQueDe([refrescos], true)).toBe(refrescos);
    expect(elConQueDe([refrescos], false)).toBeNull();
    // «Elige hasta tres» son extras, no con qué se pide.
    expect(elConQueDe([grupo('¿Con qué?', [cola], 3)], true)).toBeNull();
  });
});
