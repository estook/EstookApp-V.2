import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MARCAS } from './lasMarcas.ts';
import {
  LAS_FOTOS,
  LAS_SECCIONES_DE_FOTOS,
  laFotoDeLaMarca,
  lasFotosQueSalen,
  lasQueSeParecen,
  lasSeccionesEnOrden,
} from './nuestrasFotos.ts';

const CARPETA = fileURLToPath(new URL('../../public/nuestras-fotos/', import.meta.url));
/** El ancho y el alto de un WebP con cabecera extendida («VP8X»), que es como las guarda el navegador. */
const medida = (bytes: Buffer) => ({
  ancho: bytes.readUIntLE(24, 3) + 1,
  alto: bytes.readUIntLE(27, 3) + 1,
});

describe('los ficheros de nuestras fotos', () => {
  it('cada foto tiene la grande y la pequeña, y no sobra ningún fichero', () => {
    const ficheros = readdirSync(CARPETA).filter((f) => f.endsWith('.webp'));
    const esperados = LAS_FOTOS.flatMap((f) => [`${f.id}.webp`, `${f.id}-mini.webp`]);
    expect([...ficheros].sort()).toEqual([...esperados].sort());
  });

  it('caben en lo que acepta el servidor, y la grande mide lo que pide Uber', () => {
    for (const { id } of LAS_FOTOS) {
      const grande = readFileSync(`${CARPETA}${id}.webp`);
      const mini = readFileSync(`${CARPETA}${id}-mini.webp`);
      expect(grande.subarray(8, 16).toString('latin1'), id).toBe('WEBPVP8X');
      expect(grande.length, id).toBeLessThan(200_000);
      expect(mini.length, id).toBeLessThan(40_000);
      const { ancho, alto } = medida(grande);
      expect(ancho, id).toBeGreaterThanOrEqual(550);
      expect(alto, id).toBeGreaterThanOrEqual(440);
    }
  });

  it('cada foto de comida dice de dónde sale', () => {
    const origen = readFileSync(`${CARPETA}LEEME.md`, 'utf8');
    for (const f of LAS_FOTOS.filter((una) => una.seccion !== 'Marcas')) {
      expect(origen, f.id).toContain(`\`${f.id}\``);
    }
  });
});

describe('las secciones', () => {
  it('ninguna está vacía ni hay dos fotos iguales', () => {
    for (const s of LAS_SECCIONES_DE_FOTOS) {
      expect(LAS_FOTOS.filter((f) => f.seccion === s).length, s).toBeGreaterThanOrEqual(5);
    }
    expect(new Set(LAS_FOTOS.map((f) => f.id)).size).toBe(LAS_FOTOS.length);
    expect(new Set(LAS_FOTOS.map((f) => f.nombre)).size).toBe(LAS_FOTOS.length);
  });

  it('están las 22 marcas', () => {
    expect(LAS_FOTOS.filter((f) => f.seccion === 'Marcas')).toHaveLength(MARCAS.length);
  });

  it('para una bebida, las suyas van delante, y no se pierde ninguna', () => {
    expect(lasSeccionesEnOrden(true).slice(0, 2)).toEqual(['Marcas', 'Bebidas']);
    expect([...lasSeccionesEnOrden(true)].sort()).toEqual([...LAS_SECCIONES_DE_FOTOS].sort());
    expect(lasSeccionesEnOrden(false)).toEqual(LAS_SECCIONES_DE_FOTOS);
  });
});

describe('las que se parecen, por el nombre', () => {
  const primera = (nombre: string, esBebida = false) =>
    lasQueSeParecen({ nombre, esBebida })[0]?.id;

  it.each([
    ['Pizza margarita', 'pizza-margarita'],
    ['PIZZAS HAWAIANAS', 'pizza-hawaiana'],
    ['Chuletón de vaca madurada', 'chuleton'],
    ['Hamburguesa doble con queso', 'hamburguesa-con-queso'],
    ['Paella valenciana', 'paella'],
    ['Patatas bravas', 'patatas-fritas'],
    ['Tarta de queso casera', 'tarta-de-queso'],
    ['Ensalada césar', 'ensalada-cesar'],
    ['Jamón ibérico', 'jamon'],
  ])('%s → %s', (nombre, id) => {
    expect(primera(nombre)).toBe(id);
  });

  it.each([
    ['Caña', 'cerveza'],
    ['Copa de Rioja', 'vino-tinto'],
    ['Café con leche', 'cafe-con-leche'],
    ['Zumo de naranja natural', 'zumo-de-naranja'],
  ])('la bebida %s → %s', (nombre, id) => {
    expect(primera(nombre, true)).toBe(id);
  });

  it('una pizza que no tenemos enseña otras pizzas, y solo pizzas', () => {
    const salen = lasQueSeParecen({ nombre: 'Pizza de trufa', esBebida: false });
    expect(salen.every((f) => f.seccion === 'Pizzas')).toBe(true);
    expect(salen).toHaveLength(5);
  });

  it('lo que no se parece a nada no propone nada', () => {
    expect(lasQueSeParecen({ nombre: 'Callos a la madrileña', esBebida: false })).toEqual([]);
  });

  it('nunca mezcla comida y bebida, ni propone una marca', () => {
    for (const nombre of ['Chocolate', 'Limón', 'Café', 'Estrella Damm', 'Cola de vaca']) {
      expect(
        lasQueSeParecen({ nombre, esBebida: true }).every((f) => f.seccion === 'Bebidas'),
        nombre,
      ).toBe(true);
      expect(
        lasQueSeParecen({ nombre, esBebida: false }).every(
          (f) => f.seccion !== 'Bebidas' && f.seccion !== 'Marcas',
        ),
        nombre,
      ).toBe(true);
    }
  });
});

describe('la galería', () => {
  const salen = (busca: string, familia: string | null = null) =>
    lasFotosQueSalen({ seccion: 'Marcas', busca, familia }).map((f) => f.id);

  it('el buscador mira en todas las secciones, sin tildes y a medio escribir', () => {
    expect(salen('chulet')).toContain('chuleton');
    expect(salen('CHULETÓN')).toContain('chuleton');
    expect(salen('cervez')).toEqual(
      expect.arrayContaining(['cerveza', laFotoDeLaMarca('mahou'), laFotoDeLaMarca('1906')]),
    );
    expect(salen('coca')).toEqual(
      ['coca-cola', 'coca-cola-light', 'coca-cola-zero'].map(laFotoDeLaMarca),
    );
    expect(salen('zzz')).toEqual([]);
  });

  it('si se sabe la familia pero no cuál, las suyas van primero y están todas', () => {
    const conFanta = salen('', 'Fanta');
    expect(conFanta.slice(0, 2)).toEqual(['fanta-naranja', 'fanta-limon'].map(laFotoDeLaMarca));
    expect(conFanta).toHaveLength(MARCAS.length);
  });
});
