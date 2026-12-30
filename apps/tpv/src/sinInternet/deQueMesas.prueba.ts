import { describe, expect, it } from 'vitest';
import type { CosaPorSubir } from './cosaPorSubir.ts';
import { deQueMesas } from './deQueMesas.ts';

const cosa = (que: string, cuentaId?: string): CosaPorSubir => ({
  id: que,
  nombre: 'mandar_a_cocina',
  entrada: {},
  hechoEn: 0,
  quien: { id: 'l', nombre: 'Lucía' },
  con: { turno: 't' },
  que,
  ...(cuentaId === undefined ? {} : { cuentaId }),
});

describe('de qué mesa es lo que no ha subido (0217)', () => {
  it('una mesa, con su nombre, aunque sean varias cosas suyas', () => {
    const lista = [cosa('Mesa 6 · abierta', 'a'), cosa('Mesa 6 · mandar a cocina', 'a')];
    expect(deQueMesas(lista)).toBe('Mesa 6');
  });
  it('dos, las dos; más, las dos primeras y otras', () => {
    const lista = [cosa('Mesa 6 · abierta', 'a'), cosa('Terraza 2 · marchar', 'b')];
    expect(deQueMesas(lista)).toBe('Mesa 6 y Terraza 2');
    expect(deQueMesas([...lista, cosa('Rápida · Ana · abrir', 'c')])).toBe(
      'Mesa 6, Terraza 2 y otras',
    );
  });
  it('lo de la caja no es de ninguna mesa', () => {
    expect(deQueMesas([cosa('Caja 1 · cerrar caja')])).toBeNull();
    expect(deQueMesas([cosa('Mesa 6 · abierta', 'a'), cosa('Caja 1 · cerrar caja')])).toBe(
      'Mesa 6 y otras',
    );
  });
});
