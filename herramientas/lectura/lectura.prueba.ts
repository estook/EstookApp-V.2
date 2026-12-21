import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { albaranCopiado } from '../../servidor/aplicacion/leer-albaran.ts';
import { corregir } from './corregir.ts';
import { PAPELES } from './papeles.ts';

/**
 * Lo que copió la IA de verdad de cada papel de la tanda (21-dic, a 1.600 px, con el proveedor), guardado para
 * volver a comprobarlo **sin gastar** cada vez que se toque cómo se revisa. Para medir de
 * nuevo con la IA: `medir.ts`.
 */
const copiado = (clave: string) =>
  albaranCopiado.parse(
    JSON.parse(readFileSync(join(import.meta.dirname, 'copiado', `${clave}.json`), 'utf8')),
  );

describe('la tanda de albaranes y tiques: mal sin avisar, cero', () => {
  it.each(PAPELES.map((p) => [p.clave, p] as const))('%s', (clave, papel) => {
    const nota = corregir(papel, copiado(clave), papel.hojas?.length ?? 1);
    expect(nota.calladas).toEqual([]);
    expect(nota.faltanCalladas).toEqual([]);
    expect(nota.avisaElPapel).toEqual([]);
  });

  it('el proveedor: su nombre siempre, y nunca un NIF mal que se use (0199, apartado 21)', () => {
    const delProveedor = PAPELES.flatMap((p) =>
      corregir(p, copiado(p.clave), p.hojas?.length ?? 1).delProveedor.map(
        (t) => `${p.clave}: ${t}`,
      ),
    );
    expect(delProveedor.filter((t) => /nombre|SE USARÍA|inventado/.test(t))).toEqual([]);
  });

  it('y no pregunta por preguntar: nueve de cada diez entran solas', () => {
    const notas = PAPELES.map((p) => corregir(p, copiado(p.clave), p.hojas?.length ?? 1));
    const suma = (que: 'lineas' | 'bien') => notas.reduce((a, n) => a + n[que], 0);
    expect(suma('bien') / suma('lineas')).toBeGreaterThanOrEqual(0.9);
  });
});
