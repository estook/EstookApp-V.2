import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * **El commit de las fotos no puede poner en verde lo que había fallado** (lección 350).
 *
 * GitHub sube solas las fotos que cambian, y en ese commit «Calidad» y «Migraciones reversibles» se
 * saltan sus pasos. Solo vale si en el commit de debajo salieron en verde: sin preguntarlo, la #306
 * entró en `main` con una prueba en rojo.
 */
describe('la integración continua, con el commit de las fotos', () => {
  it('pregunta por las dos obligatorias antes de saltárselas', async () => {
    const flujo = await readFile(
      join(import.meta.dirname, '..', '.github/workflows/integracion.yml'),
      'utf8',
    );
    const desde = flujo.indexOf('if [ "$hechas" -gt 0 ]');
    const hasta = flujo.indexOf('echo "fotos=$fotos"');
    expect(desde).toBeGreaterThan(0);
    expect(hasta).toBeGreaterThan(desde);
    const decide = flujo.slice(desde, hasta);

    expect(decide).toMatch(/for obligatoria in Calidad Migraciones%20reversibles; do/);
    expect(decide).toContain('commits/$padre/check-runs?check_name=$obligatoria');
    expect(decide).toContain('[ "$verdes" -gt 0 ] || fotos=false');
  });
});
