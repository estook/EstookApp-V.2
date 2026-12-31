import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, vigilarLosErrores } from './abrir.ts';
import { API, APP, ejecutarEnLaApi } from './en-la-app.ts';
import { loQueSeSale, unLocalParaVenderOnline } from './una-tienda-online.ts';

/**
 * **Pagar un pedido online con tarjeta** (0267), en el móvil del cliente y en la caja:
 *
 *   · sale marcada «Con tarjeta, ahora», y va a la página de pago
 *   · quien vuelve sin pagar encuentra su pedido y sus datos como los dejó
 *   · pagado, la caja lo ve pagado; aceptado, está cobrado
 *   · rechazado, se le dice que no se le ha cobrado
 *   · el local elige cómo se paga, y en el cierre lo de la web va aparte del datáfono
 *
 * La página de pago es de mentira. Que el dinero cuadre lo mira `pagar-online.prueba.ts` contra la base.
 */
const CARTA = 'http://localhost:5175';
const TPV = 'http://localhost:5178/';
const LENGUAS = ['es', 'ca', 'gl', 'eu', 'en'] as const;

test('pagar al pedir: volver sin pagar, pagar, aceptarlo y rechazarlo', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(240_000);
  test.skip(info.project.name !== 'escritorio', 'Mira ella misma el móvil y la caja');
  const foto = async (de: Page, paso: string) => {
    if (process.env['CAPTURAS_DE_LA_TIENDA'] === undefined) return;
    await de.waitForTimeout(300);
    await de.screenshot({ path: `${process.env['CAPTURAS_DE_LA_TIENDA']}/${paso}.png` });
  };
  const bar = await unLocalParaVenderOnline(page, info, 'Casa Lola');
  const { request } = page;
  await ejecutarEnLaApi(request, bar.token, 'empezar_la_tienda_online', { con: 'todo' });
  await ejecutarEnLaApi(request, bar.token, 'guardar_la_tienda_online', {
    envase: { como: 'pedido', centimos: 50 },
    color: '#c0271a',
  });
  const deTapaya = async (que: string, con: Record<string, string>) => {
    const r = await request.get(
      `${API}/pruebas/tapaya/${que}?${new URLSearchParams(con).toString()}`,
    );
    expect(r.ok(), await r.text()).toBe(true);
    return ((await r.json()) as { datos: { estado: string; vuelve: string; noPaga: string } })
      .datos;
  };
  await deTapaya('aprobar', { direccion: bar.direccion });

  /** La página de Tapaya, de mentira: se paga o se vuelve. Y `estook.com`, que aquí es la carta local. */
  let haceElCliente: 'paga' | 'vuelve' = 'vuelve';
  const conSuPagina = async (movil: Page) => {
    await movil.route('https://checkout.tapaya.com/**', async (ruta) => {
      const pedido = new URL(ruta.request().url()).pathname.slice(1);
      const suyo = await deTapaya(haceElCliente === 'paga' ? 'pagar' : 'mirar', { pedido });
      const a = haceElCliente === 'paga' ? suyo.vuelve : suyo.noPaga;
      await ruta.fulfill({
        contentType: 'text/html',
        body: `<script>location.replace(${JSON.stringify(a.replace('https://estook.com', CARTA))})</script>`,
      });
    });
  };
  const unMovil = async (locale: string, width = 375) => {
    const suyo = await browser.newContext({
      viewport: { width, height: 720 },
      locale,
      hasTouch: true,
    });
    const movil = await suyo.newPage();
    await conSuPagina(movil);
    return { suyo, movil, errores: vigilarLosErrores(movil) };
  };

  // ── Elige y va a pagar ──
  const { suyo, movil, errores } = await unMovil('es-ES');
  await abrirSinQueSeCaiga(movil, `${CARTA}/pedir/${bar.direccion}`);
  await movil.getByRole('button', { name: 'Añadir Empanadillas caseras' }).click();
  await movil.getByRole('button', { name: /^Ver pedido · 1/ }).click();
  const ahora = movil.getByRole('radio', { name: /^Con tarjeta, ahora/ });
  await expect(ahora).toBeChecked();
  await expect(movil.getByRole('radio', { name: 'Al recogerlo' })).not.toBeChecked();
  await movil.getByLabel('Nombre').fill('Laura');
  await movil.getByLabel('Teléfono').fill('600111222');
  await ahora.scrollIntoViewIfNeeded();
  await foto(movil, 'pagar-01-como-pagas');
  expect(await loQueSeSale(movil)).toEqual([]);
  const pedir = movil.getByRole('button', { name: 'Pedir y pagar 10,00 €', exact: true });
  await pedir.click();

  // ── Vuelve sin pagar: nada se pierde, y la caja no ha visto nada ──
  await expect(
    movil.getByText('No se ha pagado y no se te ha cobrado. Tu pedido sigue aquí.'),
  ).toBeVisible({
    timeout: 20_000,
  });
  await expect(movil.getByLabel('Nombre')).toHaveValue('Laura');
  await expect(movil.getByLabel('Teléfono')).toHaveValue('600111222');
  // Con su margen: una regla de más peso se lo quitaba a todos los avisos de la tienda (lección 442).
  await expect(movil.locator('.to-aviso')).toHaveCSS('padding-left', '15px');
  await foto(movil, 'pagar-02-vuelve-sin-pagar');
  expect(await loQueSeSale(movil)).toEqual([]);

  // ── Paga ──
  haceElCliente = 'paga';
  await pedir.click();
  await expect(movil.getByText('Esperando a que el restaurante lo acepte')).toBeVisible({
    timeout: 20_000,
  });
  await foto(movil, 'pagar-03-esperando');
  expect(await loQueSeSale(movil)).toEqual([]);
  // La dirección de pago no se queda arriba.
  expect(movil.url()).not.toContain('pago=');

  // ── La caja lo ve pagado, y lo acepta ──
  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((llave) => {
    window.localStorage.setItem('estook.tpv.llave', llave);
  }, bar.llave);
  await abrirSinQueSeCaiga(page, TPV);
  await page.getByRole('button', { name: /^Venta rápida/ }).click();
  await page.keyboard.type(bar.pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click();
  await expect(page).toHaveURL(/#\/rapida$/);
  await abrirSinQueSeCaiga(page, `${TPV}#/llevar`);
  const nuevo = page
    .getByRole('region', { name: 'Nuevos' })
    .getByRole('article', { name: 'Online: Laura', exact: true });
  await expect(nuevo).toBeVisible({ timeout: 20_000 });
  await expect(nuevo).toContainText('Pagado online con tarjeta');
  await foto(page, 'pagar-04-la-caja');
  expect(await loQueSeSale(page)).toEqual([]);
  await nuevo.getByRole('button', { name: /^Aceptar/ }).click();
  await expect(nuevo).toHaveCount(0, { timeout: 20_000 });
  await expect(movil.getByRole('heading', { level: 1, name: 'Pedido 1' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(movil.getByText('Pagado con tarjeta')).toBeVisible();
  await foto(movil, 'pagar-05-aceptado');
  await foto(page, 'pagar-06-en-marcha');
  const suPedido = /#\/mi-pedido\?p=([0-9a-f-]+)&/.exec(movil.url())?.[1] ?? '';
  expect((await deTapaya('mirar', { pedido: suPedido })).estado).toBe('successful');

  // ── Cómo va la caja: lo de la web, aparte ──
  await abrirSinQueSeCaiga(page, `${TPV}#/caja/como-va`);
  await expect(page.getByText('Pagado en la web')).toBeVisible({ timeout: 20_000 });
  await foto(page, 'pagar-07-como-va-la-caja');
  expect(await loQueSeSale(page)).toEqual([]);

  // ── Otro, que la caja rechaza ──
  await bar.laCajaDaSenales();
  await abrirSinQueSeCaiga(movil, `${CARTA}/pedir/${bar.direccion}`);
  await movil.getByRole('button', { name: 'Añadir Empanadillas caseras' }).click();
  await movil.getByRole('button', { name: /^Ver pedido · 1/ }).click();
  await movil.getByLabel('Nombre').fill('Laura');
  await movil.getByLabel('Teléfono').fill('600111222');
  await pedir.click();
  await expect(movil.getByText('Esperando a que el restaurante lo acepte')).toBeVisible({
    timeout: 20_000,
  });
  await abrirSinQueSeCaiga(page, `${TPV}#/llevar`);
  await expect(nuevo).toBeVisible({ timeout: 20_000 });
  await nuevo.getByRole('button', { name: /^Rechazar/ }).click();
  await foto(page, 'pagar-08-rechazar');
  const rechazar = page.getByRole('dialog', { name: 'Rechazar el pedido' });
  await rechazar.getByRole('button', { name: /cocina/i }).click();
  await rechazar.getByRole('button', { name: 'Rechazar el pedido' }).click();
  await expect(movil.getByText(/no se te ha cobrado/i).first()).toBeVisible({ timeout: 20_000 });
  await foto(movil, 'pagar-09-rechazado');
  expect(errores()).toEqual([]);
  await suyo.close();

  // ── En el móvil más estrecho, en las cinco lenguas: cabe todo ──
  await ejecutarEnLaApi(request, bar.token, 'guardar_la_carta_online', {
    diseno: 'clasica',
    abre: 'estook',
    ocultas: [],
    menu_del_dia: true,
    alergenos: true,
    agotados: true,
    idiomas: true,
    idiomas_elegidos: ['ca', 'gl', 'eu', 'en'],
    boton_reservar: false,
    boton_alergenos: true,
    boton_llamar: true,
    boton_web: true,
    para_llevar: true,
    envio_centimos: null,
    pedido_minimo_centimos: null,
  });
  for (const lengua of LENGUAS) {
    const locale = lengua === 'en' ? 'en-GB' : `${lengua}-ES`;
    await bar.laCajaDaSenales();
    const otro = await unMovil(locale, 320);
    await abrirSinQueSeCaiga(otro.movil, `${CARTA}/pedir/${bar.direccion}`);
    await otro.movil.locator('button[aria-label*="Empanadillas"]').click();
    await otro.movil.locator('.to-ver').click();
    await expect(otro.movil.locator('.to-pagos')).toBeVisible();
    await expect(otro.movil.locator('html')).toHaveAttribute('lang', lengua);
    expect(await loQueSeSale(otro.movil)).toEqual([]);
    await foto(otro.movil, `pagar-10-estrecho-${locale}`);
    await otro.movil.locator('.to-pagos').scrollIntoViewIfNeeded();
    await foto(otro.movil, `pagar-11-estrecho-pago-${locale}`);
    await otro.suyo.close();
  }
});

test('el local elige cómo se paga', async ({ page }, info) => {
  test.setTimeout(180_000);
  const bar = await unLocalParaVenderOnline(page, info, 'Casa Lola');
  const { request } = page;
  await ejecutarEnLaApi(request, bar.token, 'empezar_la_tienda_online', { con: 'todo' });
  const r = await request.get(`${API}/pruebas/tapaya/aprobar?direccion=${bar.direccion}`);
  expect(r.ok(), await r.text()).toBe(true);
  await abrirSinQueSeCaiga(page, `${APP}#/carta/carta-online`);
  await page.getByRole('tab', { name: 'Pedidos online' }).click();
  // En el móvil, los ajustes van en su pestaña.
  const ajustes = page.getByRole('radio', { name: 'Entrega, envase y pago' });
  const online = page.getByRole('switch', { name: /^Online, con tarjeta/ });
  await expect(ajustes.or(online).first()).toBeVisible({ timeout: 20_000 });
  if (await ajustes.isVisible()) await ajustes.click();
  await expect(online).toBeChecked({ timeout: 20_000 });
  await online.scrollIntoViewIfNeeded();
  if (process.env['CAPTURAS_DE_LA_TIENDA'] !== undefined) {
    await page.waitForTimeout(400);
    await page.screenshot({
      path: `${process.env['CAPTURAS_DE_LA_TIENDA']}/pagar-12-ajustes-${info.project.name}.png`,
    });
  }
  expect(await loQueSeSale(page)).toEqual([]);
  // Solo online: la otra queda puesta y no se puede quitar, que alguna tiene que haber.
  await page.getByRole('switch', { name: 'Al recogerlo o en la puerta' }).click();
  await expect(online).toBeDisabled();
  await expect(online).toBeChecked();
});
