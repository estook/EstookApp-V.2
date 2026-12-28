import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/.turbo/**',
      '**/coverage/**',
      '**/playwright-report/**',
      '_publicacion/**',
      // El punto de entrada de la Edge Function corre en **Deno**, no en Node:
      // usa `Deno.serve` y no esta en ningun tsconfig de aqui, asi que este
      // linter no sabe analizarlo. Son cuatro lineas que solo enchufan la API ya
      // probada a su servidor; lo que hay que revisar de ellas se revisa leyendo.
      'supabase/functions/**',
      // Lo que la app sirve tal cual, sin pasar por Vite: hoy, las líneas que ponen el
      // tema antes de pintar (18-oct). Va sin tsconfig ni tipos del navegador; se
      // revisa leyendo, como lo de arriba.
      'apps/*/public/**',
      // Las copias de trabajo que abre Claude Code para una tarea aparte viven en
      // `.claude/worktrees/`: son el repositorio entero otra vez, y el linter las
      // leía como si fueran código de aquí (30-sep, 27.000 «errores» de golpe).
      '.claude/**',
    ],
  },

  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,

  {
    languageOptions: {
      parserOptions: {
        projectService: {
          // Los ficheros sueltos de herramientas no tienen tsconfig propio.
          allowDefaultProject: ['*.js', '*.cjs', '*.mjs'],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Regla 9 · el dinero va en centimos enteros, nunca en coma flotante.
      // Regla 10 · la fecha operativa la decide el servidor, no el navegador.
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.object.name='Math'][callee.property.name='round']",
          message:
            'Regla 9: el dinero va en centimos enteros. Usa los motores de @estook/dominio (dinero, coste) en vez de redondear por tu cuenta.',
        },
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message:
            'Regla 10: la fecha operativa la decide el servidor. Usa jornadaDe() de @estook/dominio, que recibe el instante desde fuera.',
        },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },

  // Los motores de dinero y de coste son los DUENOS del redondeo (regla 6: un
  // calculo, un unico dueno). Son el unico sitio del proyecto donde `Math.round`
  // esta permitido, y por eso la regla 9 apunta a ellos: para que nadie mas
  // redondee dinero por su cuenta. Si esta lista crece, algo se esta haciendo mal.
  //
  // M6½ la hace crecer en tres, **y es lo contrario de hacerlo mal**: son tres
  // motores nuevos del dominio —lo que cuesta una hora, la merma y el cierre de
  // caja—, y cada uno redondea **una sola vez y al final**, que es justo lo que
  // la regla protege. Sin ellos, ese redondeo se habria escrito en cada pantalla
  // que enseña un coste de personal o un food cost, que es el fallo de verdad.
  {
    files: [
      'packages/dominio/src/dinero.ts',
      'packages/dominio/src/coste.ts',
      'packages/dominio/src/equipo.ts',
      'packages/dominio/src/merma.ts',
      'packages/dominio/src/cierre.ts',
      // M9 · 2 (0087): el escandallo suma en milésimas y redondea una vez, al final.
      'packages/dominio/src/escandallo.ts',
      // La pausa del 8-nov (0142): lo que se vende, por plato y por hora, redondea al decirlo.
      'packages/dominio/src/lo-que-se-vende.ts',
    ],
    rules: { 'no-restricted-syntax': 'off' },
  },

  // Las cuatro aplicaciones y el sistema de diseno: React en el navegador.
  {
    files: [
      'apps/**/src/**/*.{ts,tsx}',
      'packages/ui/src/**/*.{ts,tsx}',
      'packages/appcc/src/**/*.{ts,tsx}',
    ],
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    languageOptions: { globals: globals.browser },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },

  // Los ganchos propios se llaman en espanol: `usarDeshacer`, `usarSesion`.
  //
  // `react-hooks/rules-of-hooks` reconoce un gancho por el nombre, y solo entiende
  // el prefijo `use`. Con nombres en espanol cree que se esta llamando a un gancho
  // desde una funcion normal, y protesta por algo que esta bien.
  //
  // De las dos reglas del plugin, la que de verdad caza errores aqui es
  // `exhaustive-deps`, **y esa sigue encendida**: mira las llamadas a `useEffect`,
  // `useMemo` y `useCallback`, que se llaman igual en cualquier idioma. Lo que se
  // apaga, y solo en los ficheros que declaran ganchos, es la comprobacion de
  // «esto se llama desde un sitio valido», que dentro de los componentes (que si
  // van en mayuscula) se sigue haciendo entera.
  //
  // La alternativa era escribir los ganchos en ingles, y no compensa: el proyecto
  // entero esta en espanol a proposito, y esto seria la unica excepcion.
  {
    // Y los caminos de «Añadir bebida» (0190, la parte 3): cada uno es un gancho que devuelve su
    // parte de la hoja, para que la hoja sea una sola mientras se va de un camino a otro.
    files: [
      '**/ganchos/**/*.{ts,tsx}',
      'apps/**/src/sesion/*.tsx',
      'packages/ui/src/componentes/bebidas/{AnadirBebida,Elaborada}.tsx',
      // La puerta del APPCC (0238): lo que cada sitio presta a sus pantallas, y la tablet de cocina.
      'packages/appcc/src/puerta.tsx',
      'packages/appcc/src/tablet/usarLaTablet.ts',
    ],
    rules: { 'react-hooks/rules-of-hooks': 'off' },
  },

  // Servidor y herramientas: Node, y ahi si se puede escribir por consola.
  {
    files: ['servidor/**/*.ts', 'base-de-datos/**/*.mjs', 'herramientas/**/*.mjs'],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' },
  },

  // Los ficheros de configuracion no entran en el proyecto de tipos.
  {
    files: [
      '*.config.{js,ts,mjs,cjs}',
      '.dependency-cruiser.cjs',
      'herramientas/**/*.mjs',
      'base-de-datos/herramientas/**/*.mjs',
      'eslint.config.js',
    ],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' },
  },

  // La web de estook.com (0174): el movimiento de la maqueta aprobada, en JavaScript llano y
  // tal cual (web.js, intro.js y ticket.js), y la maqueta misma (docs/maquetas/la-web). No
  // entra en el proyecto de tipos, así que se revisa con las reglas de JavaScript y sin las
  // de tipos. `Math.round` ahí redondea píxeles y fotogramas, nunca dinero: la regla 9 no va
  // con ellos.
  {
    files: ['apps/web/src/web/**/*.js', 'docs/maquetas/**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.browser, sourceType: 'script' },
    rules: { 'no-restricted-syntax': 'off' },
  },

  // El fichero de reglas de dependencia es CommonJS a proposito.
  {
    files: ['.dependency-cruiser.cjs'],
    languageOptions: { sourceType: 'commonjs' },
  },
);
