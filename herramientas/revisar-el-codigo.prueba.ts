import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { APARTE, PARTES } from './revisar-el-codigo.mjs';

/**
 * El repaso de estilo va por partes para no quedarse sin memoria (lección 435). Lo que no
 * puede pasar es que, al partirlo, algo se quede sin mirar.
 */
const RAIZ = fileURLToPath(new URL('../', import.meta.url));

describe('el repaso de estilo, por partes', () => {
  it('la última mira el repositorio entero, y solo se salta lo que ya tiene su parte', () => {
    const resto = PARTES.at(-1);
    expect(resto?.mira[0]).toBe('.');
    const saltado = resto?.mira.filter((x) => x.endsWith('/**')).map((x) => x.slice(0, -3));
    expect(saltado).toEqual(APARTE);
    expect(PARTES.slice(0, -1).flatMap((parte) => parte.mira)).toEqual(APARTE);
  });

  it('las carpetas que van aparte existen', () => {
    for (const carpeta of APARTE) expect(existsSync(join(RAIZ, carpeta)), carpeta).toBe(true);
  });

  it('es lo que hace `pnpm lint`', () => {
    const { scripts } = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(scripts['lint']).toBe('node herramientas/revisar-el-codigo.mjs');
  });
});
