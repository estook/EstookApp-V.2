import { describe, expect, it } from 'vitest';
import { laNotaConSuAlergia, laNotaDelPedido } from './la-nota-del-reparto.ts';

describe('la nota de un plato de Uber Eats o de Glovo (0216)', () => {
  const extras = Array.from(
    { length: 12 },
    (_, i) => `Extra de ingrediente número ${String(i + 1)}`,
  );

  it('cabe todo: lo que lleva, y su alergia al final', () => {
    expect(laNotaConSuAlergia(['Sin cebolla', '«Muy hecha»'], 'Frutos secos', 200)).toBe(
      'Sin cebolla · «Muy hecha» · ALERGIA: Frutos secos',
    );
    expect(laNotaConSuAlergia([], 'Frutos secos', 200)).toBe('ALERGIA: Frutos secos');
    expect(laNotaConSuAlergia([], null, 200)).toBeNull();
  });

  it('si no cabe, se corta lo demás y se dice; la alergia, entera', () => {
    const nota = laNotaConSuAlergia(extras, 'Frutos secos', 200) ?? '';
    expect(nota.length).toBeLessThanOrEqual(200);
    expect(nota.endsWith('… · ALERGIA: Frutos secos')).toBe(true);
    expect(laNotaConSuAlergia(extras, 'Frutos secos', 1000)).toBe(
      `${extras.join(' · ')} · ALERGIA: Frutos secos`,
    );
    const larga = laNotaConSuAlergia(extras, 'x'.repeat(400), 200) ?? '';
    expect(larga.startsWith('ALERGIA: xxx')).toBe(true);
    expect(larga.length).toBe(200);
  });

  it('lo que pide para todo el pedido', () => {
    expect(laNotaDelPedido('  Todo sin cebolla ', 200)).toBe('Todo sin cebolla');
    expect(laNotaDelPedido('  ', 200)).toBeNull();
    expect(laNotaDelPedido(null, 200)).toBeNull();
  });
});
