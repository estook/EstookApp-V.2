import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { ejecutarEnLaApi } from './en-la-app.ts';
import { loQueSeSale, unLocalParaVenderOnline } from './una-tienda-online.ts';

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
  await movil.reload();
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
