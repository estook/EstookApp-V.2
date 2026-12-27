import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import {
  ejecutarEnLaApi,
  entrarEnElRestaurante,
  entrarEnLaApp,
  irA,
  tokenDe,
} from './en-la-app.ts';

/**
 * Entrega O · lo que se ordena (decisión 0047), desde la pantalla.
 *
 *   6   el botón «+»: Fogón en su banner, fichar cuando se puede y los atajos del
 *       puesto, que se cambian y valen también en las acciones rápidas
 *   8   lo de hoy, arriba del Panel, con su botón y su «Luego»
 *   9   el Panel de cada puesto
 *   17  los objetivos, en Ajustes y con su semáforo
 *   20  el QR definitivo, y la carta que abre sin sesión
 */
const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro
const LUIS = 'luis@ejemplo.estook.com'; // jefe de cocina de Bar Puerto: su Panel no lo toca nadie
const CARTA = 'http://localhost:5175/carta/';

/**
 * Entrar como Luis, en su local. `acceso.spec.ts` le da acceso de camarero a otro
 * local de la cadena, así que según el orden de las pruebas llega al Centro de
 * control: elige Bar Puerto, donde es jefe de cocina, como haría él.
 */
async function entrarComoLuis(page: Page): Promise<void> {
  await entrarEnLaApp(page, LUIS);
  const titulo = page.getByRole('heading', { level: 1 });
  if (!/Buen(?:os|as) /.test((await titulo.textContent()) ?? '')) {
    await entrarEnElRestaurante(page, 'Bar Puerto');
  }
  await expect(titulo).toContainText(/Buen(?:os|as) (?:días|tardes|noches)/);
}

/** Una tarjeta, por su título. */
function laTarjeta(page: Page, titulo: string) {
  // Desde las bases firmes (0084) cada ajuste se abre en su hoja, que lleva su título:
  // la hoja si la hay, y si no, la tarjeta suelta con ese título.
  const suelta = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: titulo, exact: true }) })
    .last();
  return page.getByRole('dialog', { name: titulo }).or(suelta).first();
}

// ── 9 · El Panel de cada puesto ──────────────────────────────────────────────

test('un jefe de cocina arranca con su Panel: lo de la cocina y sus objetivos, sin lo del gerente', async ({
  page,
}) => {
  await entrarComoLuis(page);
  // El Panel de su puesto (el rediseño, 0148): dice cuál es, y trae lo de la cocina.
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Jefe de cocina');
  await expect(page.getByRole('region', { name: 'La cocina en el servicio' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Objetivos' })).toBeVisible();
  // Lo de quien lleva el local no le sale: las ventas del día son de su gerente.
  await expect(page.getByRole('region', { name: 'Ventas de hoy' })).toHaveCount(0);
});

// ── 6 · El botón «+» ─────────────────────────────────────────────────────────

test('el botón de Fogón abre una ventana pequeña: Fogón y fichar, sin atajos (0143)', async ({
  page,
}) => {
  await entrarComoLuis(page);
  await page.getByRole('button', { name: 'Qué quieres hacer' }).click();

  const ventana = page.getByRole('dialog', { name: 'Qué quieres hacer' });
  await expect(ventana.getByRole('button', { name: /Pregúntale a Fogón/ })).toContainText(
    'el Panel',
  );
  // Los atajos ya no van aquí (Richi, 9-nov: «es demasiado»): siguen en la tarjeta del Panel.
  await expect(ventana.getByRole('region', { name: 'Tus atajos' })).toHaveCount(0);
  // **Pequeña**: no tapa la pantalla, como hacía la hoja.
  const caja = await ventana.boundingBox();
  const pantalla = page.viewportSize();
  expect(caja?.width ?? 0).toBeLessThanOrEqual(22 * 16 + 1);
  expect(caja?.height ?? 0).toBeLessThan((pantalla?.height ?? 0) * 0.75);

  // Escape la cierra; y Fogón, desde su banner.
  await page.keyboard.press('Escape');
  await expect(ventana).toHaveCount(0);
  await page.getByRole('button', { name: 'Qué quieres hacer' }).click();
  await ventana.getByRole('button', { name: /Pregúntale a Fogón/ }).click();
  await expect(page.getByRole('dialog', { name: 'Fogón' })).toBeVisible();
});

test('los atajos se cambian en su tarjeta del Panel', async ({ page }, info) => {
  // **En un solo navegador** (9-dic, la #257). Cambia el Panel y los atajos de Luis, que son de
  // su cuenta: en GitHub los tres navegadores la corrían a la vez contra la misma API, uno
  // pisaba al otro («Lo cambiaste en otro aparato») y el Panel se recargaba a media pulsación.
  test.skip(info.project.name !== 'escritorio', 'Cambia lo de la cuenta de Luis: una vez basta.');
  await entrarComoLuis(page);
  // La tarjeta «Tus atajos», del catálogo del Panel (desde el rediseño, un añadido).
  await page.getByRole('button', { name: 'Añadir un widget' }).first().click();
  const catalogo = page.getByRole('dialog', { name: 'Añadir un widget' });
  await catalogo.getByRole('button', { name: 'Añadir Tus atajos' }).click();
  await page.keyboard.press('Escape');
  // Con el catálogo aún cerrándose, el botón de la tarjeta se mueve y la pulsación no
  // llega (en el móvil de GitHub, 4-dic): se espera a que se haya ido.
  await expect(catalogo).toHaveCount(0);

  await page.getByRole('button', { name: 'Elegir tus atajos' }).click();
  const elegir = page.getByRole('dialog', { name: 'Tus atajos' });
  const elLibro = elegir.getByRole('checkbox', { name: /Ver el libro de movimientos/ });
  await elLibro.check();
  await elegir.getByRole('button', { name: 'Guardar' }).click();
  await expect(elegir).toHaveCount(0);
  // Se ha guardado: al volver a abrirla, sigue marcado. (La tarjeta enseña los primeros que
  // caben, así que se mira en la hoja.)
  await page.getByRole('button', { name: 'Elegir tus atajos' }).click();
  await expect(elLibro).toBeChecked();

  // Y se deja como estaba, para la siguiente vez.
  await elegir.getByRole('button', { name: 'Los de mi puesto' }).click();
  await expect(elegir).toHaveCount(0);
  await page.getByRole('button', { name: 'Elegir tus atajos' }).click();
  await expect(elLibro).not.toBeChecked();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Editar' }).click();
  await page
    .getByRole('button', { name: /^Quitar Tus atajos del panel$/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Listo' }).click();
});

test('«Fichar» desde cualquier sitio abre el «+» con fichar arriba', async ({ page }) => {
  await entrarComoLuis(page);
  await irA(page, '?hacer=fichar');
  const hoja = page.getByRole('dialog', { name: 'Qué quieres hacer' });
  // Fichar sale cuando llega `mi_fichaje`, que desde H2 mira también el horario
  // publicado. Con la batería entera a la vez, en el móvil tardó más de 5 s (1-oct).
  await expect(hoja.getByRole('region', { name: 'Fichar' })).toBeVisible({ timeout: 15_000 });
  await expect(hoja.getByRole('button', { name: /Fichar la (entrada|salida)/ })).toBeVisible();
});

// ── 8 · Lo de hoy ────────────────────────────────────────────────────────────

test('lo de hoy: lo que caduca hoy sale arriba del Panel, y «Luego» lo aparta', async ({
  page,
  request,
}) => {
  const nombre = `Nata de hoy ${String(Date.now()).slice(-5)}`;
  // La caducidad es una fecha del calendario del local.
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(
    new Date(Date.now()),
  );
  const token = await tokenDe(request, ROSA);
  const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
    request,
    token,
    'crear_producto',
    { nombre, unidad_de_uso: 'l', zona: 'cocina' },
  );
  await ejecutarEnLaApi(request, token, 'apuntar_entrada', {
    producto_id: productoId,
    cuanto: 2,
    lote: 'L-O',
    caduca_el: hoy,
  });

  await entrarEnLaApp(page, ROSA);
  // Desde el rediseño (0148) lo de hoy va en el botón «Hoy» de la cabecera, con su número,
  // y se abre en su hoja, entero. Se espera a que llegue lo de hoy: el número sale con ello.
  const abrirHoy = async () => {
    await page.getByRole('button', { name: /^Hoy, \d+ cosas? que atender$/ }).click();
    return page.getByRole('dialog', { name: 'Hoy' });
  };
  await expect(page.getByRole('button', { name: /^Hoy, \d+ cosas? que atender$/ })).toBeVisible({
    timeout: 15_000,
  });
  const zona = await abrirHoy();
  const caduca = zona.getByRole('listitem').filter({ hasText: /caducan? hoy/ });
  await expect(caduca).toBeVisible();

  // Su lote se busca donde lleva «Verlos», que es la lista entera: lo de hoy nombra
  // dos y dice «y N más», y con los tres navegadores a la vez, cada uno con su nata,
  // la de Safari caía en el «y 1 más» (25-sep).
  await caduca.getByRole('button', { name: 'Verlos' }).click();
  await expect(page).toHaveURL(/#\/almacen\/resumen/);
  await expect(page.getByText(nombre).first()).toBeVisible();

  await page.goBack();
  await abrirHoy();
  await expect(caduca).toBeVisible();
  await caduca.getByRole('button', { name: /Recordarme/ }).click();
  await expect(caduca).toHaveCount(0);
});

// ── 17 · Los objetivos ───────────────────────────────────────────────────────

test('los objetivos se cambian en Ajustes, con lo normal del sector al lado', async ({ page }) => {
  await entrarEnLaApp(page, ROSA);
  await irA(page, 'ajustes/local#objetivos');

  const tarjeta = laTarjeta(page, 'Tus objetivos');
  await expect(tarjeta.getByText(/Lo normal va del 4 al 10 %/)).toBeVisible();
  // Aquí ya se ponen: el semáforo no ofrece ir a donde ya se está.
  await expect(tarjeta.getByRole('button', { name: 'Poner tus objetivos' })).toHaveCount(0);

  const merma = tarjeta.getByLabel('Merma');
  await merma.fill('5');
  await tarjeta.getByRole('button', { name: 'Guardar los objetivos' }).click();
  await expect(tarjeta.getByText('Guardados.', { exact: false })).toBeVisible();

  // Está guardado de verdad: al volver a abrir Ajustes, sale el 5.
  await recargarSinQueSeCaiga(page);
  await expect(laTarjeta(page, 'Tus objetivos').getByLabel('Merma')).toHaveValue('5');

  // Y se deja como estaba, para las demás pruebas.
  await laTarjeta(page, 'Tus objetivos').getByLabel('Merma').fill('4');
  await laTarjeta(page, 'Tus objetivos')
    .getByRole('button', { name: 'Guardar los objetivos' })
    .click();
  await expect(
    laTarjeta(page, 'Tus objetivos').getByText('Guardados.', { exact: false }),
  ).toBeVisible();
});

// ── 20 · El QR y la carta ────────────────────────────────────────────────────

test('el QR de la carta se ve en Carta online y se baja en SVG', async ({ page }) => {
  await entrarEnLaApp(page, ROSA);
  // Desde la 0190, en Carta › Carta online (antes, en Ajustes › Tu carta).
  await irA(page, 'carta/carta-online');

  // La tarjeta compacta de la carta online (la 0194): la dirección y el QR pequeño; lo de
  // imprimir y bajar, dentro de «QR».
  const tarjeta = page.getByRole('region', { name: 'Tu enlace y tu QR' });
  await expect(tarjeta.getByText('estook.com/carta/bar-centro')).toBeVisible();
  await expect(
    tarjeta.getByRole('img', { name: 'QR de la carta de Bar Centro' }).first(),
  ).toBeVisible();

  await tarjeta.getByRole('button', { name: 'QR', exact: true }).click();
  const bajada = page.waitForEvent('download');
  await tarjeta.getByRole('button', { name: 'SVG para la imprenta' }).click();
  expect((await bajada).suggestedFilename()).toBe('qr-bar-centro.svg');
});

test('la carta abre sin sesión, y lo que no existe lo dice', async ({ page }) => {
  await abrirSinQueSeCaiga(page, `${CARTA}bar-centro`);
  await expect(page.getByRole('heading', { level: 1, name: 'Bar Centro' })).toBeVisible();
  await expect(page).toHaveTitle(/Bar Centro/);

  await abrirSinQueSeCaiga(page, `${CARTA}no-hay-tal-local`);
  await expect(page.getByText('Esta carta no existe')).toBeVisible();

  await abrirSinQueSeCaiga(page, CARTA);
  await expect(page.getByText('La carta de cada local')).toBeVisible();
});
