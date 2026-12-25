import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * **Los autores y las licencias de lo que usa Estook** (0220), para la página «Licencias» de la web.
 *
 * Richi, 25-dic: «los autores y las licencias de lo que usamos, sacados del propio código para que no se
 * queden viejos». Por eso **no hay una lista que alguien tenga que mantener**: al construir la web se
 * parte de lo que declara cada app, los paquetes y el servidor, se sigue de librería en librería y se lee
 * la licencia **que trae cada una**. Se añade o se quita una librería y la página cambia sola.
 *
 * Lo que no es una librería (los iconos, la letra, las fotos y los datos) va escrito abajo, en
 * `LO_DEMAS`, y su prueba falla si aparece una letra que no está.
 *
 * Los tipos de Vite van escritos aquí, como en `politica-de-seguridad.ts`.
 */

/** **Sin su versión**: ninguna licencia la pide, y decirla en la web es dar pistas a quien ataque. */
export interface UnaLibreria {
  readonly nombre: string;
  /** La que vale para Estook: de «BSD o GPL», la BSD. */
  readonly licencia: string;
  /** Las líneas de autoría de su licencia: «Copyright (c) Meta Platforms, Inc. and affiliates.» */
  readonly autores: readonly string[];
  readonly web: string | null;
}

export interface UnaLicencia {
  readonly nombre: string;
  /** El texto entero, como lo trae una de las que la usan; nulo si solo está en su web. */
  readonly texto: string | null;
  readonly librerias: readonly UnaLibreria[];
}

export interface OtraCosa {
  readonly que: string;
  readonly nombre: string;
  readonly autores: string;
  readonly licencia: string;
  readonly web: string;
}

export interface LasLicencias {
  readonly licencias: readonly UnaLicencia[];
  readonly loDemas: readonly OtraCosa[];
}

/** Lo que no viene como librería. Leído en su licencia oficial el 25-dic-2026. */
export const LO_DEMAS: readonly (OtraCosa & { readonly ficheros?: readonly string[] })[] = [
  {
    que: 'Los iconos',
    nombre: 'Lucide',
    autores:
      'Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.',
    licencia: 'ISC',
    web: 'https://lucide.dev/license',
  },
  {
    que: 'La letra',
    nombre: 'Montserrat',
    autores:
      'Copyright 2024 The Montserrat.Git Project Authors (https://github.com/JulietaUla/Montserrat.git)',
    licencia: 'SIL Open Font License 1.1',
    web: 'https://openfontlicense.org',
    ficheros: ['montserrat-latin.woff2', 'montserrat-latin-ext.woff2'],
  },
  {
    que: 'La letra de los tickets de la web',
    nombre: 'JetBrains Mono',
    autores:
      'Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono)',
    licencia: 'SIL Open Font License 1.1',
    web: 'https://openfontlicense.org',
    ficheros: ['jetbrains-mono-latin.woff2'],
  },
  {
    que: 'Las fotos de «Nuestras fotos»',
    nombre: 'Foodiesfeed',
    autores: 'Los fotógrafos de Foodiesfeed',
    licencia: 'La suya, equivalente a CC0',
    web: 'https://www.foodiesfeed.com/es/license',
  },
  {
    que: 'El nombre de un producto por su código de barras',
    nombre: 'Open Food Facts',
    autores: 'Quienes colaboran en Open Food Facts',
    licencia: 'Open Database License (ODbL)',
    web: 'https://world.openfoodfacts.org/terms-of-use',
  },
  {
    que: 'El lector de códigos, por dentro',
    nombre: 'ZXing-C++',
    autores: 'Los autores de ZXing y de ZXing-C++',
    licencia: 'Apache-2.0',
    web: 'https://github.com/zxing-cpp/zxing-cpp',
  },
];

/**
 * Las que se declaran como «de construir» y **sí van dentro** de lo que se entrega: la ventana de la caja
 * para Windows, y las reglas de estilo que se escriben en la hoja de cada app.
 */
const VAN_DENTRO: readonly { readonly de: string; readonly nombre: string }[] = [
  { de: 'apps/caja-windows', nombre: 'electron' },
  { de: 'apps/app', nombre: 'tailwindcss' },
];

interface Ficha {
  readonly name?: string;
  readonly version?: string;
  readonly license?: string | { readonly type?: string };
  readonly author?: string | { readonly name?: string };
  readonly homepage?: string;
  readonly repository?: string | { readonly url?: string };
  readonly dependencies?: Readonly<Record<string, string>>;
}

function laFicha(carpeta: string): Ficha {
  return JSON.parse(readFileSync(join(carpeta, 'package.json'), 'utf8')) as Ficha;
}

/** Dónde está una librería, buscándola como la busca Node: aquí, y si no, en las de más arriba. */
function dondeEsta(nombre: string, desde: string): string {
  let carpeta = realpathSync(desde);
  for (;;) {
    const aqui = join(carpeta, 'node_modules', nombre);
    if (existsSync(join(aqui, 'package.json'))) return realpathSync(aqui);
    const arriba = dirname(carpeta);
    if (arriba === carpeta) {
      throw new Error(`No se encuentra «${nombre}», que usa ${desde}. ¿Falta «pnpm install»?`);
    }
    carpeta = arriba;
  }
}

/** Entre dos licencias a elegir, la que no obliga a nada más que a nombrar a su autor. */
const ELEGIDA: Readonly<Record<string, string>> = {
  '(BSD-3-Clause OR GPL-2.0)': 'BSD-3-Clause',
  '(MIT OR CC0-1.0)': 'MIT',
};

/**
 * **Las que dejan vender lo que se hace con ellas** sin enseñar el código. Una de fuera de aquí para la
 * construcción de la web y sus pruebas: hay que leerla antes de usarla.
 */
export const LAS_QUE_VALEN: ReadonlySet<string> = new Set([
  'MIT',
  'ISC',
  '0BSD',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  'BlueOak-1.0.0',
  'Python-2.0',
  'Unlicense',
  'MIT AND ISC',
  // GSAP: gratis también para uso comercial, mientras no se haga con ella un editor de animaciones.
  "Standard 'no charge' license: https://gsap.com/standard-license.",
]);

function suLicencia(ficha: Ficha): string {
  const dicha = typeof ficha.license === 'string' ? ficha.license : (ficha.license?.type ?? '');
  return ELEGIDA[dicha] ?? dicha;
}

function suTexto(carpeta: string): string | null {
  const fichero = readdirSync(carpeta)
    .filter((n) => /^(licen[cs]e|copying)/i.test(n))
    .sort()[0];
  return fichero === undefined ? null : readFileSync(join(carpeta, fichero), 'utf8');
}

const ES_DE_AUTORIA = /^\W*(?:the [^,]{0,40} license[^\n]*)?copyright\s+(?:\(c\)|©|\d{4})/i;

/** Las líneas de autoría de una licencia, sin repetir y sin los adornos de alrededor. */
export function losAutoresDe(texto: string): string[] {
  const lineas = texto
    .split(/\r?\n/)
    .map((l) =>
      l
        .replace(/^[\s*#/>-]+/, '')
        // El nombre basta: el correo de nadie se publica.
        .replace(/\s*<[^<>\s]+@[^<>\s]+>/g, '')
        .replace(/[\s,]+$/, ''),
    )
    .filter(
      (l) =>
        ES_DE_AUTORIA.test(l) &&
        l.length < 300 &&
        !l.includes('[yyyy]') &&
        // Quien escribió la licencia GPL, que «node-forge» trae para elegir: no es su autor.
        !l.includes('Free Software Foundation'),
    );
  return [...new Set(lineas)];
}

/** El texto de la licencia sin quién la firma: eso va con cada librería. */
function sinAutores(texto: string): string {
  return texto
    .split(/\r?\n/)
    .filter((l) => !ES_DE_AUTORIA.test(l.replace(/^[\s*#/>-]+/, '').trim()))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Las que no lo dicen ni en su licencia ni en su ficha, sino en la cabecera de su código. */
const LO_DICEN_EN_SU_CODIGO: Readonly<Record<string, string>> = {
  gsap: 'Copyright 2008-2025, GreenSock',
  'pdfjs-dist': 'Copyright 2024 Mozilla Foundation',
};

function suAutor(ficha: Ficha): string {
  const enSuCodigo = LO_DICEN_EN_SU_CODIGO[ficha.name ?? ''];
  if (enSuCodigo !== undefined) return enSuCodigo;
  const autor = typeof ficha.author === 'string' ? ficha.author : ficha.author?.name;
  // Sin correos: lo que se publica es el nombre.
  const limpio = autor?.replace(/\s*[<(].*$/, '').trim();
  return limpio === undefined || limpio === '' ? `Los autores de ${ficha.name ?? ''}` : limpio;
}

function suWeb(ficha: Ficha): string | null {
  const repositorio =
    typeof ficha.repository === 'string' ? ficha.repository : ficha.repository?.url;
  const limpio = repositorio
    ?.replace(/^git\+/, '')
    .replace(/^git:\/\//, 'https://')
    .replace(/^(?:git\+)?ssh:\/\/git@/, 'https://')
    .replace(/^git@github\.com:/, 'https://github.com/')
    .replace(/\.git$/, '');
  const web = ficha.homepage ?? limpio;
  if (web === undefined) return null;
  if (/^https:\/\//.test(web)) return web;
  if (/^http:\/\//.test(web)) return web.replace(/^http:/, 'https:');
  return /^(?:github:)?[\w.-]+\/[\w.-]+$/.test(web)
    ? `https://github.com/${web.replace(/^github:/, '')}`
    : null;
}

/** Las carpetas de Estook que se entregan: las apps, los paquetes y el servidor. */
function lasDeEstook(raiz: string): string[] {
  const dentro = (carpeta: string) =>
    readdirSync(join(raiz, carpeta))
      .map((n) => join(raiz, carpeta, n))
      .filter((c) => existsSync(join(c, 'package.json')));
  return [...dentro('apps'), ...dentro('packages'), join(raiz, 'servidor')];
}

/** **Todo lo que usa Estook, con su licencia y sus autores**, leído de lo que hay instalado. */
export function lasLicencias(raiz: string): LasLicencias {
  const vistas = new Map<
    string,
    { readonly libreria: UnaLibreria; readonly texto: string | null }
  >();
  const porMirar: string[] = [];

  const apuntarLasDe = (carpeta: string, ficha: Ficha) => {
    for (const nombre of Object.keys(ficha.dependencies ?? {})) {
      // Las de Estook ya se miran aparte, y las de tipos no llegan a lo que se entrega.
      if (nombre.startsWith('@estook/') || nombre.startsWith('@types/')) continue;
      porMirar.push(dondeEsta(nombre, carpeta));
    }
  };

  for (const carpeta of lasDeEstook(raiz)) apuntarLasDe(carpeta, laFicha(carpeta));
  for (const { de, nombre } of VAN_DENTRO) porMirar.push(dondeEsta(nombre, join(raiz, de)));

  for (let carpeta = porMirar.pop(); carpeta !== undefined; carpeta = porMirar.pop()) {
    const ficha = laFicha(carpeta);
    const nombre = ficha.name ?? '';
    const clave = `${nombre}@${ficha.version ?? ''}`;
    if (vistas.has(clave)) continue;
    const texto = suTexto(carpeta);
    const autores = texto === null ? [] : losAutoresDe(texto);
    vistas.set(clave, {
      libreria: {
        nombre,
        licencia: suLicencia(ficha),
        autores: autores.length > 0 ? autores : [suAutor(ficha)],
        web: suWeb(ficha),
      },
      texto,
    });
    // Lo que Electron necesita para instalarse no va dentro de la ventana.
    if (nombre !== 'electron') apuntarLasDe(carpeta, ficha);
  }

  const porLicencia = new Map<string, { textos: string[]; librerias: UnaLibreria[] }>();
  for (const { libreria, texto } of vistas.values()) {
    const grupo = porLicencia.get(libreria.licencia) ?? { textos: [], librerias: [] };
    grupo.librerias.push(libreria);
    if (texto !== null) grupo.textos.push(sinAutores(texto));
    porLicencia.set(libreria.licencia, grupo);
  }

  return {
    licencias: [...porLicencia]
      .map(([nombre, { textos, librerias }]) => ({
        nombre,
        texto: elMasRepetido(textos),
        librerias: sinRepetir(librerias),
      }))
      .sort(
        (a, b) => b.librerias.length - a.librerias.length || a.nombre.localeCompare(b.nombre, 'en'),
      ),
    loDemas: LO_DEMAS.map(({ que, nombre, autores, licencia, web }) => ({
      que,
      nombre,
      autores,
      licencia,
      web,
    })),
  };
}

/** Por orden, y una vez la que está en dos versiones. */
function sinRepetir(librerias: readonly UnaLibreria[]): UnaLibreria[] {
  const una = new Map(librerias.map((l) => [`${l.nombre}|${l.autores.join('|')}`, l]));
  return [...una.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'en'));
}

/** El texto que traen más librerías: el de siempre, no el que alguna haya retocado. */
function elMasRepetido(textos: readonly string[]): string | null {
  const veces = new Map<string, number>();
  for (const t of textos) veces.set(t, (veces.get(t) ?? 0) + 1);
  return (
    [...veces].sort(
      (a, b) => b[1] - a[1] || a[0].length - b[0].length || a[0].localeCompare(b[0]),
    )[0]?.[0] ?? null
  );
}

const EL_MODULO = 'virtual:licencias';

export interface ComplementoDeLasLicencias {
  readonly name: string;
  resolveId(id: string): string | undefined;
  load(id: string): string | undefined;
}

/** Para Vite: `import licencias from 'virtual:licencias'`, calculado al construir. */
export function lasLicenciasDeLoQueUsamos(raiz: string): ComplementoDeLasLicencias {
  return {
    name: 'estook-licencias',
    resolveId: (id) => (id === EL_MODULO ? `\0${EL_MODULO}` : undefined),
    load: (id) =>
      id === `\0${EL_MODULO}` ? `export default ${JSON.stringify(lasLicencias(raiz))}` : undefined,
  };
}
