import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { sinCodigoDeVendedor } from './cuenta-nueva.ts';
import { entrarEnElAdmin, irALaSeccion } from './entrar-en-el-admin.ts';

/**
 * Crear cuenta y entrar con Google (decisión 0042), como lo hace una persona.
 *
 * La API de pruebas lleva **un correo en memoria** —no sale a internet, y el último
 * que se ha mandado a cada dirección se lee en `/api/pruebas/ultimo-correo`— y **un
 * Google de mentira**, que acepta códigos de la forma
 * `prueba|sujeto|correo|nombre`. Con eso se recorre el camino entero sin tocar a
 * nadie de fuera.
 *
 * Google no se visita: se hace lo que haría el navegador **a la vuelta**. Se deja
 * guardado lo que `irAGoogle` guarda antes de irse y se abre la app con el
 * `?code=…&state=…` que pondría Google.
 *
 * ── Lo que no se comprueba aquí, y dónde sí ─────────────────────────────────
 *
 * Desde la 0048 toda cuenta nueva paga antes de entrar: con o sin oferta, a elegir
 * plan. Lo que cambia con la oferta es el título («Empieza tus 12 días gratis»), y
 * como la oferta es una para todo Estook y aquí corren varios navegadores —uno la
 * enciende y la apaga—, se aceptan los dos. El pago de punta a punta, en
 * `el-pago.spec.ts`; la regla exacta, en `base-de-datos/pruebas/el-pago.prueba.ts`.
 */
const WEB = 'http://localhost:5173/';
const APP = 'http://localhost:5174/';
const API_DE_PRUEBAS = 'http://localhost:5177/api/pruebas';
const UNA_VEZ = 'La oferta es una sola para todo Estook: se prueba desde un navegador.';

function unico(info: { project: { name: string } }): string {
  return `${info.project.name}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

async function abrirLimpio(page: Page, direccion: string) {
  // Por `abrir.ts`: el Safari de las pruebas se cae a veces por dentro al navegar.
  await abrirSinQueSeCaiga(page, APP);
  await page.evaluate(() => {
    try {
      window.localStorage.removeItem('estook.sesion');
      window.sessionStorage.clear();
    } catch {
      /* en navegación privada no se puede, y no pasa nada */
    }
  });
  await abrirSinQueSeCaiga(page, direccion);
}

/** Dentro, recién creada: a elegir plan, con o sin oferta (0048). Nunca la puerta. */
async function haEntradoConSuCuentaNueva(page: Page) {
  await expect(page.getByRole('heading', { level: 1, name: 'Crea tu cuenta' })).toHaveCount(0);
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 15_000 });
  const titulo = page.getByRole('heading', { level: 1 });
  await expect(titulo).toHaveText(/Elige tu plan|Empieza tus \d+ días gratis/);
}

/** Lo que `irAGoogle` deja guardado antes de irse, con un `state` conocido. */
async function comoSiVolvieraDeGoogle(
  page: Page,
  guardado: Record<string, unknown>,
  codigo: string,
  estado = 'estado-de-prueba',
) {
  // Lo que `irAGoogle` deja guardado antes de irse. Es de un solo uso: la app lo
  // borra al leer la vuelta, así que si hay que repetir la navegación se guarda otra vez.
  const dejarloGuardado = async () => {
    await page.evaluate(
      ([datos]) => {
        window.sessionStorage.setItem('estook.google', JSON.stringify(datos));
      },
      [
        {
          estado: 'estado-de-prueba',
          // RFC 7636: de 43 a 128 caracteres.
          verificador: 'v'.repeat(43),
          vuelta: APP,
          ...guardado,
        },
      ],
    );
  };
  await abrirLimpio(page, APP);
  await dejarloGuardado();
  const parametros = new URLSearchParams({ code: codigo, state: estado });
  // Por `abrir.ts`: el Safari de las pruebas se cae a veces por dentro al navegar.
  await abrirSinQueSeCaiga(
    page,
    `${APP}?${parametros.toString()}`,
    'domcontentloaded',
    async () => {
      await abrirSinQueSeCaiga(page, APP);
      await dejarloGuardado();
    },
  );
}

// ── La web pública ───────────────────────────────────────────────────────────

test.describe('la portada', () => {
  test('lleva a crear cuenta y a entrar, y enseña lo legal', async ({ page }) => {
    await abrirSinQueSeCaiga(page, WEB);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Todo tu restaurante, en una sola app.',
    );

    // Los accesos (0174): «Crear cuenta» en la portada y al cierre, «Entrar» en la cabecera.
    const principal = page.getByRole('main');
    await expect(
      principal.getByRole('link', { name: /Crear cuenta|Empezar la prueba/ }).first(),
    ).toHaveAttribute('href', '/app/#/crear-cuenta');
    await expect(
      page.getByRole('navigation', { name: 'Menú' }).getByRole('link', { name: 'Entrar' }),
    ).toHaveAttribute('href', '/app/');

    // Lo legal, desde el pie.
    const pie = page.getByRole('contentinfo');
    await pie.getByRole('link', { name: 'Privacidad', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Política de privacidad');
    await page
      .getByRole('contentinfo')
      .getByRole('link', { name: 'Condiciones', exact: true })
      .click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Condiciones de uso');
    // **El contrato de datos** (0274): se acepta al crear la cuenta, así que se puede leer antes.
    await page
      .getByRole('contentinfo')
      .getByRole('link', { name: 'Contrato de datos', exact: true })
      .click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contrato de datos');

    // **Licencias** (0220): los autores de lo que usamos, leídos del código al construir la web.
    await page
      .getByRole('contentinfo')
      .getByRole('link', { name: 'Licencias', exact: true })
      .click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Licencias');
    const lasLicencias = page.getByRole('main');
    for (const nombre of ['Lucide', 'Montserrat', 'Foodiesfeed', 'react', 'electron']) {
      await expect(lasLicencias.getByRole('link', { name: nombre, exact: true })).toBeVisible();
    }
    await lasLicencias.getByText('El texto de la licencia MIT', { exact: true }).click();
    await expect(
      lasLicencias.getByText(/Permission is hereby granted, free of charge/),
    ).toBeVisible();
    const seSale = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(seSale).toBeLessThanOrEqual(0);
  });

  test('las tres paginas dicen quien es el titular, con su NIF y su domicilio', async ({
    page,
  }) => {
    /*
      No es una formalidad: **el artículo 10 de la LSSI-CE lo exige**, y sin esto
      no se le puede cobrar a nadie. Hasta el 21 de septiembre los tres datos
      estaban vacíos a propósito —«un NIF de mentira en una página legal es peor
      que ninguno»— y la página los escondía sin romperse.

      Ahora están puestos, y esta prueba es lo que impide que un día vuelvan a
      desaparecer sin que nadie lo note: se verían las páginas enteras, bien
      maquetadas, y sin lo único que la ley pide.
    */
    for (const pagina of ['privacidad', 'condiciones', 'contrato-de-datos']) {
      // Son carpetas de verdad, no una ruta de JavaScript: `estook.com/privacidad/`
      // existe aunque no arranque el guion (ver `apps/web/vite.config.ts`).
      await abrirSinQueSeCaiga(page, `${WEB}${pagina}/`);
      const principal = page.getByRole('main');
      await expect(principal.getByText(/Titular:/)).toBeVisible();
      await expect(principal.getByText(/NIF:/)).toBeVisible();
      await expect(principal.getByText(/Domicilio:/)).toBeVisible();
      // Textos largos: que nada se salga de su sitio, tampoco en un móvil.
      const seSale = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(seSale, pagina).toBeLessThanOrEqual(0);
    }
  });
});

// ── Entrar: las formas a la vista ────────────────────────────────────────────

test('la puerta enseña Google, el PIN y la contraseña, y lleva a crear cuenta', async ({
  page,
}) => {
  await abrirLimpio(page, APP);
  await expect(page.getByRole('heading', { level: 1, name: 'Entra en Estook' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuar con Google' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'PIN', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Contraseña', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: '¿Tienes un código de vendedor?' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/#\/crear-cuenta$/);

  // Y atrás vuelve a entrar, que es lo que espera quien se ha equivocado de botón.
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Entra en Estook' })).toBeVisible();
});

// ── Crear cuenta con correo ──────────────────────────────────────────────────

test('se crea la cuenta con el código que llega por correo', async ({ page, request }, info) => {
  const correo = `nueva-${unico(info)}@correo-de-prueba.com`;
  await abrirLimpio(page, `${APP}#/crear-cuenta`);
  await sinCodigoDeVendedor(page);

  // Sin negocio ni condiciones no se pide nada: se dice qué falta.
  await page.getByLabel('Tu nombre').fill('Marta');
  await page.getByRole('textbox', { name: /Tu correo/ }).fill(correo);
  await page.getByLabel('Una contraseña').fill('Una frase que recuerdo, 1');
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByText('Escribe el nombre de tu negocio.')).toBeVisible();

  await page.getByLabel('El nombre de tu negocio').fill('La Taberna de Marta');
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByText(/tienes que aceptar las condiciones/)).toBeVisible();
  // Lo que se acepta se puede abrir antes de aceptarlo (Ley 7/1998, art. 5.1): los tres textos.
  for (const [texto, direccion] of [
    ['condiciones de uso', '../condiciones/'],
    ['contrato de datos', '../contrato-de-datos/'],
    ['política de privacidad', '../privacidad/'],
  ] as const) {
    await expect(page.getByRole('link', { name: texto, exact: true })).toHaveAttribute(
      'href',
      direccion,
    );
  }

  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mira tu correo' })).toBeVisible();

  const mandado = await request.get(
    `${API_DE_PRUEBAS}/ultimo-correo?para=${encodeURIComponent(correo)}`,
  );
  expect(mandado.ok()).toBe(true);
  const { asunto } = (await mandado.json()) as { asunto: string };
  const codigo = /\b(\d{6})\b/.exec(asunto)?.[1];
  expect(codigo, 'el asunto lleva el código').toBeDefined();

  // Uno mal primero: se dice sin enseñar nada más, y se puede volver a escribir.
  const malo = codigo === '000000' ? '111111' : '000000';
  await page.getByLabel('El código').fill(malo);
  await page.getByRole('button', { name: 'Crear mi cuenta' }).click();
  await expect(page.getByText('Ese código no es correcto.')).toBeVisible();

  await page.getByLabel('El código').fill(codigo ?? '');
  await page.getByRole('button', { name: 'Crear mi cuenta' }).click();
  await haEntradoConSuCuentaNueva(page);
});

// ── Google ───────────────────────────────────────────────────────────────────

test('con Google se crea la cuenta a la vuelta, y el código no se queda en la dirección', async ({
  page,
}, info) => {
  const id = unico(info);
  await comoSiVolvieraDeGoogle(
    page,
    { intencion: 'crear', negocio: 'Casa Google', aceptaCondiciones: true },
    `prueba|sujeto-${id}|google-${id}@correo-de-prueba.com|Lucía`,
  );
  await haEntradoConSuCuentaNueva(page);
  expect(page.url()).not.toContain('code=');
});

test('entrar con Google sin cuenta lleva a crearla', async ({ page }, info) => {
  const id = unico(info);
  await comoSiVolvieraDeGoogle(
    page,
    { intencion: 'entrar' },
    `prueba|sujeto-${id}|sin-cuenta-${id}@correo-de-prueba.com|Pedro`,
  );
  // Lo primero, el código de su vendedor (0247), con el aviso de que no hay cuenta.
  await expect(
    page.getByRole('heading', { level: 1, name: '¿Tienes un código de vendedor?' }),
  ).toBeVisible();
  await expect(page.getByRole('alert').first()).toBeVisible();
});

test('una vuelta de Google que no empezó aquí no entra', async ({ page }, info) => {
  const id = unico(info);
  await comoSiVolvieraDeGoogle(
    page,
    { intencion: 'entrar' },
    `prueba|sujeto-${id}|${id}@correo-de-prueba.com|Nadie`,
    'otro-estado',
  );
  await expect(page.getByText(/no coincide con la que empezaste aquí/)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Entra en Estook' })).toBeVisible();
});

// ── La oferta, desde el admin ────────────────────────────────────────────────

test('la oferta se enciende desde el admin y la puerta la anuncia', async ({ page }, info) => {
  test.skip(info.project.name !== 'escritorio', UNA_VEZ);

  await entrarEnElAdmin(page);
  await irALaSeccion(page, 'Oferta general');

  const interruptor = page.getByRole('switch', { name: 'Días gratis para todos' });
  const guardar = page.getByRole('button', { name: 'Guardar', exact: true });

  try {
    if (!(await interruptor.isChecked())) await interruptor.click();
    await expect(interruptor).toBeChecked();
    await page.getByRole('textbox', { name: 'Cuántos días gratis' }).fill('12');
    await guardar.click();
    await expect(
      page.getByText('Encendido: las cuentas nuevas prueban sin pagar', { exact: true }),
    ).toBeVisible();

    const app = await page.context().newPage();
    await abrirSinQueSeCaiga(app, `${APP}#/crear-cuenta`);
    await sinCodigoDeVendedor(app);
    await expect(app.getByText('12 días de prueba gratis')).toBeVisible();
    await app.close();
  } finally {
    // Se deja apagada, que es como está Estook salvo campaña.
    await page.bringToFront();
    if (await interruptor.isChecked()) {
      await interruptor.click();
      await guardar.click();
      await expect(
        page.getByText('Apagado: las cuentas nuevas pagan al empezar', { exact: true }),
      ).toBeVisible();
    }
  }
});
