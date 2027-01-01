import { expect, test } from '@playwright/test';
import { consultasSueltas, entrarEnLaApp, irA } from './en-la-app.ts';
import { cuentaNueva, pagarEsencial, sinElAlta, unico } from './cuenta-nueva.ts';

/**
 * **Estook TPV en Ajustes › Ventas y canales** (0120 y 0272), desde la pantalla:
 *
 *   · con Pro (aquí, la cuenta de ejemplo, que lo tiene todo): una sola vez, con «Abrir», «Vincular un
 *     aparato» y las dos descargas, Windows y Android
 *   · con Esencial: «Ver Pro», que vende Estook TPV, dice el precio y lleva a cambiar de plan
 */
const ROSA = 'rosa@ejemplo.estook.com';

test('con Pro: se abre, se vincula y se descarga para Windows y para Android', async ({ page }) => {
  await entrarEnLaApp(page, ROSA);
  await irA(page, 'ajustes/canales');

  const bloque = page.getByRole('region', { name: 'Estook TPV' });
  await expect(bloque.getByRole('link', { name: 'Abrir', exact: true })).toHaveAttribute(
    'href',
    /\/tpv\/$/,
  );
  await expect(bloque.getByRole('link', { name: /Descargar/ })).toHaveAttribute(
    'href',
    /Estook-TPV-caja-para-Windows\.exe$/,
  );
  // La de Android, al lado: se enciende cuando exista su app.
  await expect(bloque.getByText('Para Android')).toBeVisible();
  await expect(bloque.getByText('Próximamente')).toBeVisible();

  await bloque.getByRole('button', { name: 'Vincular un aparato' }).click();
  await expect(page.getByRole('dialog', { name: 'Vincular un aparato' })).toBeVisible();
});

test('en el móvil se entra en la Puesta en marcha la primera vez, y en la lista después', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await entrarEnLaApp(page, ROSA);
  await irA(page, 'ajustes');
  await expect(page).toHaveURL(/#\/ajustes\/puesta-en-marcha$/);
  await expect(page.getByRole('region', { name: 'Cómo va' })).toBeVisible();

  // Un paso se abre, y al cerrarlo se vuelve aquí.
  await page.getByRole('button', { name: 'Subirlo: Sube tu logo' }).click();
  const hoja = page.getByRole('dialog', { name: 'Logo y color' });
  await expect(hoja).toBeVisible();
  // La letra de la hoja, la del teléfono: otra regla la dejaba un 18 % más pequeña (0272).
  const letra = await hoja
    .getByRole('heading', { name: 'Logo y color' })
    .evaluate((h) => Number.parseFloat(getComputedStyle(h).fontSize));
  expect(letra).toBeGreaterThanOrEqual(16);
  await hoja.getByRole('button', { name: 'Listo' }).click();
  await expect(page).toHaveURL(/#\/ajustes\/puesta-en-marcha$/);

  await page.getByRole('button', { name: 'Ajustes', exact: true }).first().click();
  await expect(page.getByRole('navigation', { name: 'Secciones de Ajustes' })).toBeVisible();
  await irA(page, '');
  await irA(page, 'ajustes');
  await expect(page).toHaveURL(/#\/ajustes$/);
  await expect(page.getByRole('button', { name: /^Ventas y canales/ })).toBeVisible();
});

test('el buscador de Ajustes encuentra lo que está en la caja, y dice si no hay nada', async ({
  page,
}) => {
  await entrarEnLaApp(page, ROSA);
  await irA(page, 'ajustes');
  const buscar = page.getByRole('searchbox', { name: 'Buscar en Ajustes' });
  // En el móvil se busca en la lista, y la primera vez se entra en la Puesta en marcha.
  const volverALaLista = async () => {
    const volver = page.getByRole('button', { name: 'Ajustes', exact: true }).first();
    if (!(await buscar.isVisible())) await volver.click();
    await expect(buscar).toBeVisible();
  };
  await volverALaLista();
  await buscar.fill('impresora');
  await expect(page.getByRole('button', { name: /^Impresoras y cajón/ })).toBeVisible();
  await buscar.fill('logo');
  await page.getByRole('button', { name: /^Logo y color/ }).click();
  await expect(page).toHaveURL(/#\/ajustes\/local#tu-marca$/);
  await page.keyboard.press('Escape');
  await volverALaLista();
  await buscar.fill('zxcv');
  await expect(page.getByText('Nada con «zxcv»')).toBeVisible();
  await page.getByRole('button', { name: 'Escríbenos' }).click();
  await expect(page.getByRole('dialog', { name: 'Escríbenos o llámanos' })).toBeVisible();
});

test('con Esencial, «Ver Pro» vende Estook TPV', async ({ page, request }, info) => {
  await cuentaNueva(page, request, `tpv-${unico(info)}@correo-de-prueba.com`, 'Bar Sin TPV');
  await pagarEsencial(page);
  await sinElAlta(page);
  await irA(page, 'ajustes/canales');

  await page
    .getByRole('region', { name: 'Estook TPV' })
    .getByRole('button', { name: 'Ver Pro' })
    .click();

  const hoja = page.getByRole('dialog', { name: 'Actualiza a Pro para cobrar con nuestro TPV' });
  await expect(hoja).toContainText('Lo vendido baja solo del almacén');
  await expect(hoja).toContainText('69,00 €');
  // Hasta que exista la web de Estook TPV, a estook.com (0120).
  await expect(hoja.getByRole('link', { name: /Aprende más sobre Estook TPV/ })).toHaveAttribute(
    'href',
    'https://estook.com/',
  );
  await hoja.getByRole('button', { name: 'Pasar a Pro' }).click();
  await expect(page).toHaveURL(/ajustes\/suscripcion/);
});

/**
 * La app se publica al fusionar y la API se despliega después (lección 225): en ese rato los Ajustes se abren y
 * se guardan. Solo no dicen qué falta.
 */
test('con la API sin desplegar, los Ajustes se abren igual y no inventan qué falta', async ({
  page,
}) => {
  await consultasSueltas(page);
  await page.route('**/consultas/como_van_los_ajustes*', (ruta) =>
    ruta.fulfill({
      status: 404,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      // Lo que contesta la API cuando le piden algo que todavía no conoce.
      body: JSON.stringify({
        error: {
          codigo: 'no_existe',
          quePasa: 'Eso ya no está.',
          queSePuedeHacer: 'Puede que se archivara. Búscalo en el histórico.',
          boton: null,
        },
      }),
    }),
  );
  await entrarEnLaApp(page, ROSA);
  await irA(page, 'ajustes');
  await expect(page.getByRole('button', { name: /^Puesta en marcha/ })).toHaveCount(0);

  await irA(page, 'ajustes/local');
  await page.getByRole('button', { name: /^Nombre, dirección y teléfono/ }).click();
  await expect(page.getByRole('dialog').getByLabel('Teléfono')).toBeVisible();
  await irA(page, 'ajustes/canales');
  await expect(page.getByRole('region', { name: 'Estook TPV' })).toBeVisible();
});
