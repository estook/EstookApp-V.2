import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * La copia de seguridad sirve para volver a abrir (0219, lección 389). Cada lunes se restauraba y se
 * contaba lo que traía, y salía en verde; pero se hacía **sin los permisos**, así que la API no habría
 * podido leer ni una tabla de lo recuperado. El ensayo de verdad corre en GitHub: esto cuida de que nadie
 * lo quite ni vuelva a dejar los permisos fuera.
 */
const FLUJO = fileURLToPath(
  new URL('../.github/workflows/copia-de-seguridad.yml', import.meta.url),
);

describe('la copia de seguridad', () => {
  it('lleva los permisos: no se vuelca ni se restaura con --no-privileges', async () => {
    const ordenes = (await readFile(FLUJO, 'utf8'))
      .split('\n')
      .filter((linea) => !linea.trimStart().startsWith('#'))
      .join('\n');
    expect(ordenes).toContain('pg_dump');
    expect(ordenes).toContain('pg_restore');
    expect(ordenes).not.toMatch(/--no-privileges|--no-acl|\s-x\s/);
  });

  it('se ensaya entera: se descifra, se restaura aparte, se comparan los permisos y la API lee', async () => {
    const flujo = await readFile(FLUJO, 'utf8');
    const ensayo = flujo.slice(flujo.indexOf('- name: Ensayar la recuperación'));
    expect(ensayo).toContain('openssl enc -d');
    expect(ensayo).toContain('create database ensayo');
    expect(ensayo).toContain('diff ensayo/permisos.txt ensayo/permisos-recuperados.txt');
    expect(ensayo).toContain('set role estook_api');
  });
});
