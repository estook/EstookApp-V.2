#!/usr/bin/env node
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

/**
 * La marca de Estook, de los originales vectoriales a lo que piden las aplicaciones.
 *
 * Los originales los dio Richi el 3-dic-2026 (logo horizontal y símbolo, en negro y en
 * blanco). Viven en `packages/ui/marca/` y son **los únicos dueños de la forma**:
 *
 *   estook-logo.svg            el logo horizontal, para fondos claros
 *   estook-logo-oscuro.svg     el mismo, para fondos oscuros (letras blancas)
 *   estook-simbolo.svg         el símbolo, para fondos claros
 *   estook-simbolo-blanco.svg  el mismo, para fondos oscuros
 *
 * Esta herramienta saca de ellos el favicon (SVG, que se pone blanco en una pestaña
 * oscura) y los PNG que el sistema operativo exige (el icono del iPhone, los de la app
 * instalable, la insignia de los avisos y el de la caja de Windows), y lo reparte todo:
 *
 *   node herramientas/iconos-de-marca.mjs
 *
 * Lo que sale se sube al repositorio. Los PNG se pintan con el Chromium de las pruebas de
 * pantalla (Playwright, que ya está), así que salen exactos del SVG y sin dependencias nuevas.
 */
const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const MARCA = join(RAIZ, 'packages/ui/marca');

const FONDO_CLARO = '#FAFAF8';

const simbolo = await readFile(join(MARCA, 'estook-simbolo.svg'), 'utf8');
const caja = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(simbolo);
if (caja === null) throw new Error('estook-simbolo.svg no tiene viewBox');
const ANCHO = Number(caja[1]);
const ALTO = Number(caja[2]);

/**
 * El favicon: el símbolo centrado en un cuadrado, con margen (sin él toca el borde de la
 * pestaña y se ve sucio). Sin fondo, y **lo negro se vuelve blanco en una pestaña oscura**,
 * que si no desaparece; el naranja se queda, que es la marca.
 */
function elFavicon() {
  const LADO = 1024;
  const escala = (LADO * 0.69) / ALTO;
  const x = (LADO - ANCHO * escala) / 2;
  const y = (LADO - ALTO * escala) / 2;
  const trazos = [...simbolo.matchAll(/<path d="([^"]+)"( fill="[^"]+")?\/>/g)]
    .map(([, d, color]) => (color ? `<path d="${d}"${color}/>` : `<path class="o" d="${d}"/>`))
    .join('\n    ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${String(LADO)} ${String(LADO)}" role="img" aria-label="Estook">
  <!-- El favicon. Lo genera herramientas/iconos-de-marca.mjs de estook-simbolo.svg: no se edita a mano. -->
  <style>.o{fill:#000}@media (prefers-color-scheme: dark){.o{fill:#fff}}</style>
  <g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${escala.toFixed(4)})">
    ${trazos}
  </g>
</svg>
`;
}

await writeFile(join(MARCA, 'favicon.svg'), elFavicon());

/** Los PNG: el lado, el fondo (o transparente), el margen y si va todo en blanco. */
const LOS_PNG = [
  // iPhone: sin transparencia (iOS la rellena de negro y el símbolo negro desaparecería).
  { nombre: 'apple-touch-icon.png', lado: 180, fondo: FONDO_CLARO, margen: 0.18 },
  // La app instalable, «any»: con fondo, para que se pueda recortar sin hueco.
  { nombre: 'pwa-192.png', lado: 192, fondo: FONDO_CLARO, margen: 0.16 },
  { nombre: 'pwa-512.png', lado: 512, fondo: FONDO_CLARO, margen: 0.16 },
  // «maskable»: Android lo recorta en círculo, y solo lo de dentro del 80 % es seguro.
  { nombre: 'pwa-512-recortable.png', lado: 512, fondo: FONDO_CLARO, margen: 0.25 },
  // La insignia de los avisos (0070): blanca y sin fondo; Android solo mira la silueta.
  { nombre: 'insignia-96.png', lado: 96, fondo: null, margen: 0.1, blanco: true },
];

const navegador = await chromium.launch();
const pagina = await navegador.newPage({ deviceScaleFactor: 1 });
const enDatos = `data:image/svg+xml;base64,${Buffer.from(simbolo).toString('base64')}`;

async function pintar({ lado, fondo, margen, blanco = false }) {
  await pagina.setViewportSize({ width: lado, height: lado });
  const alto = lado * (1 - margen * 2);
  await pagina.setContent(`<!doctype html>
<html><body style="margin:0">
  <div style="width:${String(lado)}px;height:${String(lado)}px;display:flex;align-items:center;justify-content:center;background:${fondo ?? 'transparent'}">
    <img src="${enDatos}" style="height:${String(alto)}px;width:auto;${blanco ? 'filter:brightness(0) invert(1)' : ''}">
  </div>
</body></html>`);
  // Corre dentro de Chromium: allí sí hay `document`.
  await pagina.waitForFunction(() => globalThis.document.images[0]?.complete === true);
  return pagina.screenshot({ omitBackground: fondo === null, type: 'png' });
}

for (const png of LOS_PNG) {
  const bytes = await pintar(png);
  await writeFile(join(MARCA, png.nombre), bytes);
  console.log(
    `  ${png.nombre.padEnd(24)} ${String(png.lado)} px · ${(bytes.length / 1024).toFixed(1)} KB`,
  );
}

// La caja de Windows (electron-builder pide 256 px o más): el de la app instalable.
await writeFile(
  join(RAIZ, 'apps/caja-windows/recursos/icono.png'),
  await pintar({ lado: 512, fondo: FONDO_CLARO, margen: 0.16 }),
);

// El logo de los correos (0278): los programas de correo no pintan un SVG. Al doble de como se ve, 132 px.
const logo = await readFile(join(MARCA, 'estook-logo.svg'), 'utf8');
await pagina.setViewportSize({ width: 264, height: 200 });
await pagina.setContent(
  `<!doctype html><html><body style="margin:0"><img src="data:image/svg+xml;base64,${Buffer.from(logo).toString('base64')}" style="display:block;width:264px;height:auto"></body></html>`,
);
await pagina.waitForFunction(() => globalThis.document.images[0]?.complete === true);
await writeFile(
  join(RAIZ, 'apps/web/public/marca/estook-logo-correo.png'),
  await pagina.locator('img').screenshot({ omitBackground: true, type: 'png' }),
);

await navegador.close();

/*
 * Y se reparte a las cinco aplicaciones. Vite copia `public/` tal cual, y un
 * `<link rel="icon">` lo pide por su dirección, no por un import: se copia desde aquí, y no
 * a mano, para que las cinco copias no puedan separarse nunca.
 */
const APLICACIONES = ['web', 'app', 'carta', 'admin', 'tpv'];
const AL_PUBLICO = [
  'favicon.svg',
  'estook-logo.svg',
  'estook-logo-oscuro.svg',
  ...LOS_PNG.map((p) => p.nombre),
];

for (const aplicacion of APLICACIONES) {
  const destino = join(RAIZ, 'apps', aplicacion, 'public/marca');
  await mkdir(destino, { recursive: true });
  for (const fichero of AL_PUBLICO) await copyFile(join(MARCA, fichero), join(destino, fichero));
}

console.log(`\nRepartidos a apps/{${APLICACIONES.join(',')}}/public/marca y a la caja de Windows.`);
