import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { sinCodigoDeVendedor } from './cuenta-nueva.ts';
import { APP } from './en-la-app.ts';

/**
 * **Lo que se le pide a una contraseña nueva** (0227), en la pantalla: antes de escribir, una
 * frase; al empezar, la lista, que se marca al cumplirse. Y nada se mueve de sitio al escribir.
 *
 * La regla entera —las tildes, la ñ, el espacio, las de siempre— está en
 * `packages/dominio/src/acceso.prueba.ts`; que el servidor la aplica, en `crear-cuenta.prueba.ts`.
 *
 * Con `CON_FOTOS_DE_LA_CLAVE=<carpeta>` deja las fotos.
 */
async function foto(page: Page, nombre: string) {
  const carpeta = process.env['CON_FOTOS_DE_LA_CLAVE'];
  if (carpeta !== undefined) await page.screenshot({ path: `${carpeta}/${nombre}.png` });
}

test('la lista se marca al cumplirse, no salta nada y se entiende sin el color', async ({
  page,
}, info) => {
  await abrirSinQueSeCaiga(page, `${APP}#/crear-cuenta`);
  await sinCodigoDeVendedor(page);
  const clave = page.getByLabel('Una contraseña');
  const lista = page.getByRole('list', { name: 'Lo que tiene que llevar' });
  const boton = page.getByRole('button', { name: 'Crear cuenta', exact: true });
  await expect(
    page.getByText('Más de 10 caracteres, con una mayúscula, un número y un símbolo.'),
  ).toBeVisible();
  await expect(lista).toHaveCount(0);
  await expect(page.getByText(/símbolo raro/)).toHaveCount(0);
  // Contra su casilla, no contra la ventana, y las dos a la vez: al escribir en el móvil la página se
  // desplaza sola.
  const donde = async () => {
    const suBoton = await boton.elementHandle();
    return clave.evaluate(
      (casilla, b) => (b as Element).getBoundingClientRect().y - casilla.getBoundingClientRect().y,
      suBoton,
    );
  };
  // Cada campo entra con su animación, uno detrás de otro: se mide con todos en su sitio.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished),
    ),
  );
  const antes = await donde();

  const van = async (escrito: string, cumplidos: readonly string[]) => {
    await clave.fill(escrito);
    await expect(lista.getByRole('listitem')).toHaveCount(4);
    await expect(lista.getByText(': cumplido')).toHaveCount(cumplidos.length);
    for (const cual of cumplidos) {
      await expect(lista.getByRole('listitem').filter({ hasText: cual })).toContainText('cumplido');
    }
  };
  await van('a', []);
  // Se ve entera sin tener que bajar a buscarla.
  await expect(lista).toBeInViewport({ ratio: 1 });
  await foto(page, `${info.project.name}-1-empieza`);
  await van('Ñ', ['Una mayúscula']);
  await van('Ñandú 7', ['Una mayúscula', 'Un número']);
  await foto(page, `${info.project.name}-2-a-medias`);
  // El espacio vale, pero no es un símbolo.
  await van('Ñandú 7 patas', ['Más de 10 caracteres', 'Una mayúscula', 'Un número']);
  await van('Ñandú 7 patas!', ['Más de 10 caracteres', 'Una mayúscula', 'Un número', 'Un símbolo']);
  await foto(page, `${info.project.name}-3-entera`);
  await expect(page.getByText('Cumple 4 de 4 requisitos')).toBeAttached();
  expect(await donde()).toBeCloseTo(antes, 0);

  for (const ancho of [320, 375, 430, 768, 1180]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sobra, `a ${String(ancho)}`).toBeLessThanOrEqual(0);
    const fuera = await lista.evaluate((ul) => {
      const hueco = (ul.parentElement as HTMLElement).getBoundingClientRect();
      return Array.from(ul.querySelectorAll('li')).filter((li) => {
        const suyo = li.getBoundingClientRect();
        return suyo.right > hueco.right + 1 || suyo.bottom > hueco.bottom + 1;
      }).length;
    });
    expect(fuera, `requisitos fuera de su sitio a ${String(ancho)}`).toBe(0);
  }
});

test('una que no vale no se manda, y dice qué le falta', async ({ page }) => {
  await abrirSinQueSeCaiga(page, `${APP}#/crear-cuenta`);
  await sinCodigoDeVendedor(page);
  await page.getByLabel('Tu nombre').fill('Lucía');
  await page.getByLabel('El nombre de tu negocio').fill('Bar Clave');
  await page.getByRole('textbox', { name: /Tu correo/ }).fill('clave@correo-de-prueba.com');
  await page.getByLabel('Una contraseña').fill('una frase que recuerdo');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByText(/le falta una mayúscula, un número y un símbolo/)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Mira tu correo' })).toHaveCount(0);
});

test('la web: «Ver qué lleva cada plan» abre la tabla de Precios, justo en su sitio', async ({
  page,
}, info) => {
  await abrirSinQueSeCaiga(page, 'http://localhost:5173/');
  const enlace = page.getByRole('link', { name: /Ver qué lleva cada plan/ });
  await enlace.scrollIntoViewIfNeeded();
  // Debajo del carrusel, y centrado con él.
  const carrusel = await page.getByRole('region', { name: 'Los planes de Estook' }).boundingBox();
  const suyo = await enlace.boundingBox();
  expect(suyo?.y ?? 0).toBeGreaterThanOrEqual((carrusel?.y ?? 0) + (carrusel?.height ?? 0) - 1);
  await expect(enlace).toHaveCSS('opacity', '1');
  await foto(page, `${info.project.name}-web-enlace`);
  await enlace.click();
  await expect(page).toHaveURL(/\/precios\/#que-lleva-cada-plan$/);
  const tabla = page.locator('#que-lleva-cada-plan');
  await expect(tabla.getByRole('heading', { name: 'Qué lleva cada uno' })).toBeVisible();
  await expect
    .poll(async () => Math.abs((await tabla.boundingBox())?.y ?? 9999), {
      timeout: 15_000,
    })
    .toBeLessThanOrEqual(8);
  await foto(page, `${info.project.name}-web-tabla`);
});
