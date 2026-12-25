import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LAS_QUE_VALEN, LO_DEMAS, lasLicencias, losAutoresDe } from './licencias.ts';

const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const { licencias, loDemas } = lasLicencias(RAIZ);
const todas = licencias.flatMap((l) => l.librerias);

/** La página «Licencias» de la web (0220): se lee de lo instalado, y nada se queda sin su autor. */
describe('las licencias de lo que usamos', () => {
  it('están las librerías de cada app, de los paquetes, del servidor y de la caja', () => {
    const nombres = new Set(todas.map((l) => l.nombre));
    for (const carpeta of ['apps', 'packages']) {
      for (const una of readdirSync(`${RAIZ}${carpeta}`))
        lasDeclaradas(`${carpeta}/${una}`, nombres);
    }
    lasDeclaradas('servidor', nombres);
    // Las que se declaran «de construir» y van dentro, y una de las que traen otras.
    for (const dentro of ['electron', 'tailwindcss', 'd3-array']) expect(nombres).toContain(dentro);
  });

  it('**ninguna obliga a abrir el código ni prohíbe venderlo**: una licencia nueva se lee antes', () => {
    const nuevas = todas.filter((l) => !LAS_QUE_VALEN.has(l.licencia));
    expect(nuevas.map((l) => `${l.nombre}: ${l.licencia}`)).toEqual([]);
  });

  it('no dice qué versión se usa: es una pista para quien ataque', () => {
    expect(todas.filter((l) => 'version' in l || /@\d/.test(l.nombre))).toEqual([]);
    expect(todas.filter((l) => l.nombre === 'react-is')).toHaveLength(1);
  });

  it('todas dicen su autor, y ningún correo', () => {
    for (const l of todas) {
      expect(l.autores.length, l.nombre).toBeGreaterThan(0);
      expect(l.autores.join(' '), l.nombre).not.toMatch(/\S@\S+\.\S/);
      expect(l.autores.join(' '), l.nombre).not.toMatch(/^Los autores de/);
    }
  });

  it('las que piden llevar su texto, lo llevan entero', () => {
    const sinTexto = licencias.filter((l) => l.texto === null).map((l) => l.nombre);
    // GSAP enlaza la suya; «MIT AND ISC» son las dos de al lado.
    expect(sinTexto.sort()).toEqual([
      'MIT AND ISC',
      "Standard 'no charge' license: https://gsap.com/standard-license.",
    ]);
    const mit = licencias.find((l) => l.nombre === 'MIT')?.texto ?? '';
    expect(mit).toContain('Permission is hereby granted, free of charge');
    expect(mit).toContain('THE SOFTWARE IS PROVIDED');
  });

  it('cada letra que se entrega dice de quién es', () => {
    const conDueno = new Set(LO_DEMAS.flatMap((x) => x.ficheros ?? []));
    for (const carpeta of ['packages/ui/fuentes', 'apps/web/src/web/fuentes']) {
      for (const f of readdirSync(`${RAIZ}${carpeta}`).filter((n) =>
        /\.(woff2?|ttf|otf)$/.test(n),
      )) {
        expect(conDueno, `${carpeta}/${f}`).toContain(f);
      }
    }
    expect(loDemas.map((x) => x.nombre)).toEqual(
      expect.arrayContaining(['Lucide', 'Montserrat', 'JetBrains Mono', 'Foodiesfeed']),
    );
  });

  it('el autor se lee de su licencia, sin su correo y sin lo que no es suyo', () => {
    expect(
      losAutoresDe(
        [
          'MIT License',
          ' * Copyright (c) 2015 Ana Pérez <ana@example.com>',
          'Copyright [yyyy] [name of copyright owner]',
          'The above copyright notice and this permission notice shall be included',
          'Copyright (C) 1989, 1991 Free Software Foundation, Inc.',
        ].join('\n'),
      ),
    ).toEqual(['Copyright (c) 2015 Ana Pérez']);
  });
});

function lasDeclaradas(carpeta: string, nombres: ReadonlySet<string>): void {
  let ficha: { dependencies?: Record<string, string> };
  try {
    ficha = JSON.parse(readFileSync(`${RAIZ}${carpeta}/package.json`, 'utf8')) as typeof ficha;
  } catch {
    return;
  }
  for (const nombre of Object.keys(ficha.dependencies ?? {})) {
    if (!nombre.startsWith('@estook/')) expect(nombres, carpeta).toContain(nombre);
  }
}
