import { expect, test, type Locator, type Page } from '@playwright/test';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { consultarEnLaApi, irA } from './en-la-app.ts';

/**
 * El logo en el ticket (0280; maqueta `docs/maquetas/lo-que-se-informa.html`): sin logo se dice y se lleva a subirlo;
 * con él, el ticket de ejemplo cambia al momento, se guarda y la fila lo dice. Lo que hace la impresora está en
 * `packages/impresion/src/logo.prueba.ts`, y lo de la caja, en `base-de-datos/pruebas/el-logo-del-ticket.prueba.ts`.
 */

/** Un logo de verdad: un aro rojo, pintado en el navegador. */
async function unLogo(page: Page, color = '#c0392b'): Promise<Buffer> {
  const datos = await page.evaluate((c) => {
    const lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = 400;
    const pincel = lienzo.getContext('2d');
    if (pincel === null) return '';
    pincel.strokeStyle = c;
    pincel.lineWidth = 60;
    pincel.arc(200, 200, 150, 0, Math.PI * 2);
    pincel.stroke();
    return lienzo.toDataURL('image/png').split(',')[1] ?? '';
  }, color);
  return Buffer.from(datos, 'base64');
}

const subir = async (page: Page, color?: string) => {
  const elLogo = await unLogo(page, color);
  await page
    .getByRole('dialog', { name: 'Logo y color' })
    .locator('input[type="file"]')
    .setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: elLogo });
};

const elLogo = (hoja: Locator) => hoja.locator('canvas[data-logo]');
const ancho = async (hoja: Locator) => (await elLogo(hoja).boundingBox())?.width ?? 0;
/** Si en el ticket el logo va antes que el total. */
const vaArriba = (hoja: Locator) =>
  hoja.locator('.aj-ticket').evaluate((ticket) => {
    const logo = ticket.querySelector('canvas[data-logo]');
    const total = Array.from(ticket.querySelectorAll('.fila')).find((f) =>
      f.textContent.startsWith('TOTAL'),
    );
    if (logo === null || total === undefined) return null;
    return (logo.compareDocumentPosition(total) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  });

test('el logo del local se pone en el ticket, viéndolo', async ({ page, request }, info) => {
  test.slow();
  await cuentaNueva(page, request, `logo-${unico(info)}@correo-de-prueba.com`, 'La Marina');
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const guardado = () =>
    consultarEnLaApi<{ puesto: boolean; tamano: string; sitio: string; esElDeAntes: boolean }>(
      request,
      token,
      'el_logo_del_ticket',
    );

  // ── Sin logo: se dice, y se lleva a subirlo ──
  await irA(page, 'ajustes/local');
  const fila = page.getByRole('button', { name: /^Logo en el ticket/ });
  await expect(fila).toContainText('Primero sube tu logo');
  await fila.click();
  const hoja = page.getByRole('dialog', { name: 'Logo en el ticket' });
  await expect(hoja).toContainText('Todavía no has subido tu logo');
  await hoja.getByRole('button', { name: 'Subir mi logo' }).click();
  await subir(page);
  await expect(page.getByRole('button', { name: 'Quitarlo' })).toBeVisible({ timeout: 15_000 });
  await page
    .getByRole('dialog', { name: 'Logo y color' })
    .getByRole('button', { name: 'Listo' })
    .click();

  // ── Con él: ya marcado, y el ticket cambia al momento ──
  await expect(fila).toContainText('El ticket sale sin él');
  await fila.click();
  await expect(hoja.getByText('Un ticket de ejemplo, como sale de la impresora')).toBeVisible();
  const casilla = hoja.getByRole('checkbox', { name: /^Poner mi logo en el ticket/ });
  await expect(casilla).toBeChecked();
  await expect(elLogo(hoja)).toBeVisible();
  expect(await vaArriba(hoja)).toBe(true);

  // El papel se ve entero, de lado a lado, también en el móvil más estrecho.
  const corta = await hoja
    .getByRole('img', { name: 'Un ticket de ejemplo' })
    .evaluate((caja) => caja.scrollWidth - caja.clientWidth);
  expect(corta).toBeLessThanOrEqual(0);

  const mediano = await ancho(hoja);
  await hoja.getByRole('radio', { name: 'Grande' }).click();
  await expect.poll(() => ancho(hoja)).toBeGreaterThan(mediano * 1.3);
  await hoja.getByRole('radio', { name: 'Al final' }).click();
  await expect.poll(() => vaArriba(hoja)).toBe(false);
  await expect(elLogo(hoja)).toBeInViewport();
  // Lo que cabe en cada línea, y no los píxeles: en un móvil de 320 px, el de 80 mm encoge para verse entero.
  const papel = () =>
    hoja
      .locator('.aj-ticket')
      .evaluate(
        (t) => t.getBoundingClientRect().width / Number.parseFloat(getComputedStyle(t).fontSize),
      );
  const el80 = await papel();
  await hoja.getByRole('radio', { name: '58 mm' }).click();
  await expect.poll(papel).toBeLessThan(el80 * 0.85);
  await casilla.click();
  await expect(elLogo(hoja)).toHaveCount(0);
  await casilla.click();

  // Nada se sale por los lados, ni de la hoja ni de la página.
  const sobra = await hoja.evaluate((h) => {
    const sale = Array.from(h.querySelectorAll('button, p, small, b')).filter(
      (e) =>
        e.closest('.aj-ticket') === null && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0,
    );
    return sale.map((e) => e.textContent);
  });
  expect(sobra).toEqual([]);

  // ── Sin impresora, «Probarlo» dice dónde se añade ──
  await hoja.getByRole('button', { name: 'Probarlo' }).click();
  await expect(hoja).toContainText('Este local no tiene impresora de tickets');

  await hoja.getByRole('button', { name: 'Guardar' }).click();
  await expect(hoja).toHaveCount(0);
  await expect(fila).toContainText('Grande, al final');
  expect(await guardado()).toMatchObject({ puesto: true, tamano: 'grande', sitio: 'al_final' });

  // ── Cambian el logo: el del ticket cambia con él, sin volver aquí ──
  await page.getByRole('button', { name: /^Logo y color/ }).click();
  const rehecho = page.waitForResponse(
    (r) => r.url().includes('guardar_el_logo_del_ticket') && r.ok(),
  );
  await subir(page, '#1f3a5f');
  await rehecho;
  expect(await guardado()).toMatchObject({
    puesto: true,
    tamano: 'grande',
    sitio: 'al_final',
    esElDeAntes: false,
  });
  await page
    .getByRole('dialog', { name: 'Logo y color' })
    .getByRole('button', { name: 'Listo' })
    .click();

  // ── Y se quita ──
  await fila.click();
  await casilla.click();
  await hoja.getByRole('button', { name: 'Guardar' }).click();
  await expect(fila).toContainText('El ticket sale sin él');
  await fila.click();
  await expect(casilla).not.toBeChecked();
});
