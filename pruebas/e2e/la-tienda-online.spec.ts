import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';
import { loQueSeSale, unLocalParaVenderOnline } from './una-tienda-online.ts';
import { elCodigoParaSuWeb } from '../../packages/dominio/src/pedir-online.ts';

/**
 * **La tienda online de un local, como la usa un cliente** (0262 y 0265), en un móvil:
 *
 *   · elige, con un plato que lleva opciones, y ve la cuenta entera antes de pedir
 *   · lo que falta se dice donde falta; el pedido entra una vez y se ve cómo va
 *   · aceptado en la caja, sale su número y su hora; con la tienda cerrada no se pide
 *   · dentro de la web del local, con el código que copia de Estook
 *
 * Que las cuentas, los permisos y la caja cuadren lo mira `los-pedidos-online.prueba.ts` contra la base.
 */
const CARTA = 'http://localhost:5175';

test('pedir en la tienda online, y ver cómo va', async ({ page, browser }, info) => {
  test.setTimeout(180_000);
  // La tienda se mira en un móvil propio: basta con hacerlo una vez.
  test.skip(info.project.name !== 'escritorio', 'Ya se mira a lo ancho de un móvil');
  const foto = async (de: Page, paso: string) => {
    if (process.env['CAPTURAS_DE_LA_TIENDA'] === undefined) return;
    await de.screenshot({ path: `${process.env['CAPTURAS_DE_LA_TIENDA']}/${paso}.png` });
  };
  const bar = await unLocalParaVenderOnline(page, info, 'Casa Lola');
  const { request } = page;
  await ejecutarEnLaApi(request, bar.enLaCaja, 'guardar_grupo_de_opciones', {
    nombre: 'Punto de la carne',
    minimo: 1,
    maximo: 1,
    opciones: [{ nombre: 'Poco hecha' }, { nombre: 'Al punto' }],
    plato_id: bar.platos['Hamburguesa'],
  });
  await ejecutarEnLaApi(request, bar.enLaCaja, 'guardar_grupo_de_opciones', {
    nombre: 'Extras',
    minimo: 0,
    maximo: 2,
    opciones: [
      { nombre: 'Queso', precio_centimos: 100 },
      { nombre: 'Huevo', precio_centimos: 120 },
    ],
    plato_id: bar.platos['Hamburguesa'],
  });
  await ejecutarEnLaApi(request, bar.token, 'empezar_la_tienda_online', { con: 'todo' });
  await ejecutarEnLaApi(request, bar.token, 'guardar_la_tienda_online', {
    envase: { como: 'pedido', centimos: 50 },
    color: '#c0271a',
  });

  const otro = await browser.newContext({
    viewport: { width: 375, height: 667 },
    locale: 'es-ES',
    hasTouch: true,
  });
  const movil = await otro.newPage();
  const errores: string[] = [];
  movil.on('pageerror', (e) => errores.push(e.message));

  // ── Elige ──
  await abrirSinQueSeCaiga(movil, `${CARTA}/pedir/${bar.direccion}?por=google`);
  await expect(movil.getByRole('heading', { level: 1, name: 'Casa Lola' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(movil.getByText(/^Abierto · listo en \d+ min$/)).toBeVisible();
  await foto(movil, '01-elige');
  expect(await loQueSeSale(movil)).toEqual([]);
  await movil.getByRole('button', { name: 'Añadir Empanadillas caseras' }).click();
  await movil.getByRole('button', { name: /^Añadir Hamburguesa/ }).click();
  const hoja = movil.getByRole('dialog', { name: 'Hamburguesa' });
  await expect(hoja.getByRole('button', { name: 'Falta: Punto de la carne' })).toBeDisabled();
  await hoja.getByRole('radio', { name: 'Al punto' }).check();
  await hoja.getByRole('checkbox', { name: /^Queso/ }).check();
  await hoja.getByRole('button', { name: 'Añadir Hamburguesa' }).click();
  await foto(movil, '02-el-plato');
  expect(await loQueSeSale(movil)).toEqual([]);
  await hoja.getByRole('button', { name: 'Añadir · 27,00 €' }).click();
  await foto(movil, '03-elegido');

  // Recargar no borra lo elegido.
  await recargarSinQueSeCaiga(movil);
  await movil.getByRole('button', { name: /^Ver pedido · 3/ }).click();

  // ── Tu pedido: 9,50 + 27,00 + 0,50 de envase ──
  const pedir = movil.getByRole('button', { name: 'Pedir y pagar 37,00 € al recogerlo' });
  await expect(pedir).toBeVisible();
  await expect(movil.getByText('Envase', { exact: true })).toBeVisible();
  await foto(movil, '04-tu-pedido');
  expect(await loQueSeSale(movil)).toEqual([]);
  await pedir.click();
  await expect(movil.getByRole('alert')).toHaveText('Falta: Nombre');
  await movil.getByLabel('Nombre').fill('Laura');
  await movil.getByLabel('Teléfono').fill('6001');
  await pedir.click();
  await expect(movil.getByRole('alert')).toHaveText('Revisa este dato: Teléfono');
  await movil.getByLabel('Teléfono').fill('600111222');
  await foto(movil, '05-tus-datos');
  await pedir.click();

  // ── Cómo va ──
  await expect(
    movil.getByRole('heading', { level: 1, name: 'Tu pedido en Casa Lola' }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(movil.getByText('Esperando a que el restaurante lo acepte')).toBeVisible();
  await foto(movil, '06-esperando');
  expect(await loQueSeSale(movil)).toEqual([]);

  // Lo acepta la caja, y al cliente le sale solo su número y su hora.
  const suEnlace = /#\/mi-pedido\?p=([0-9a-f-]+)&/.exec(movil.url());
  await ejecutarEnLaApi(request, bar.enLaCaja, 'aceptar_pedido_online', { id: suEnlace?.[1] });
  await expect(movil.getByRole('heading', { level: 1, name: 'Pedido 1' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(movil.getByText(/^Recógelo a las \d\d:\d\d$/)).toBeVisible();
  await expect(movil.getByRole('button', { name: 'Cancelar el pedido' })).toHaveCount(0);
  await foto(movil, '07-en-la-cocina');

  // ── La caja para la tienda: se lee, y no se pide ──
  await ejecutarEnLaApi(request, bar.enLaCaja, 'pausar_la_tienda_online', { pausa: '30' });
  await abrirSinQueSeCaiga(movil, `${CARTA}/pedir/${bar.direccion}`);
  await expect(movil.getByText('Ahora no podemos recibir pedidos por aquí')).toBeVisible({
    timeout: 15_000,
  });
  await expect(movil.getByRole('button', { name: /^Añadir / })).toHaveCount(0);
  await foto(movil, '08-cerrada');
  expect(errores).toEqual([]);
  await otro.close();
});

test('a domicilio: el código postal, el cambio, el reparto en pausa y cancelar', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(180_000);
  test.skip(info.project.name !== 'escritorio', 'Ya se mira a lo ancho de un móvil');
  const foto = async (de: Page, paso: string) => {
    if (process.env['CAPTURAS_DE_LA_TIENDA'] === undefined) return;
    await de.screenshot({ path: `${process.env['CAPTURAS_DE_LA_TIENDA']}/${paso}.png` });
  };
  const bar = await unLocalParaVenderOnline(page, info, 'Casa Lola');
  const { request } = page;
  await ejecutarEnLaApi(request, bar.token, 'empezar_la_tienda_online', { con: 'todo' });
  await ejecutarEnLaApi(request, bar.token, 'guardar_la_tienda_online', {
    a_domicilio: true,
    codigos_postales: ['48001', '48002'],
  });
  await ejecutarEnLaApi(request, bar.token, 'guardar_la_carta_online', {
    diseno: 'de_noche',
    abre: 'estook',
    ocultas: [],
    menu_del_dia: true,
    alergenos: true,
    agotados: true,
    idiomas: true,
    boton_reservar: false,
    boton_alergenos: true,
    boton_llamar: true,
    boton_web: true,
    para_llevar: true,
    envio_centimos: 250,
    pedido_minimo_centimos: 1500,
  });
  await ejecutarEnLaApi(request, bar.enLaCaja, 'guardar_el_reparto', {
    minutos_de_reparto: 20,
    envio: { envio_centimos: 250, pedido_minimo_centimos: 1500 },
  });

  // Un móvil en inglés, pequeño y de noche.
  const otro = await browser.newContext({
    viewport: { width: 320, height: 640 },
    locale: 'en-GB',
    colorScheme: 'dark',
    hasTouch: true,
  });
  const movil = await otro.newPage();
  const errores: string[] = [];
  movil.on('pageerror', (e) => errores.push(e.message));
  await abrirSinQueSeCaiga(movil, `${CARTA}/pedir/${bar.direccion}`);
  await movil.getByRole('radio', { name: 'Delivery' }).click();
  await movil.getByRole('button', { name: 'Add Empanadillas caseras' }).click();
  await foto(movil, '11-en-ingles');
  expect(await loQueSeSale(movil)).toEqual([]);

  // Por debajo del mínimo se dice cuánto falta y no deja pedir.
  await movil.getByRole('button', { name: /^View order · 1/ }).click();
  await expect(movil.getByRole('button', { name: /^Order and pay/ })).toBeDisabled();
  await movil.getByRole('button', { name: 'Add Empanadillas caseras' }).click();
  // 19,00 + 2,50 de envío.
  const pedir = movil.getByRole('button', { name: /^Order and pay 21,50 €/ });
  await expect(pedir).toBeEnabled();

  // Un código postal al que no se llega lo dice al momento.
  await movil.getByLabel('Postcode').fill('28001');
  await expect(movil.getByText("We don't deliver to 28001.")).toBeVisible();
  await movil.getByLabel('Postcode').fill('48002');
  await movil.getByLabel('Street and number').fill('Calle Mayor, 14');
  await movil.getByLabel('Name', { exact: true }).fill('Mark');
  await movil.getByLabel('Phone').fill('600333444');
  await pedir.click();
  await expect(movil.getByRole('alert')).toHaveText('Missing: How you pay');
  await movil.getByRole('radio', { name: 'Cash, at your door' }).click();
  await movil.getByRole('radio', { name: '50 €' }).click();
  await foto(movil, '12-a-domicilio');
  expect(await loQueSeSale(movil)).toEqual([]);

  // Falla el repartidor justo ahora: se dice, y se puede pasar a recogerlo sin escribirlo otra vez.
  await ejecutarEnLaApi(request, bar.enLaCaja, 'pausar_la_tienda_online', {
    que: 'domicilio',
    pausa: 'a_mano',
  });
  await pedir.click();
  await expect(movil.getByText("We're not delivering right now")).toBeVisible();
  const alRecoger = movil.getByRole('button', { name: 'Order and pay 19,00 € at pickup' });
  await expect(alRecoger).toBeEnabled();
  await expect(movil.getByLabel('Name', { exact: true })).toHaveValue('Mark');
  // Hasta abajo del todo, el fondo es el de la tienda: nada de otro color por debajo.
  await movil.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  const porDebajo = await movil.evaluate(
    () =>
      document.documentElement.scrollHeight -
      Math.round(
        (document.querySelector('main')?.getBoundingClientRect().bottom ?? 0) + window.scrollY,
      ),
  );
  expect(porDebajo).toBeLessThanOrEqual(0);
  await foto(movil, '13-sin-reparto');

  // Vuelve el reparto: al recargar sigue en su pedido, y lo pide a casa.
  await ejecutarEnLaApi(request, bar.enLaCaja, 'abrir_la_tienda_online', { que: 'domicilio' });
  await recargarSinQueSeCaiga(movil);
  await expect(alRecoger).toBeVisible();
  await movil.getByRole('button', { name: 'Keep choosing' }).click();
  await movil.getByRole('radio', { name: 'Delivery' }).click();
  await movil.getByRole('button', { name: /^View order · 2/ }).click();
  await movil.getByLabel('Postcode').fill('48001');
  await movil.getByLabel('Street and number').fill('Calle Mayor, 14');
  await movil.getByLabel('Name', { exact: true }).fill('Mark');
  await movil.getByLabel('Phone').fill('600333444');
  await movil.getByRole('radio', { name: 'Cash, at your door' }).click();
  await pedir.click();
  await expect(movil.getByText('Calle Mayor, 14')).toBeVisible();

  // Hasta que lo aceptan, lo cancela él.
  await movil.getByRole('button', { name: 'Cancel the order' }).click();
  await foto(movil, '14-cancelar');
  expect(await loQueSeSale(movil)).toEqual([]);
  await movil
    .getByRole('alertdialog', { name: 'Cancel the order?' })
    .getByRole('button', { name: 'Cancel the order' })
    .click();
  await expect(movil.getByRole('button', { name: 'Cancel the order' })).toHaveCount(0);
  await foto(movil, '15-cancelado');
  expect(errores).toEqual([]);
  await otro.close();
});

test('en la web del restaurante: el botón y la tienda dentro, con el código que se copia', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(180_000);
  test.skip(info.project.name !== 'escritorio', 'Mira los dos anchos ella misma');
  const foto = async (de: Page, paso: string) => {
    if (process.env['CAPTURAS_DE_LA_TIENDA'] === undefined) return;
    await de.waitForTimeout(300);
    await de.screenshot({ path: `${process.env['CAPTURAS_DE_LA_TIENDA']}/${paso}.png` });
  };
  const bar = await unLocalParaVenderOnline(page, info, 'Casa Lola');
  await ejecutarEnLaApi(page.request, bar.token, 'empezar_la_tienda_online', { con: 'todo' });
  const otro = await browser.newContext({
    viewport: { width: 1200, height: 800 },
    locale: 'es-ES',
  });
  const web = await otro.newPage();
  const errores: string[] = [];
  web.on('pageerror', (e) => errores.push(e.message));
  // La web de un restaurante cualquiera, en otro dominio, con el código tal como lo da Estook.
  const suWeb = (forma: 'boton' | 'dentro') => {
    const codigo = elCodigoParaSuWeb({
      local: bar.direccion,
      forma,
      texto: 'Pide para casa',
      color: '#c0271a',
    }).replace(/https:\/\/[^/"]+\/carta\/pedir\.js/, `${CARTA}/carta/pedir.js`);
    return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Casa Lola</title><style>body{margin:0;font-family:Georgia,serif;background:#fbf7f0;color:#33261d}section{max-width:900px;margin:0 auto;padding:48px 20px}</style><section><h1>Casa Lola</h1><p>Cocina de siempre desde 1978.</p>${codigo}<p>Calle Mayor, 14</p></section></html>`;
  };
  // De verdad en otra dirección (127.0.0.1 no es localhost): el marco es de otro sitio, como en su web.
  const servidor = createServer((pedido, respuesta) => {
    respuesta.setHeader('content-type', 'text/html; charset=utf-8');
    respuesta.end(suWeb(pedido.url === '/dentro' ? 'dentro' : 'boton'));
  });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  const suDireccion = `http://127.0.0.1:${String((servidor.address() as AddressInfo).port)}`;

  // ── Un botón: se abre encima, se pide y se cierra ──
  await web.goto(`${suDireccion}/boton`);
  const boton = web.getByRole('button', { name: 'Pide para casa' });
  await expect(boton).toBeVisible();
  await foto(web, '21-su-web-boton');
  await boton.click();
  const encima = web.getByRole('dialog', { name: 'Pide para casa' });
  const tienda = web.frameLocator('iframe');
  await expect(tienda.getByRole('heading', { level: 1, name: 'Casa Lola' })).toBeVisible({
    timeout: 20_000,
  });
  await foto(web, '22-su-web-abierta');
  await tienda.getByRole('button', { name: 'Añadir Croquetas de jamón' }).click();
  await tienda.getByRole('button', { name: /^Ver pedido · 1/ }).click();
  await tienda.getByLabel('Nombre').fill('Laura');
  await tienda.getByLabel('Teléfono').fill('600555666');
  await tienda.getByRole('button', { name: 'Pedir y pagar 9,00 € al recogerlo' }).click();
  await expect(tienda.getByText('Esperando a que el restaurante lo acepte')).toBeVisible();
  // Desde un marco, la página de cómo va se abre aparte, para poder guardarla.
  await expect(tienda.getByRole('link', { name: 'Ver cómo va' })).toHaveAttribute(
    'href',
    /\/pedir\/[^#]+#\/mi-pedido\?p=/,
  );
  await foto(web, '23-su-web-como-va');
  // La caja sabe que ha venido de la web del local.
  await expect
    .poll(async () =>
      JSON.stringify(await consultarEnLaApi(page.request, bar.enLaCaja, 'lo_de_llevar')),
    )
    .toContain('"puerta":"web"');
  await web.keyboard.press('Shift+Tab');
  await encima.getByRole('button', { name: 'Cerrar' }).click();
  await expect(encima).toHaveCount(0);
  await expect(boton).toBeFocused();

  // ── Dentro de su página, también en un móvil ──
  await web.goto(`${suDireccion}/dentro`);
  await expect(web.locator('iframe')).toBeVisible();
  for (const ancho of [1200, 375]) {
    await web.setViewportSize({ width: ancho, height: 800 });
    // El pedido en marcha se recuerda en esa pestaña: al volver a la web, sigue ahí.
    await expect(tienda.getByText('Esperando a que el restaurante lo acepte')).toBeVisible({
      timeout: 15_000,
    });
    await foto(web, `24-su-web-dentro-${String(ancho)}`);
    const seSale = await web.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(seSale).toBeLessThanOrEqual(0);
  }
  expect(errores).toEqual([]);
  await otro.close();
  servidor.close();
});
