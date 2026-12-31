import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DE_PUBLIC, DE_PUBLIC_DEL_TPV } from './trabajador-de-servicio.ts';

/**
 * **Los logos de Uber Eats y Glovo son los de verdad, y en todas partes los mismos** (0264). Antes
 * eran letras que se les parecían, escritas en tres sitios, y cada uno iba por su lado.
 */
const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const LOGOS = ['uber-eats.webp', 'glovo.webp'];

function elCodigoDe(carpeta: string): readonly { fichero: string; texto: string }[] {
  return readdirSync(join(RAIZ, carpeta), { recursive: true, encoding: 'utf8' })
    .filter((fichero) => /\.(tsx|css)$/.test(fichero))
    .map((fichero) => ({ fichero, texto: readFileSync(join(RAIZ, carpeta, fichero), 'utf8') }));
}

describe('los logos de las plataformas', () => {
  it.each(LOGOS)('%s es el mismo en la app y en la caja', (logo) => {
    const original = readFileSync(join(RAIZ, 'packages/ui/marca', logo));
    for (const app of ['app', 'tpv']) {
      const suyo = readFileSync(join(RAIZ, 'apps', app, 'public/marca', logo));
      expect(suyo.equals(original), app).toBe(true);
    }
  });

  it.each(LOGOS)(
    '%s se guarda al instalar: sin internet, los pedidos lo siguen llevando',
    (logo) => {
      expect(DE_PUBLIC).toContain(`marca/${logo}`);
      expect(DE_PUBLIC_DEL_TPV).toContain(`marca/${logo}`);
    },
  );

  it('nadie vuelve a escribirlos con letras: se usa `LogoDePlataforma`', () => {
    const copias = ['apps/app/src', 'apps/tpv/src']
      .flatMap(elCodigoDe)
      .filter(({ texto }) => /\.?logo-(uber|glovo)\b|function LogoDe(Uber|Glovo)\b/.test(texto))
      .map(({ fichero }) => fichero);
    expect(copias).toEqual([]);
  });
});
