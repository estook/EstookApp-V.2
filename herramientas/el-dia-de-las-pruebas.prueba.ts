import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { elDia, laJornada } from '../pruebas/e2e/el-dia.ts';

/**
 * Las fechas de las pruebas de pantalla cuentan días, no horas (lección 373). El 23-dic, GitHub salió
 * en rojo solo porque la prueba de las vacaciones pasó entre las 23:00 y las 24:00: al sumar horas, el
 * cambio de hora de marzo le regalaba un día.
 */
const E2E = fileURLToPath(new URL('../pruebas/e2e/', import.meta.url));

describe('el día de las pruebas de pantalla', () => {
  it.each([
    ['por la tarde', '2026-12-23T16:00:00Z', '2026-12-23'],
    ['entre las 23:00 y las 24:00', '2026-12-23T22:30:00Z', '2026-12-23'],
    ['pasada la medianoche', '2026-12-23T23:30:00Z', '2026-12-24'],
    ['en verano, pasada la medianoche', '2026-07-10T22:30:00Z', '2026-07-11'],
  ])('%s, siete días son siete días, también con el cambio de hora en medio', (_, hora, hoy) => {
    const ahora = new Date(hora);
    expect(elDia(0, ahora)).toBe(hoy);
    for (let desde = 0; desde < 370; desde++) {
      const dias = (Date.parse(elDia(desde, ahora)) - Date.parse(hoy)) / 86_400_000;
      expect(dias, `a ${desde} días de ${hora}`).toBe(desde);
    }
  });

  // El 1-ene, GitHub pasó las pruebas a las tres de la noche: para Estook aún era 31 de diciembre.
  it.each([
    ['a las tres de la noche, sigue siendo la de ayer', '2027-01-01T02:15:00Z', '2026-12-31'],
    ['un minuto antes del corte, también', '2027-01-01T03:59:00Z', '2026-12-31'],
    ['a las cinco empieza la de hoy', '2027-01-01T04:00:00Z', '2027-01-01'],
    ['en verano, con su hora', '2026-07-11T02:59:00Z', '2026-07-10'],
    ['por la tarde, la del día', '2026-12-23T16:00:00Z', '2026-12-23'],
  ])('la jornada, %s (lección 445)', (_, hora, jornada) => {
    expect(laJornada(0, new Date(hora))).toBe(jornada);
    expect(laJornada(-1, new Date(hora))).toBe(
      new Date(Date.parse(jornada) - 86_400_000).toISOString().slice(0, 10),
    );
  });

  it('y ninguna lo vuelve a contar sumando horas a la hora de España', async () => {
    const copias: string[] = [];
    for (const nombre of await readdir(E2E)) {
      if (!nombre.endsWith('.ts')) continue;
      const texto = await readFile(join(E2E, nombre), 'utf8');
      if (
        /Europe\/Madrid'\s*\}\)\.format\(\s*new Date\(Date\.now\(\) [+-][^,]*86_400_000/.test(texto)
      ) {
        copias.push(nombre);
      }
    }
    expect(copias, 'Se usa `elDia`, de `pruebas/e2e/el-dia.ts`').toEqual([]);
  });
});
