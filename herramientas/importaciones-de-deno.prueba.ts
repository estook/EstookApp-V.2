import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importacionesDe } from './importaciones-de-deno.mjs';

/**
 * El vigilante del grafo de Deno (`pnpm grafo`) dice si la API se puede desplegar. Tiene que ver todo lo que
 * se importa, y nada que solo lo parezca: la frase «Who you are buying from» de la tienda online paró un pull
 * request (0265).
 */
describe('lo que importa un fichero de la API', () => {
  it('ve las cuatro maneras de importar', () => {
    const texto = [
      "import { a } from './a.ts';",
      "import type { B } from '@estook/dominio';",
      "export { c } from './c.ts';",
      "import './d.ts';",
      "const e = await import('./e.ts');",
    ].join('\n');
    expect(importacionesDe(texto).sort()).toEqual([
      './a.ts',
      './c.ts',
      './d.ts',
      './e.ts',
      '@estook/dominio',
    ]);
  });

  it('una frase que acaba en «from», o un comentario, no importan nada', () => {
    const texto = [
      "const frases = { quien: 'Who you are buying from', otra: 'Hola' };",
      "// se trae de: import { x } from './comentario.ts'",
    ].join('\n');
    expect(importacionesDe(texto)).toEqual([]);
  });

  it('no pide ninguna librería: al desplegar la API no se instala nada', () => {
    for (const cual of ['importaciones-de-deno.mjs', 'revisa-el-grafo-de-deno.mjs']) {
      const suyas = importacionesDe(readFileSync(new URL(cual, import.meta.url), 'utf8'));
      expect(suyas.filter((s) => !s.startsWith('node:') && !s.startsWith('./'))).toEqual([]);
    }
  });
});
