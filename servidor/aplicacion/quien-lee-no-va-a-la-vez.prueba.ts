import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * **Leer como otra persona no va a la vez que nada** (0265). `comoSiFuera` cambia quién lee en la base, y eso
 * es de la transacción entera: dentro de un `Promise.all`, lo de al lado se lee con la identidad que toque en
 * ese instante. Así la tienda online salía sin las opciones de sus platos, y sin ningún error.
 */
const AQUI = fileURLToPath(new URL('.', import.meta.url));
const CAMBIAN_QUIEN_LEE = ['comoSiFuera', 'comoQuienLlevaLaCarta', 'loDeAhora', 'laCartaOnline'];

function losFicheros(carpeta: string): readonly string[] {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory()
      ? losFicheros(join(carpeta, f.name))
      : f.name.endsWith('.ts') && !f.name.endsWith('.prueba.ts')
        ? [join(carpeta, f.name)]
        : [],
  );
}

/** Lo que hay entre los paréntesis de cada `Promise.all(…)`. */
function loQueVaALaVez(codigo: string): readonly string[] {
  const trozos: string[] = [];
  for (let i = codigo.indexOf('Promise.all('); i >= 0; i = codigo.indexOf('Promise.all(', i + 1)) {
    let hondo = 0;
    const desde = i + 'Promise.all'.length;
    for (let j = desde; j < codigo.length; j += 1) {
      if (codigo[j] === '(') hondo += 1;
      if (codigo[j] === ')') hondo -= 1;
      if (hondo === 0) {
        trozos.push(codigo.slice(desde, j));
        break;
      }
    }
  }
  return trozos;
}

const losQueLoHacen = (codigo: string) =>
  loQueVaALaVez(codigo).flatMap((t) =>
    CAMBIAN_QUIEN_LEE.filter((f) => new RegExp(`\\b${f}(<[^>]*>)?\\(`).test(t)),
  );

describe('leer como otra persona', () => {
  it('no va dentro de un Promise.all en ningún fichero del servidor', () => {
    const malos = losFicheros(AQUI).flatMap((f) =>
      losQueLoHacen(readFileSync(f, 'utf8')).map((cual) => `${f.slice(AQUI.length)}: ${cual}`),
    );
    expect(malos).toEqual([]);
  });

  it('y si alguien lo mete, se ve', () => {
    expect(
      losQueLoHacen('await Promise.all([leer(a), comoQuienLlevaLaCarta(c, l, (s) => x(s))]);'),
    ).toEqual(['comoQuienLlevaLaCarta']);
  });
});
