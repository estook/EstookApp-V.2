import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * **Los comandos de los pasos funcionan en el PowerShell de Richi.** El suyo no deja ejecutar scripts, así
 * que `pnpm` a secas falla: va siempre con `.\estook.cmd`. Y no entiende `&&`. El 31-dic, los pasos de las
 * librerías le mandaban un `pnpm install` que le dio error.
 */
const PASOS = fileURLToPath(new URL('../docs/pasos/', import.meta.url));

const losQueFallan = (texto: string): string[] =>
  [...texto.matchAll(/```powershell\r?\n([\s\S]*?)```/g)]
    .flatMap(([, bloque = '']) => bloque.split(/\r?\n/))
    .filter((linea) => /^\s*(pnpm|npm|npx)\b/.test(linea) || linea.includes('&&'));

describe('los comandos de los pasos', () => {
  it('ninguno llama a pnpm a secas ni encadena con &&', () => {
    const ficheros = readdirSync(PASOS).filter((nombre) => nombre.endsWith('.md'));
    expect(ficheros.length).toBeGreaterThan(50);
    const malos = ficheros.flatMap((nombre) =>
      losQueFallan(readFileSync(`${PASOS}${nombre}`, 'utf8')).map((l) => `${nombre}: ${l.trim()}`),
    );
    expect(malos, 'Con el lanzador: .\\estook.cmd install').toEqual([]);
  });
});
