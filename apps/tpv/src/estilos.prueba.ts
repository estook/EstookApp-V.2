import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * **El TPV se dibuja sin tirones** (0206; Richi, 23-dic: «los pulsos se ven lentos y el ratón tarda»).
 * Lo que lo frenaba no era la API: era dibujar. Aquí se vigila lo que lo volvería a frenar.
 */
const css = readFileSync(new URL('./estilos.css', import.meta.url), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);

/** Los trozos `selector { … }` de primer nivel, con sus llaves de dentro. */
function losBloques(texto: string): { readonly cabeza: string; readonly cuerpo: string }[] {
  const bloques: { cabeza: string; cuerpo: string }[] = [];
  let hondo = 0;
  let desde = 0;
  let cabeza = '';
  for (let i = 0; i < texto.length; i += 1) {
    if (texto[i] === '{') {
      if (hondo === 0) {
        cabeza = texto.slice(desde, i).trim();
        desde = i + 1;
      }
      hondo += 1;
    } else if (texto[i] === '}') {
      hondo -= 1;
      if (hondo === 0) {
        bloques.push({ cabeza, cuerpo: texto.slice(desde, i) });
        desde = i + 1;
      }
    }
  }
  return bloques;
}

describe('el TPV se dibuja sin tirones (0206)', () => {
  const bloques = losBloques(css);

  it('solo desenfoca lo que flota sobre lo que se desplaza, nunca los paneles ni las mesas', () => {
    const conDesenfoque = bloques
      .filter((b) => /backdrop-filter/.test(b.cuerpo))
      .map((b) => b.cabeza);
    expect(conDesenfoque.sort()).toEqual(['.cara-cerrar', '@utility vidrio-flotante']);
  });

  it('lo que se anima solo cambia transform y opacity: nada obliga a pintar en cada imagen', () => {
    const animaciones = bloques.filter((b) => b.cabeza.startsWith('@keyframes'));
    expect(animaciones.length).toBeGreaterThan(8);
    const otras = animaciones.flatMap((a) =>
      [...a.cuerpo.matchAll(/([a-z-]+)\s*:/g)]
        .map((m) => m[1])
        .filter((p) => p !== 'transform' && p !== 'opacity')
        .map((p) => `${a.cabeza}: ${String(p)}`),
    );
    expect(otras).toEqual([]);
  });
});
