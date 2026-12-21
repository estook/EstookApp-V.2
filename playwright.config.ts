import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas de extremo a extremo.
 *
 * Levantan las cinco aplicaciones ya construidas **y la API** (M4), y comprueban
 * que arrancan, que no escupen errores en consola y que lo hacen dentro del
 * presupuesto de velocidad de B7.
 *
 * ── Por que ahora hace falta la API ──────────────────────────────────────────
 *
 * Hasta M3 no hacia falta: la aplicacion se pintaba con un perfil de muestra
 * elegido a mano en Ajustes. M4 tira ese andamio, asi que sin API no hay forma de
 * entrar, y sin entrar no se puede comprobar nada.
 *
 * La API que se levanta es **la de verdad**, contra un Postgres efimero: mismos
 * comandos, mismas politicas de seguridad, mismas puertas. Esta razonado en
 * `base-de-datos/herramientas/api-de-pruebas.mjs`.
 *
 * Ojo con una cosa: la aplicacion tiene que estar **construida apuntando a esa
 * API**, porque `VITE_API_URL` se hornea al construir. Se hace con
 * `pnpm prueba:e2e:completa`, que construye y prueba en el orden correcto.
 *
 * Se prueba tambien a lo ancho de un movil pequeno, porque la regla 11 dice que
 * nada se da por terminado sin verlo en movil. Eso no sustituye a mirarlo en un
 * telefono de verdad: lo automatico solo caza los desbordes.
 *
 * Sobre Safari: WebKit en Windows necesita librerias del sistema que no siempre
 * estan (`libsharpyuv.dll`, `libxml2.dll`), asi que su proyecto solo corre en
 * integracion continua, que es Linux y las instala con `--with-deps`. En local se
 * puede forzar con `CON_WEBKIT=1 pnpm prueba:e2e`.
 *
 * Y lo que **no** se prueba tres veces: las pruebas que hablan con la API a pelo,
 * sin abrir pantalla. Al servidor le da igual quien le hable, asi que correrlas en
 * los tres proyectos no comprueba nada nuevo y triplica las escrituras contra la
 * unica base de datos de pruebas — que es de donde salian los rojos intermitentes
 * de `catalogo-vivo`. Se corren una vez, en `escritorio`.
 */
const APLICACIONES = [
  { nombre: 'web', puerto: 5173 },
  { nombre: 'app', puerto: 5174 },
  { nombre: 'carta', puerto: 5175 },
  { nombre: 'admin', puerto: 5176 },
  { nombre: 'tpv', puerto: 5178 },
];

/**
 * Lo que no toca pantalla y por tanto corre en un solo proyecto. Cada fichero que
 * entre aqui tiene que decir en su cabecera por que no necesita navegador.
 */
const SIN_PANTALLA = ['**/catalogo-vivo.spec.ts', '**/abrir.spec.ts'];

const enCI = Boolean(process.env['CI']);
const conWebkit = enCI || Boolean(process.env['CON_WEBKIT']);

/**
 * Las capturas que se comparan (entrega V, punto 5): **solo en Linux**, que es
 * donde se hicieron las de referencia y donde corre la integración continua. En
 * otro sistema la letra se suaviza distinto y no coincidirían nunca; ahí solo se
 * comparan si se pide con `CON_CAPTURAS=1`, contra las suyas (`capturas/win32/`),
 * que no se suben. Está contado en `pruebas/e2e/capturas.spec.ts`.
 */
const conCapturas = process.platform === 'linux' || Boolean(process.env['CON_CAPTURAS']);

export default defineConfig({
  testDir: './pruebas/e2e',
  fullyParallel: true,
  forbidOnly: enCI,
  retries: enCI ? 1 : 0,
  /*
    **Cuatro navegadores a la vez en el ordenador, y no los que quepan** (21-dic, 0011). El
    tope lo pone la API de pruebas, que atiende de una en una: con seis se hacía el mismo
    trabajo en el mismo tiempo y cada petición esperaba más del doble (340 ms de media frente
    a 138), así que caía una prueba distinta en cada pasada. En la integración continua,
    lo de Playwright: la mitad de los núcleos de cada máquina, que ya son menos.
  */
  ...(enCI ? {} : { workers: 4 }),
  // El JSON lo lee «Las fotos nuevas» de `integracion.yml`, para saber si lo único en
  // rojo son fotos (`herramientas/solo-las-fotos.mjs`, 9-nov).
  reporter: enCI
    ? [
        ['github'],
        ['html', { open: 'never' }],
        ['json', { outputFile: 'resultados-e2e/resultados.json' }],
      ]
    : [['list']],
  // **El rastro, del intento que falla** (25-sep). Con `on-first-retry` se grababa la
  // segunda vuelta, la que pasa: de cada prueba repetida de Safari quedaba el rastro
  // de cuando salió bien, y ni uno de cuando falló. Así se graba la primera y solo
  // se guarda si falla; y el informe se sube aunque la vuelta acabe en verde.
  use: {
    trace: enCI ? 'retain-on-first-failure' : 'on-first-retry',
    /*
      **El trabajador de servicio, apagado de fábrica** (I · 0070). Con él encendido,
      lo que pide la app pasa por él, y Playwright no puede cortar ni cambiar esas
      peticiones (`page.route`): la prueba que corta un trozo de la app para ver que
      se dice bien dejaría de cortar nada. Lo enciende solo la prueba que lo prueba
      (`la-app-instalable.spec.ts`).
    */
    serviceWorkers: 'block',
  },

  snapshotPathTemplate: '{testDir}/capturas/{platform}/{arg}-{projectName}{ext}',
  ignoreSnapshots: !conCapturas,
  // La que falte o no coincida **es un rojo, siempre**, también en la integración
  // continua, y la nueva se guarda en `capturas-nuevas/` para mirarla antes de darla
  // por buena. Con `missing`, la que falta se escribe y la prueba falla sin repetirse
  // (Playwright no deja que una segunda vuelta la dé por buena); con `none` no se
  // escribía nada, y la primera vuelta de la entrega V no dejó captura que mirar.
  updateSnapshots: 'missing',
  expect: {
    toHaveScreenshot: {
      // Dos décimas de píxel de cada mil pueden cambiar sin que cambie nada: el
      // suavizado de un borde. Un color, una letra o un hueco son muchos más.
      maxDiffPixelRatio: 0.002,
      animations: 'disabled',
      caret: 'hide',
    },
  },

  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] } },
    {
      // Las medidas de un iPhone SE, que es el movil pequeno que hay que aguantar.
      name: 'movil-pequeno',
      testIgnore: SIN_PANTALLA,
      use: { ...devices['Pixel 5'], viewport: { width: 375, height: 667 } },
    },
    ...(conWebkit
      ? [
          {
            name: 'movil-safari',
            testIgnore: SIN_PANTALLA,
            use: { ...devices['iPhone SE'] },
            /*
              Diez segundos de espera, y **solo aquí** (24-sep-2026). En la integración
              continua es el único navegador que corre sobre el motor de Safari en
              Linux, y va bastante más lento que los otros dos. Lo que se le acababa
              —una vez por pasada, cada vez en una prueba distinta, y siempre pasando
              al repetir— era esperar a que una pantalla cambiara tras contestar la API
              de pruebas, que atiende a los tres navegadores a la vez. No era la app:
              ninguna de esas esperas falló por otra cosa que el reloj.
            */
            expect: { timeout: 10_000 },
          },
        ]
      : []),
  ],

  webServer: [
    // La API primero: tarda en levantar el Postgres efimero y aplicar las
    // dieciocho migraciones, y las aplicaciones no sirven de nada sin ella.
    {
      command: 'pnpm api:pruebas',
      // Con `/api` delante, como en el despliegue: Supabase le pasa a la funcion
      // la ruta con su propio nombre, asi que la API entera cuelga de ahi.
      url: 'http://localhost:5177/api/salud',
      reuseExistingServer: !enCI,
      // Migraciones y semillas contra un Postgres compilado a WebAssembly. En una
      // maquina lenta pasa del minuto.
      timeout: 180_000,
    },
    ...APLICACIONES.map(({ nombre, puerto }) => ({
      command: `pnpm --filter @estook/${nombre} previsualiza`,
      url: `http://localhost:${puerto}`,
      reuseExistingServer: !enCI,
      timeout: 120_000,
    })),
  ],
});
