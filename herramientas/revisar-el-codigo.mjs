#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * El repaso de estilo (`pnpm lint`), **por partes** (lección 435).
 *
 * ── Por qué no de una vez ───────────────────────────────────────────────────
 *
 * Mira los tipos, y para eso carga cada aplicación entera. De una vez, las cargaba todas y no
 * soltaba ninguna: el 26-dic pasó de 4 GB y se le subió el tope a 6 (lección 404); el 31-dic volvió
 * a llenarse, en un pull request que solo traía documentos. Subirlo otra vez era esperar a la
 * siguiente. Cada parte es un proceso, y al acabar devuelve lo suyo.
 *
 * ── Que no se quede nada sin mirar ──────────────────────────────────────────
 *
 * La última parte es **todo lo demás**: el repositorio entero menos las de arriba. Una carpeta
 * nueva entra ahí sola. Lo vigila `revisar-el-codigo.prueba.ts`.
 */
const RAIZ = fileURLToPath(new URL('../', import.meta.url));

/** Las que más pesan, cada una por su cuenta. */
export const APARTE = ['apps/app', 'apps/tpv', 'servidor'];

/** Lo que se le pide a cada parte. */
export const PARTES = [
  ...APARTE.map((carpeta) => ({ nombre: carpeta, mira: [carpeta] })),
  {
    nombre: 'todo lo demás',
    mira: ['.', ...APARTE.flatMap((carpeta) => ['--ignore-pattern', `${carpeta}/**`])],
  },
];

/** De dos en dos: con las cuatro a la vez, la máquina de GitHub se quedaría justa. */
const A_LA_VEZ = 2;
const MEMORIA_DE_CADA_UNA = 6144;

function repasar({ nombre, mira }) {
  return new Promise((acabar) => {
    const desde = performance.now();
    const proceso = spawn(
      process.execPath,
      [
        `--max-old-space-size=${String(MEMORIA_DE_CADA_UNA)}`,
        join(RAIZ, 'node_modules/eslint/bin/eslint.js'),
        ...mira,
        ...process.argv.slice(2),
      ],
      { cwd: RAIZ },
    );
    let dicho = '';
    proceso.stdout.on('data', (trozo) => (dicho += String(trozo)));
    proceso.stderr.on('data', (trozo) => (dicho += String(trozo)));
    proceso.on('close', (codigo, senal) => {
      const segundos = ((performance.now() - desde) / 1000).toFixed(0);
      const bien = codigo === 0;
      // Un corte (sin memoria, o parado desde fuera) no nombra ningún fichero: se dice aparte.
      const como = bien
        ? 'bien'
        : codigo === 1
          ? 'con fallos'
          : `cortado (${String(codigo ?? senal)}): no es un fallo del código, el repaso no acabó`;
      console.log(`\n── ${nombre} · ${como} · ${segundos} s`);
      if (dicho.trim() !== '') console.log(dicho.trim());
      acabar(bien);
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const quedan = [...PARTES];
  const resultados = [];
  await Promise.all(
    Array.from({ length: A_LA_VEZ }, async () => {
      for (let parte = quedan.shift(); parte !== undefined; parte = quedan.shift()) {
        resultados.push(await repasar(parte));
      }
    }),
  );
  process.exitCode = resultados.every(Boolean) ? 0 : 1;
}
