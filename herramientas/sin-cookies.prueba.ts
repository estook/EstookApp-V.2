import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * **Estook no usa cookies** (Richi, 25-dic; 0225), y por eso la web no pide permiso para nada al entrar. Si
 * un día alguien pone una, o una librería que las ponga, esta prueba lo dice antes que un cliente.
 *
 * Mira el código (nadie escribe ni manda una) y las librerías (ninguna de las que sirven para eso o para
 * seguir a quien entra). Que un navegador de verdad acabe sin ninguna lo mira `sin-cookies.spec.ts`.
 */

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const git = (...que: string[]) =>
  execFileSync('git', que, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    .split('\n')
    .filter((f) => f !== '' && existsSync(join(RAIZ, f)));
const leer = (fichero: string) => readFileSync(join(RAIZ, fichero), 'utf8');

const LO_QUE_PONE_UNA = [
  /document\s*\.\s*cookie\s*(\+?=)(?!=)/,
  /cookieStore\s*\.\s*set/,
  /['"`]set-cookie['"`]/i,
  /\bsetCookie\s*\(/,
  /credentials\s*:\s*['"]include['"]/,
];

const LIBRERIAS =
  /(^|\/)(js-cookie|universal-cookie|react-cookie|cookies-next|tough-cookie|gtag|ga-4-react|react-ga4?|posthog-js|mixpanel-browser|hotjar|@hotjar\/.+|@amplitude\/.+|@segment\/.+|@vercel\/analytics|react-facebook-pixel|@intercom\/.+|crisp-sdk-web)$/;

const SITIOS_QUE_LAS_PONEN =
  /googletagmanager\.com|google-analytics\.com|connect\.facebook\.net|static\.hotjar\.com|clarity\.ms|doubleclick\.net/;

const ficheros = git(
  'ls-files',
  '--cached',
  '--others',
  '--exclude-standard',
  'apps',
  'packages',
  'servidor',
  'supabase',
).filter((f) => /\.(ts|tsx|js|mjs|html)$/.test(f) && !/\.(prueba|spec)\.tsx?$/.test(f));

describe('Estook no usa cookies', () => {
  it('ningún fichero escribe ni manda una, ni llama a quien las pone', () => {
    expect(ficheros.length).toBeGreaterThan(500);
    const las = ficheros.flatMap((fichero) => {
      const texto = leer(fichero);
      return [...LO_QUE_PONE_UNA, SITIOS_QUE_LAS_PONEN]
        .filter((cual) => cual.test(texto))
        .map((cual) => `${fichero}: ${String(cual)}`);
    });
    expect(las).toEqual([]);
  });

  it('ninguna app lleva una librería de cookies ni de seguir a quien entra', () => {
    const suyas = git('ls-files', '*package.json').flatMap((fichero) => {
      const { dependencies = {} } = JSON.parse(leer(fichero)) as {
        dependencies?: Record<string, string>;
      };
      return Object.keys(dependencies)
        .filter((nombre) => LIBRERIAS.test(nombre))
        .map((nombre) => `${fichero}: ${nombre}`);
    });
    expect(suyas).toEqual([]);
  });

  it('y la prueba sabe reconocer una', () => {
    for (const mala of [
      "document.cookie = 'a=1'",
      'document.cookie += x',
      "cookieStore.set('a', '1')",
      "headers: { 'Set-Cookie': 'a=1' }",
      "fetch(x, { credentials: 'include' })",
    ]) {
      expect(
        LO_QUE_PONE_UNA.some((cual) => cual.test(mala)),
        mala,
      ).toBe(true);
    }
    expect(LO_QUE_PONE_UNA.some((cual) => cual.test("if (document.cookie === '') {}"))).toBe(false);
    expect(LIBRERIAS.test('js-cookie')).toBe(true);
  });
});
