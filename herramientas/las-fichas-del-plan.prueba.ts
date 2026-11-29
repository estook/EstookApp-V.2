import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * **Las fichas del Plan en tres partes: Hecho, Falta y Reglas** (la Auditoría 3, D4; Richi, 27-nov: el Plan
 * «es el cerebro», y se ordena sin dejarse nada).
 *
 * Una ficha que arrastra la historia de lo que se pidió, se pulió y se construyó no se lee en un minuto, y
 * alguien acaba construyendo dos veces lo mismo. Desde la Auditoría 3, las fichas que ya tienen algo hecho
 * dicen **qué hay** (con el enlace a su decisión), **la lista exacta de lo que falta** y **las reglas que no se
 * rompen**; la historia vive en las decisiones y en la historia de los módulos.
 *
 * Esto vigila que una ficha que empieza a contarse así tenga las tres partes, y que las primeras (M13, M14 y
 * M32) no vuelvan atrás.
 */
const PLAN = fileURLToPath(
  new URL('../docs/maestros/Estook-Plan-de-Desarrollo.md', import.meta.url),
);
const EN_TRES_PARTES = ['M13', 'M14', 'M32'];

function lasFichas(): Map<string, string> {
  const texto = readFileSync(PLAN, 'utf8');
  const fichas = new Map<string, string>();
  const trozos = texto.split(/\n(?=### |## |# )/);
  for (const trozo of trozos) {
    const nombre = /^### (M\d+[a-zA-Z½]*)\b/.exec(trozo)?.[1];
    if (nombre !== undefined) fichas.set(nombre, trozo);
  }
  return fichas;
}

describe('las fichas del Plan, en tres partes (la Auditoría 3, D4)', () => {
  const fichas = lasFichas();

  it('se leen: el Plan tiene sus fichas', () => {
    expect(fichas.size).toBeGreaterThan(20);
  });

  it.each(EN_TRES_PARTES)('%s dice lo hecho, lo que falta y sus reglas', (nombre) => {
    const ficha = fichas.get(nombre) ?? '';
    expect(ficha, nombre).toMatch(/^\*\*Hecho\b/m);
    expect(ficha, nombre).toMatch(/^\*\*Falta\b/m);
    expect(ficha, nombre).toMatch(/^\*\*Reglas\b/m);
  });

  it('una ficha que empieza a contarse por «Hecho» tiene también «Falta» y «Reglas»', () => {
    const cojas = [...fichas]
      .filter(([, ficha]) => /^\*\*Hecho\b/m.test(ficha))
      .filter(([, ficha]) => !/^\*\*Falta\b/m.test(ficha) || !/^\*\*Reglas\b/m.test(ficha))
      .map(([nombre]) => nombre);
    expect(cojas).toEqual([]);
  });
});
