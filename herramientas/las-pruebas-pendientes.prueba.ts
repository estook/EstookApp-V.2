import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * **La lista de lo que tiene que probar Richi, entera** (lección 454; 0274).
 *
 * El apartado 0 de las pruebas pendientes dice en qué orden se hacen. El 1-ene-2027 le faltaban 29: cada
 * entrega apuntaba la suya abajo y nadie la ponía en el orden, así que nunca le habría tocado. Cada prueba
 * sale en el orden una sola vez, o en la línea de las que no se hacen aparte.
 */
const texto = readFileSync(
  fileURLToPath(new URL('../docs/pruebas-pendientes.md', import.meta.url)),
  'utf8',
);
const trozo = (desde: string, hasta: string) =>
  texto.slice(texto.indexOf(desde), texto.indexOf(hasta));

const elOrden = trozo('## 0 ·', '## 1 ·');
const enOrden = [...elOrden.matchAll(/^\| \*\*\d+\*\* *\|[^|]*\|([^|]*)\|/gm)].flatMap(
  ([, numeros]) => numeros?.match(/\d+/g) ?? [],
);
/** Las que no van en el orden, con su porqué escrito debajo de la tabla. */
const debajo = elOrden.slice(elOrden.indexOf('**Dentro de la 64**'));
const aparte = new Set(debajo.match(/\b\d{1,3}\b/g));
const conFila = [...trozo('## 1 ·', '## 4 ·').matchAll(/^\| *(\d+)(?: bis)? *\|/gm)].map(
  ([, n]) => n ?? '',
);

describe('las pruebas pendientes', () => {
  it('se leen las dos partes', () => {
    expect(enOrden.length).toBeGreaterThan(100);
    expect(conFila.length).toBeGreaterThan(100);
  });

  it('cada prueba está en el orden, o dice por qué no', () => {
    const perdidas = conFila.filter((n) => !enOrden.includes(n) && !aparte.has(n));
    expect(perdidas, 'se ponen en el apartado 0, donde toque').toEqual([]);
  });

  it('ninguna sale dos veces, y todas tienen sus pasos abajo', () => {
    expect(enOrden.filter((n, i) => enOrden.indexOf(n) !== i)).toEqual([]);
    expect(enOrden.filter((n) => !conFila.includes(n))).toEqual([]);
  });
});
