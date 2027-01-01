import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga, vigilarLosErrores } from './abrir.ts';
import { API, ejecutarEnLaApi } from './en-la-app.ts';
import { loQueSeSale, unLocalParaVenderOnline } from './una-tienda-online.ts';

/**
 * **Volver a su pedido** (0268), pase lo que pase en el móvil del cliente:
 *
 *   · cierra la página: al volver a la tienda, su pedido está arriba
 *   · se queda sin internet mirándolo: se dice, y al volver se pone al día solo
 *   · se pierde la respuesta al pedir y recarga: va a su pedido, y no hay dos
 *   · paga y no vuelve: la tienda lo sabe igual
 *   · vuelve de pagar en otro navegador: se le dice que no lo repita
 */
const CARTA = 'http://localhost:5175';
const LENGUAS = ['es', 'ca', 'gl', 'eu', 'en'] as const;

test('su pedido no se pierde, ni se pide ni se paga dos veces', async ({ page, browser }, info) => {
  test.setTimeout(240_000);
  test.skip(info.project.name !== 'escritorio', 'Mira ella misma el móvil');
  const foto = async (de: Page, paso: string) => {
    if (process.env['CAPTURAS_DE_LA_TIENDA'] === undefined) return;
    await de.screenshot({ path: `${process.env['CAPTURAS_DE_LA_TIENDA']}/${paso}.png` });
  };
  const bar = await unLocalParaVenderOnline(page, info, 'Casa Lola');
  const { request } = page;
  await ejecutarEnLaApi(request, bar.token, 'empezar_la_tienda_online', { con: 'todo' });
  await ejecutarEnLaApi(request, bar.token, 'guardar_la_tienda_online', { color: '#c0271a' });
  const TIENDA = `${CARTA}/pedir/${bar.direccion}`;
  const elId = (de: Page) => /p=([0-9a-f-]{36})/.exec(de.url())?.[1] ?? '';
  const enLaCaja = (orden: string, id: string, mas = {}) =>
    ejecutarEnLaApi(request, bar.enLaCaja, orden, { id, ...mas });

  const unMovil = async (locale = 'es-ES', width = 375) => {
    const suyo = await browser.newContext({
      viewport: { width, height: 720 },
      locale,
      hasTouch: true,
    });
    return { suyo, movil: await suyo.newPage() };
  };
  const pideHasta = async (movil: Page) => {
    await movil.getByRole('button', { name: 'Añadir Empanadillas caseras' }).click();
    await movil.getByRole('button', { name: /^Ver pedido · 1/ }).click();
    await movil.getByLabel('Nombre').fill('Laura');
    await movil.getByLabel('Teléfono').fill('600111222');
  };
  const pedirYa = (movil: Page) => movil.getByRole('button', { name: /^Pedir y pagar/ });
  const esperando = (movil: Page) =>
    movil.locator('.to-que-pasa').getByText('Esperando a que el restaurante lo acepte');

  // ── Cierra la página: la tienda se acuerda ──
  const { suyo, movil } = await unMovil();
  const errores = vigilarLosErrores(movil);
  await abrirSinQueSeCaiga(movil, TIENDA);
  await expect(movil.locator('.to-en-marcha')).toHaveCount(0);
  await pideHasta(movil);
  await pedirYa(movil).click();
  await expect(esperando(movil)).toBeVisible({ timeout: 20_000 });
  const primero = elId(movil);
  expect(errores()).toEqual([]);
  await movil.close();
  const otraVez = await suyo.newPage();
  await abrirSinQueSeCaiga(otraVez, TIENDA);
  const franja = otraVez.locator('.to-en-marcha');
  await expect(franja).toContainText('Tu pedido en Casa Lola', { timeout: 20_000 });
  await foto(otraVez, 'volver-01-la-tienda');
  expect(await loQueSeSale(otraVez)).toEqual([]);

  // ── Sin internet, mirándolo: se dice, y al volver se pone al día ──
  await franja.getByRole('link', { name: 'Ver cómo va' }).click();
  await expect(esperando(otraVez)).toBeVisible();
  await suyo.setOffline(true);
  await expect(otraVez.getByText(/^Sin conexión\. Se pondrá al día/)).toBeVisible({
    timeout: 20_000,
  });
  await foto(otraVez, 'volver-02-sin-internet');
  expect(await loQueSeSale(otraVez)).toEqual([]);
  await enLaCaja('aceptar_pedido_online', primero);
  await suyo.setOffline(false);
  await expect(otraVez.getByRole('heading', { level: 1, name: 'Pedido 1' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(otraVez.getByText(/^Sin conexión/)).toHaveCount(0);
  await suyo.close();

  // ── Se pierde la respuesta al pedir, y recarga ──
  await bar.laCajaDaSenales();
  const segundo = await unMovil();
  await abrirSinQueSeCaiga(segundo.movil, TIENDA);
  await pideHasta(segundo.movil);
  let entro = '';
  await segundo.movil.route('**/pedir_en_la_tienda*', async (ruta) => {
    entro = ((await (await ruta.fetch()).json()) as { datos: { id: string } }).datos.id;
    await ruta.abort();
  });
  await pedirYa(segundo.movil).click();
  await expect(segundo.movil.getByText(/^Sin conexión\. Tu pedido sigue aquí/)).toBeVisible({
    timeout: 20_000,
  });
  await recargarSinQueSeCaiga(segundo.movil);
  await expect(esperando(segundo.movil)).toBeVisible({ timeout: 20_000 });
  expect(elId(segundo.movil)).toBe(entro);
  // Rechazado, ya no hay nada en marcha que enseñar.
  await enLaCaja('rechazar_pedido_online', entro, { motivo: 'otro' });
  await expect(segundo.movil.getByRole('button', { name: 'Pedir otra vez' })).toBeVisible({
    timeout: 20_000,
  });
  await abrirSinQueSeCaiga(segundo.movil, TIENDA);
  await expect(segundo.movil.getByRole('button', { name: /^Añadir Emp/ })).toBeVisible();
  await expect(segundo.movil.locator('.to-en-marcha, .to-ver')).toHaveCount(0);
  await segundo.suyo.close();

  // ── Paga, y no vuelve ──
  const aprobado = await request.get(`${API}/pruebas/tapaya/aprobar?direccion=${bar.direccion}`);
  expect(aprobado.ok(), await aprobado.text()).toBe(true);
  await bar.laCajaDaSenales();
  const tercero = await unMovil();
  let pagado = '';
  await tercero.suyo.route('https://checkout.tapaya.com/**', async (ruta) => {
    pagado = new URL(ruta.request().url()).pathname.slice(1);
    await request.get(`${API}/pruebas/tapaya/pagar?pedido=${pagado}`);
    await ruta.fulfill({ contentType: 'text/html', body: 'Pagado' });
  });
  await abrirSinQueSeCaiga(tercero.movil, TIENDA);
  await pideHasta(tercero.movil);
  await pedirYa(tercero.movil).click();
  await expect(tercero.movil.getByText('Pagado', { exact: true })).toBeVisible({ timeout: 20_000 });
  await tercero.movil.close();
  const vuelve = await tercero.suyo.newPage();
  await abrirSinQueSeCaiga(vuelve, TIENDA);
  await expect(vuelve.locator('.to-en-marcha')).toContainText(
    'Esperando a que el restaurante lo acepte',
    { timeout: 30_000 },
  );
  await vuelve.locator('.to-en-marcha').getByRole('link').click();
  await expect(esperando(vuelve)).toBeVisible({ timeout: 20_000 });
  expect(elId(vuelve)).toBe(pagado);
  await tercero.suyo.close();

  // ── En otro navegador, sin su llave ──
  const cuarto = await unMovil();
  await abrirSinQueSeCaiga(cuarto.movil, `${TIENDA}?pago=hecho&p=${pagado}`);
  await expect(cuarto.movil.getByText(/^Si ya has pagado, tu pedido está hecho/)).toBeVisible({
    timeout: 20_000,
  });
  await foto(cuarto.movil, 'volver-03-otro-navegador');
  expect(cuarto.movil.url()).not.toContain('pago=');
  await cuarto.suyo.close();

  // ── En el móvil más estrecho, en las cinco lenguas ──
  await ejecutarEnLaApi(request, bar.token, 'guardar_la_carta_online', {
    diseno: 'de_noche',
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
    const uno = await unMovil(lengua === 'en' ? 'en-GB' : `${lengua}-ES`, 320);
    // Con la llave de uno que no contesta: basta para ver la franja.
    await uno.movil.route('**/mi_pedido_online*', (ruta) => ruta.abort());
    await uno.movil.addInitScript(
      ([clave]) => {
        window.localStorage.setItem(
          clave ?? '',
          JSON.stringify({
            llave: { id: '11111111-1111-4111-8111-111111111111', clave: 'a'.repeat(32) },
            sinSaber: false,
            desde: Date.now(),
          }),
        );
      },
      [`estook.pedir.${bar.direccion}.en-marcha`],
    );
    await abrirSinQueSeCaiga(uno.movil, TIENDA);
    await expect(uno.movil.locator('.to-en-marcha')).toBeVisible({ timeout: 20_000 });
    await expect(uno.movil.locator('html')).toHaveAttribute('lang', lengua);
    expect(await loQueSeSale(uno.movil)).toEqual([]);
    await foto(uno.movil, `volver-04-estrecho-${lengua}`);
    await uno.suyo.close();
  }
});
