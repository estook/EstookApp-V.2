import { expect, test } from '@playwright/test';
import { recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarEsencial, sinElAlta, unico } from './cuenta-nueva.ts';
import { consultasSueltas } from './en-la-app.ts';

/**
 * **Lo que se añade al Panel antes de que llegue el guardado no se pierde** (25-dic).
 *
 * El Panel se pinta al momento con lo último de este aparato, y el guardado llega después. Añadir
 * algo en ese rato mandaba a guardar un Panel con solo eso: la primera vez se perdían los de su
 * puesto, y las demás salía «Lo cambiaste en otro aparato» y desaparecía lo añadido, cerrando lo
 * que se hubiera abierto en su tarjeta. Lo cazó GitHub, con la primera lectura a 1,7 segundos.
 */
test('añadir al Panel antes de que llegue el guardado: ni se pierde ni se lleva los demás', async ({
  page,
  request,
}, info) => {
  test.slow();
  await cuentaNueva(page, request, `panel-${unico(info)}@correo-de-prueba.com`, 'Bar Panel');
  await pagarEsencial(page);
  await sinElAlta(page);
  const anadidos = page.getByRole('region', { name: 'Añadidos por ti' });
  await expect(anadidos).toBeVisible({ timeout: 15_000 });

  // La lectura de lo guardado no llega hasta que se suelta.
  let soltar = () => {};
  const tarde = async () => {
    const espera = new Promise<void>((seguir) => {
      soltar = seguir;
    });
    await page.unroute('**/consultas/mi_panel**');
    await page.route('**/consultas/mi_panel**', async (ruta) => {
      await espera;
      await ruta.continue();
    });
    await recargarSinQueSeCaiga(page);
    await expect(anadidos).toBeVisible({ timeout: 15_000 });
  };
  const anadir = async (nombre: string) => {
    await page.getByRole('button', { name: 'Añadir un widget' }).first().click();
    const catalogo = page.getByRole('dialog', { name: 'Añadir un widget' });
    await catalogo.getByRole('button', { name: `Añadir ${nombre}`, exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(catalogo).toHaveCount(0);
  };
  await consultasSueltas(page);
  // Lo que se manda a guardar: cuántos widgets lleva cada vez.
  const guardados: number[] = [];
  page.on('request', (peticion) => {
    if (!peticion.url().endsWith('/comandos/guardar_mi_panel')) return;
    guardados.push((peticion.postDataJSON() as { widgets: readonly unknown[] }).widgets.length);
  });

  // ── La primera vez: se guardan el suyo y los de su puesto ──
  await tarde();
  const losDeSuPuesto = await anadidos.locator('[data-widget]').count();
  await anadir('Tus atajos');
  await page.getByRole('button', { name: 'Elegir tus atajos' }).click();
  const elegir = page.getByRole('dialog', { name: 'Tus atajos' });
  await expect(elegir).toBeVisible();
  // Sin saber lo guardado no se manda nada; al llegar, se manda con los demás.
  expect(guardados).toEqual([]);
  let guardado = page.waitForResponse('**/comandos/guardar_mi_panel');
  soltar();
  expect((await guardado).ok()).toBe(true);
  expect(guardados).toEqual([losDeSuPuesto + 1]);
  // Lo abierto sigue abierto al llegar lo guardado.
  await expect(elegir).toBeVisible();
  await page.keyboard.press('Escape');

  // ── Con el Panel ya guardado: se suma, y no dice que lo cambió otro aparato ──
  await tarde();
  await anadir('Agotados');
  guardado = page.waitForResponse('**/comandos/guardar_mi_panel');
  soltar();
  expect((await guardado).ok()).toBe(true);
  await expect(page.getByText('Lo cambiaste en otro aparato')).toHaveCount(0);

  // ── Y saliendo del Panel antes de que llegue: se guarda igual ──
  await tarde();
  await anadir('El tablón');
  // Por la dirección, sin recargar: vale igual en el ordenador y en el móvil.
  await page.evaluate(() => {
    window.location.hash = '#/almacen';
  });
  await expect(anadidos).toHaveCount(0);
  guardado = page.waitForResponse('**/comandos/guardar_mi_panel');
  soltar();
  expect((await guardado).ok()).toBe(true);

  await page.evaluate(() => {
    window.location.hash = '#/';
  });
  await page.unroute('**/consultas/mi_panel**');
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('button', { name: 'Elegir tus atajos' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(anadidos.locator('[data-widget]')).toHaveCount(losDeSuPuesto + 3);
});
