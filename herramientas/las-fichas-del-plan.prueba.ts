import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * **Lo que falta, en un sitio; lo hecho, en otro; y el orden, en uno solo** (Richi, 22-dic; la 0201).
 *
 * El 22-dic Richi pidió la lista de lo que quedaba y salió con cosas ya hechas: el orden estaba escrito en
 * cinco documentos y las fichas mezclaban lo construido con lo pendiente. Desde ese día:
 *
 *   · El Plan (parte D) lleva **solo** las fichas de lo que falta.
 *   · `docs/modulos-hechos.md` lleva las de lo ya construido, con las reglas que no se rompen.
 *   · `docs/MAPA-de-modulos.md`, «El camino», dice el orden, y nadie más.
 *
 * Esto vigila que una ficha no esté en los dos sitios, que el camino y el Plan hablen de lo mismo y, desde la
 * Auditoría 3 (D4), que una ficha que cuenta lo hecho diga también **qué falta** y **las reglas**.
 */
const leer = (ruta: string) =>
  readFileSync(fileURLToPath(new URL(`../docs/${ruta}`, import.meta.url)), 'utf8');

function lasFichas(texto: string): Map<string, string> {
  const fichas = new Map<string, string>();
  for (const trozo of texto.split(/\n(?=### |## |# )/)) {
    const nombre = /^### (M\d+[a-zA-Z½]*)(?=\s)/.exec(trozo)?.[1];
    if (nombre !== undefined) fichas.set(nombre, trozo);
  }
  return fichas;
}

const faltan = lasFichas(leer('maestros/Estook-Plan-de-Desarrollo.md'));
const hechas = lasFichas(leer('modulos-hechos.md'));
const camino = leer('MAPA-de-modulos.md');

/** Los módulos que el camino manda leer en el Plan: «Plan, M21», «Plan, «Estook Pay»». */
const delCamino = new Set(
  [...camino.matchAll(/Plan, (M\d+[a-zA-Z½]*)/g)].map(([, nombre]) => nombre),
);

describe('lo que falta y lo hecho, cada uno en su documento (0201)', () => {
  it('se leen los dos documentos y el camino', () => {
    expect(faltan.size).toBeGreaterThan(0);
    expect(hechas.size).toBeGreaterThan(20);
    expect(delCamino.size).toBeGreaterThan(0);
  });

  it('ninguna ficha está en los dos sitios: al acabarla, se muda', () => {
    expect([...faltan.keys()].filter((nombre) => hechas.has(nombre))).toEqual([]);
  });

  it('todo lo que tiene ficha en el Plan tiene su fila en el camino', () => {
    expect([...faltan.keys()].filter((nombre) => !delCamino.has(nombre))).toEqual([]);
  });

  it('todo lo que el camino manda leer en el Plan tiene allí su ficha', () => {
    expect([...delCamino].filter((nombre) => nombre !== undefined && !faltan.has(nombre))).toEqual(
      [],
    );
  });

  it('las filas del camino van numeradas seguidas, para poder decir «la 3»', () => {
    const numeros = [...camino.matchAll(/^\| \*\*(\d+)\*\* +\|/gm)].map(([, n]) => Number(n));
    expect(numeros.length).toBeGreaterThan(0);
    expect(numeros).toEqual(numeros.map((_, i) => i + 1));
  });
});

describe('las fichas, en tres partes (la Auditoría 3, D4)', () => {
  const todas = [...faltan, ...hechas];

  it.each(['M13', 'M14', 'M32'])('%s dice lo hecho, lo que falta y sus reglas', (nombre) => {
    const ficha = hechas.get(nombre) ?? faltan.get(nombre) ?? '';
    expect(ficha, nombre).toMatch(/^\*\*Hecho\b/m);
    expect(ficha, nombre).toMatch(/^\*\*Falta\b/m);
    expect(ficha, nombre).toMatch(/^\*\*Reglas\b/m);
  });

  it('una ficha que empieza a contarse por «Hecho» tiene también «Falta» y «Reglas»', () => {
    const cojas = todas
      .filter(([, ficha]) => /^\*\*Hecho\b/m.test(ficha))
      .filter(([, ficha]) => !/^\*\*Falta\b/m.test(ficha) || !/^\*\*Reglas\b/m.test(ficha))
      .map(([nombre]) => nombre);
    expect(cojas).toEqual([]);
  });
});
