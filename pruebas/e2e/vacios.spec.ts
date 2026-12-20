import { expect, test } from '@playwright/test';
import { entrarEnLaApp, irA } from './en-la-app.ts';

/**
 * V · punto 4 · los vacíos invitan a empezar.
 *
 * «Terminado cuando: … los vacíos invitan a empezar» (mejoras antes de M8). Lo que
 * se comprueba es lo que prometía el plan, en pantalla:
 *
 *   · **un dibujo y una sola acción**, que hace lo que dice;
 *   · **Almacén · Resumen, con la cámara vacía, enseña cómo empezar** y no
 *     «Cómo va»: cuatro cifras sin datos encima de lo único que sirve sobraban;
 *   · el vacío **de un filtro** no es el vacío de verdad: ofrece quitar el filtro;
 *   · y **los dibujos se cargan aparte**: llegan en su propio trozo, no en el
 *     paquete con el que arranca la aplicación.
 *
 * Entra Vera, que lleva el Bar Ribera: no tiene género y **ninguna otra prueba
 * entra con ella**, así que nadie le llena la cámara mientras tanto. Ninguna de
 * estas pruebas guarda nada: abren, miran y cierran.
 */
const VERA = 'vera@ejemplo.estook.com';

test('con la cámara vacía, el Resumen enseña cómo empezar, y el botón abre el alta', async ({
  page,
}) => {
  // El dibujo llega en su trozo propio: se oye pedirlo.
  const elTrozoDelDibujo = page.waitForResponse((r) => /\/Camara-[\w-]+\.js$/.test(r.url()));

  await entrarEnLaApp(page, VERA);
  await irA(page, 'almacen/resumen');

  await expect(page.getByText('Tu cámara está vacía')).toBeVisible();
  expect((await elTrozoDelDibujo).ok()).toBe(true);
  await expect(page.locator('[data-dibujo="camara"] svg')).toBeVisible();

  // Los tres pasos, y «Cómo va» no: sin datos serían cuatro cuadros vacíos.
  await expect(page.getByText('Pon a tus proveedores')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Cómo va' })).toHaveCount(0);

  // **Un** botón, y hace lo que dice: abre el alta, en Productos.
  const empezar = page.getByRole('button', { name: 'Añade tu primer producto' });
  await expect(empezar).toHaveCount(1);
  await empezar.click();
  await expect(page.getByRole('dialog', { name: 'Un producto nuevo' })).toBeVisible();
  await expect(page).toHaveURL(/#\/almacen\/productos/);
});

test('Productos vacío enseña solo el vacío: un botón, y los ejemplos en texto', async ({
  page,
}) => {
  await entrarEnLaApp(page, VERA);
  await irA(page, 'almacen/productos/todo');

  // Con la cámara vacía, solo el vacío: ni buscador, ni «0 productos», ni un
  // segundo botón naranja.
  await expect(page.getByText('Todavía no tienes género')).toBeVisible();
  await expect(page.getByLabel('Buscar en tu género')).toHaveCount(0);
  await expect(page.getByText('0 productos')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Añade tu primer producto' })).toBeVisible();
  // La otra salida va en texto y debajo, no como un segundo botón del mismo peso.
  await expect(
    page.getByRole('button', { name: 'O ponme unos ejemplos para verlo' }),
  ).toBeVisible();
});

test('en Pedidos, sin nada todavía, se dice en una línea y los dos botones están arriba', async ({
  page,
}) => {
  await entrarEnLaApp(page, VERA);
  await irA(page, 'almacen/compras/pedidos');

  await expect(page.getByText('Hoy no toca pedir a nadie.')).toBeVisible();
  await expect(page.getByText('Hoy no esperas nada.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hacer un pedido' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Registrar compra' })).toBeVisible();

  await page.getByRole('button', { name: 'Ver todo' }).click();
  await page.getByRole('radio', { name: /^Pedidos abiertos/ }).click();
  await expect(page.getByText('No hay pedidos abiertos')).toBeVisible();
  await expect(page.locator('[data-dibujo="pedidos"] svg')).toBeVisible();
  await page.getByRole('radio', { name: /^Cancelados/ }).click();
  await expect(page.getByText('Ningún pedido cancelado')).toBeVisible();
});

test('el buscador, sin nada parecido, ofrece borrar lo escrito', async ({ page }) => {
  await entrarEnLaApp(page, VERA);
  await irA(page, 'almacen/resumen');

  // «Nada con» solo cuando el servidor ha contestado (19-oct). Antes salía durante la
  // espera de antes de preguntar, y al salir la pregunta el botón se cambiaba por el
  // «Cargando»: en Safari, el clic caía en el cargando y lo escrito se quedaba.
  let contestado = false;
  page.on('response', (r) => {
    if (r.url().includes('/consultas/buscar?texto=zzqqxx')) contestado = true;
  });

  await page.keyboard.press('Control+k');
  const campo = page.getByLabel('Que quieres buscar');
  await expect(campo).toBeVisible();
  await campo.fill('zzqqxx');
  await expect(page.getByText('Nada con «zzqqxx»')).toBeVisible({ timeout: 15_000 });
  expect(contestado).toBe(true);
  await page.getByRole('button', { name: 'Borrar lo escrito' }).click();
  await expect(campo).toHaveValue('');
  await expect(campo).toBeFocused();
});
