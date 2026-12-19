import { describe, expect, it } from 'vitest';
import { lasFilasDelCalendario } from './calendario-del-equipo.ts';

/** Del lunes 14 al domingo 27 de diciembre de 2026: dos semanas. */
const DIAS = Array.from({ length: 14 }, (_, i) => `2026-12-${String(14 + i)}`);
const un = (id: string, dia: number, hasta: number | null = null) => ({
  id,
  dia: `2026-12-${String(dia)}`,
  hastaEl: hasta === null ? null : `2026-12-${String(hasta)}`,
});
const filas = (lo: ReturnType<typeof un>[]) => {
  const todas = lasFilasDelCalendario(lo, DIAS);
  return (dia: number) => (todas.get(`2026-12-${String(dia)}`) ?? []).map((r) => r?.id ?? null);
};

describe('las filas del calendario (0199, punto 6)', () => {
  it('un aviso de un día no corta la banda de uno de varios, venga en el orden que venga', () => {
    const de = filas([un('aviso', 15), un('limpieza', 14, 16)]);
    expect(de(14)).toEqual(['limpieza']);
    expect(de(15)).toEqual(['limpieza', 'aviso']);
    expect(de(16)).toEqual(['limpieza']);
  });

  it('dos bandas que se cruzan siguen cada una en su fila, con el hueco de la que acabó', () => {
    const de = filas([un('b', 15, 18), un('a', 14, 16), un('suelto', 17)]);
    expect(de(15)).toEqual(['a', 'b']);
    expect(de(16)).toEqual(['a', 'b']);
    // «a» ya acabó: su fila se queda vacía, y «b» no sube.
    expect(de(17)).toEqual([null, 'b', 'suelto']);
    expect(de(18)).toEqual([null, 'b']);
  });

  it('una banda nueva coge la primera fila que esté libre todos sus días', () => {
    const de = filas([un('a', 14, 15), un('b', 14, 18), un('c', 16, 17)]);
    expect(de(14)).toEqual(['b', 'a']);
    expect(de(16)).toEqual(['b', 'c']);
  });

  it('la que pasa de una semana a otra sube a la primera fila el lunes', () => {
    const de = filas([un('a', 14, 20), un('b', 18, 22)]);
    expect(de(20)).toEqual(['a', 'b']);
    expect(de(21)).toEqual(['b']);
    expect(de(22)).toEqual(['b']);
    expect(de(23)).toEqual([]);
  });

  it('no se pierde ni se repite ninguno', () => {
    const lo = [un('a', 14, 16), un('b', 15, 15), un('c', 15), un('d', 16, 21), un('e', 16, 17)];
    const de = filas(lo);
    for (let dia = 14; dia <= 27; dia += 1) {
      const suyos = lo
        .filter((r) => r.dia <= `2026-12-${String(dia)}`)
        .filter((r) => (r.hastaEl ?? r.dia) >= `2026-12-${String(dia)}`)
        .map((r) => r.id);
      expect(
        de(dia)
          .filter((x) => x !== null)
          .sort(),
      ).toEqual(suyos.sort());
    }
  });
});
