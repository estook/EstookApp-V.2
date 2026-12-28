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

  /** Desde el 28-dic, «Calidad» junta el estilo y las pruebas, que van en trozos (lección 422). */
  it('«Calidad» no sale en verde si no han pasado el estilo y todas las pruebas', async () => {
    const flujo = await readFile(
      join(import.meta.dirname, '..', '.github/workflows/integracion.yml'),
      'utf8',
    );
    const suya = /\n {2}calidad:\r?\n(.*?)\r?\n {2}(?:#|\w)/s.exec(flujo)?.[1] ?? '';
    expect(suya).toContain('name: Calidad');
    expect(suya).toContain('needs: [ya-probado, comprobaciones, pruebas]');
    expect(suya).toContain('if: ${{ always() }}');
    expect(suya).toContain('"${{ needs.comprobaciones.result }}" != "success"');
    expect(suya).toContain('"${{ needs.pruebas.result }}" != "success"');

    const trozos =
      /trozo: \[([\d, ]+)\]\r?\n(?:(?!trozo:).)*?pnpm prueba --shard=\S+ matrix\.trozo \}\}\/(\d+)/s.exec(
        flujo,
      );
    const cuantos = Number(trozos?.[2]);
    expect(cuantos).toBeGreaterThan(1);
    expect(trozos?.[1]?.split(',').map(Number)).toEqual(
      Array.from({ length: cuantos }, (_, i) => i + 1),
    );
  });
});
