#!/usr/bin/env node
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { escribirPng, leerPng, reducir } from './png.mjs';

/**
 * Reducir a Fogón al tamaño en el que se ve.
 *
 * `Fogonicono.png` mide 2048 × 2048 y pesa 1,2 MB. En la barra se pinta a 22 px de lado y
 * a 40 en el chat: esto lo deja a 128 px —el doble, para que se vea nítido en una pantalla
 * de retina— **sin tocar el dibujo**: es la misma imagen, con menos píxeles.
 *
 *   node herramientas/reducir-marca.mjs
 *
 * Se ejecuta cuando cambie el original. Lo que sale se sube al repositorio.
 *
 * El logo ya no pasa por aquí: desde el 3-dic-2026 es el SVG original de Richi, y lo
 * reparte `herramientas/iconos-de-marca.mjs`.
 */
const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const MARCA = join(RAIZ, 'packages/ui/marca');

const APLICACIONES = ['web', 'app', 'carta', 'admin', 'tpv'];

const original = leerPng(await readFile(join(MARCA, 'Fogonicono.png')));
const png = escribirPng(reducir(original, 128, 128));
await writeFile(join(MARCA, 'fogon.png'), png);
console.log(`  fogon.png  128x128  ·  ${(png.length / 1024).toFixed(1)} KB`);

for (const aplicacion of APLICACIONES) {
  const carpeta = join(RAIZ, 'apps', aplicacion, 'public/marca');
  await mkdir(carpeta, { recursive: true });
  await copyFile(join(MARCA, 'fogon.png'), join(carpeta, 'fogon.png'));
}

console.log(`\nRepartido a apps/{${APLICACIONES.join(',')}}/public/marca`);
