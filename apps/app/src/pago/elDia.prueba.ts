import { describe, expect, it } from 'vitest';
import { elDiaCorto, elDiaTrasLaVispera, laVispera } from './elDia.ts';

const ahora = new Date('2026-12-27T10:00:00Z').getTime();

describe('los días de cerrar un restaurante (0234)', () => {
  it('la víspera es el último día pagado, en Madrid', () => {
    expect(laVispera('2027-01-15T13:23:00Z', ahora)).toBe('14 de enero');
    // Las 23:30 de Londres ya son el día siguiente en Madrid.
    expect(laVispera('2027-01-14T23:30:00Z', ahora)).toBe('14 de enero');
    expect(laVispera('2027-02-01T10:00:00Z', ahora)).toBe('31 de enero');
  });

  it('«desde el 15», y con el mes si cambia', () => {
    expect(elDiaTrasLaVispera('2027-01-15T13:23:00Z', ahora)).toBe('15');
    expect(elDiaTrasLaVispera('2027-02-01T10:00:00Z', ahora)).toBe('1 de febrero');
  });

  it('dentro de casi un año se dice el año', () => {
    expect(elDiaCorto('2027-01-15T13:23:00Z', ahora)).toBe('15 de enero');
    expect(elDiaCorto('2027-12-20T13:23:00Z', ahora)).toBe('20 de diciembre de 2027');
  });
});
