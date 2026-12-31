#!/usr/bin/env node
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

/**
 * Los logos de Uber Eats y Glovo, al tamaño en el que se ven (0264).
 *
 * Los originales son los que dio Richi el 31-dic-2026: `uber-eats-original.webp` (1024 px) y
 * `glovo-original.png` (1200 px). En la app y en la caja se pintan de 24 a 46 px: esto los deja a
 * 192, que se ven nítidos hasta en una pantalla de cuatro píxeles por punto. **El dibujo y los
 * colores no se tocan**: solo se recorta fondo liso de alrededor, que a 24 px se comía el nombre.
 *
 *   node herramientas/logos-de-las-plataformas.mjs
 *
 * Se ejecuta si cambia un original. Lo que sale se sube al repositorio.
 */
const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const MARCA = join(RAIZ, 'packages/ui/marca');
const LADO = 192;

/** De cada original, el cuadrado que se queda: dónde empieza y cuánto mide. */
const LOGOS = [
  { de: 'uber-eats-original.webp', a: 'uber-eats.webp', x: 72, y: 72, lado: 880 },
  { de: 'glovo-original.png', a: 'glovo.webp', x: 149, y: 94, lado: 920 },
];

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
for (const { de, a, x, y, lado } of LOGOS) {
  const tipo = de.endsWith('.png') ? 'image/png' : 'image/webp';
  const original = `data:${tipo};base64,${(await readFile(join(MARCA, de))).toString('base64')}`;
  // Corre dentro de Chromium: allí sí hay `document`. Con calidad 1, WebP no pierde nada.
  const { datos, fondo } = await pagina.evaluate(
    async ({ original, x, y, lado, LADO }) => {
      const { document, Image } = globalThis;
      const imagen = new Image();
      imagen.src = original;
      await imagen.decode();
      const lienzo = document.createElement('canvas');
      lienzo.width = LADO;
      lienzo.height = LADO;
      const pincel = lienzo.getContext('2d');
      pincel.imageSmoothingQuality = 'high';
      pincel.drawImage(imagen, x, y, lado, lado, 0, 0, LADO, LADO);
      const [r, g, b] = pincel.getImageData(LADO / 2, 4, 1, 1).data;
      return {
        datos: lienzo.toDataURL('image/webp', 1),
        fondo: `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`,
      };
    },
    { original, x, y, lado, LADO },
  );
  const bytes = Buffer.from(datos.split(',')[1], 'base64');
  await writeFile(join(MARCA, a), bytes);
  for (const aplicacion of ['app', 'tpv']) {
    await copyFile(join(MARCA, a), join(RAIZ, 'apps', aplicacion, 'public/marca', a));
  }
  console.log(
    `  ${a.padEnd(16)} ${String(LADO)} px · ${(bytes.length / 1024).toFixed(1)} KB · fondo ${fondo}`,
  );
}
await navegador.close();
console.log('\nRepartidos a apps/{app,tpv}/public/marca');
