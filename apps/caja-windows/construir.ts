// La caja para Windows (0119): el proceso principal y el puente, de TypeScript a un solo fichero
// cada uno. Electron se queda fuera: lo pone el propio programa.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { build, type BuildOptions } from 'esbuild';

const comun: BuildOptions = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
  logLevel: 'warning',
  legalComments: 'none',
};

await build({ ...comun, entryPoints: ['src/principal.ts'], outfile: 'dist/principal.cjs' });
// El puente corre aislado y sin Node: solo puede pedir «electron», y nada más.
await build({ ...comun, entryPoints: ['src/puente.ts'], outfile: 'dist/puente.cjs' });

// **El ayudante** (0179): USB, el puerto serie, OPOS y dibujar el papel. Lo compila el propio Windows
// (csc.exe del .NET Framework 4, en todos los Windows 10 y 11), para 32 bits por OPOS. Fuera de
// Windows no se compila: el programa solo se empaqueta en Windows.
const csc = join(
  process.env['WINDIR'] ?? 'C:\\Windows',
  'Microsoft.NET',
  'Framework',
  'v4.0.30319',
  'csc.exe',
);
if (process.platform === 'win32') {
  if (!existsSync(csc)) throw new Error(`No está el compilador de C# de Windows: ${csc}`);
  mkdirSync('dist', { recursive: true });
  execFileSync(
    csc,
    [
      '-nologo',
      '-target:exe',
      '-platform:x86',
      '-optimize+',
      '-warnaserror+',
      `-out:${join('dist', 'estook-ayudante.exe')}`,
      '-r:System.Management.dll',
      '-r:System.Web.Extensions.dll',
      '-r:System.Drawing.dll',
      join('ayudante', 'Ayudante.cs'),
    ],
    { stdio: 'inherit' },
  );
}
