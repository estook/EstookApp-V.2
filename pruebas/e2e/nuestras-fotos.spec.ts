import { expect, test } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { APP, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';

/**
 * **Nuestras fotos** (0199, puntos 10 y 24; la maqueta «las-bebidas-de-marca»), en Carta:
 *
 *   · una bebida de marca se encuentra por su nombre y dice por qué; se cambia por otra de su familia
 *   · «Fanta» a secas pregunta de cuál es
 *   · todas de una vez: las que se saben, menos la que se quita, y el aviso desaparece
 *   · un plato elige entre la suya y las nuestras, con las que se le parecen a la vista
 *   · **nada se baja hasta abrirlo**: la Carta no pide ni una foto de la galería por tenerla
 */
test('las bebidas de marca y nuestras fotos, en la carta', async ({ page, request }, info) => {
  test.slow();
  await cuentaNueva(page, request, `fotos-${unico(info)}@correo-de-prueba.com`, 'Bar Fotos');
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  await ejecutarEnLaApi(request, token, 'crear_platos', {
    seccion_id: null,
    platos: [
      ['Coca-Cola Zero', 'bebida_refrescante'],
      ['Pepsi', 'bebida_refrescante_azucarada'],
      ['Mahou Cinco Estrellas', 'bebida_alcoholica'],
      ['Fanta', 'bebida_refrescante_azucarada'],
      ['Agua mineral', 'bebida_refrescante'],
      ['Pizza margarita', 'alimento'],
    ].map(([nombre, categoria_fiscal]) => ({ nombre, categoria_fiscal, precio_centimos: 250 })),
  });
  const conFoto = async () => {
    const carta = await consultarEnLaApi<{
      platos: { nombre: string; foto: string | null }[];
    }>(request, token, 'mi_carta');
    return carta.platos
      .filter((p) => p.foto !== null)
      .map((p) => p.nombre)
      .sort();
  };
  const bajadas: string[] = [];
  page.on('request', (p) => {
    if (p.url().includes('/nuestras-fotos/')) bajadas.push(p.url());
  });

  // ── Comida: la suya o las nuestras, y la que se le parece ──
  await abrirSinQueSeCaiga(page, `${APP}#/carta/carta`);
  await page.getByText('Pizza margarita').filter({ visible: true }).first().click();
  const pizza = page.getByRole('dialog', { name: 'Pizza margarita' });
  await expect(pizza.getByRole('button', { name: /^Poner una foto/ })).toBeVisible();
  expect(bajadas).toEqual([]);
  await pizza.getByRole('button', { name: /^Poner una foto/ }).click();
  const elegir = page.getByRole('dialog', { name: 'Foto de Pizza margarita' });
  await expect(elegir.getByRole('button', { name: /^Tu foto/ })).toBeVisible();
  await elegir.getByRole('button', { name: /^Nuestras fotos/ }).click();

  const galeria = page.getByRole('dialog', { name: 'Nuestras fotos' });
  await expect(galeria.getByRole('button', { name: 'Pizzas', pressed: true })).toBeVisible();
  await galeria.getByLabel('Buscar una foto').fill('chuleton');
  await expect(galeria.getByRole('button', { name: 'Chuletón' })).toBeVisible();
  await galeria.getByLabel('Buscar una foto').fill('zzz');
  await expect(galeria.getByText('De eso no tenemos foto.')).toBeVisible();
  await galeria.getByRole('button', { name: 'Volver' }).click();

  const laSuya = elegir.getByRole('button', { name: 'Pizza margarita' });
  await laSuya.click();
  await expect(laSuya).toHaveAttribute('aria-pressed', 'true');
  await elegir.getByRole('button', { name: 'Usar esta foto' }).click();
  await expect(pizza.getByText('Foto puesta')).toBeVisible({ timeout: 15_000 });
  await expect(pizza.getByRole('region', { name: 'Así la ve tu cliente' })).toBeVisible();

  // ── Una bebida de marca: la encuentra y dice por qué; se cambia por otra de las suyas ──
  await abrirSinQueSeCaiga(page, `${APP}#/carta/bebidas`);
  await expect(page.getByText('Tenemos la foto de 3 de tus bebidas')).toBeVisible();
  await page.getByText('Coca-Cola Zero').filter({ visible: true }).first().click();
  const cola = page.getByRole('dialog', { name: 'Coca-Cola Zero' });
  await cola.getByRole('button', { name: /^Poner una foto/ }).click();
  const laCola = page.getByRole('dialog', { name: 'Foto de Coca-Cola Zero' });
  await expect(laCola.getByText('Encontrada por su nombre')).toBeVisible();
  await laCola.getByRole('button', { name: 'Coca-Cola light' }).click();
  await expect(laCola.getByText('La has elegido tú')).toBeVisible();
  await laCola.getByRole('button', { name: 'Coca-Cola Zero' }).click();
  await laCola.getByRole('button', { name: 'Usar esta foto' }).click();
  await expect(cola.getByText('Foto puesta')).toBeVisible({ timeout: 15_000 });

  // ── Todas de una vez: quedan dos, se quita una, y solo se pone la otra ──
  await abrirSinQueSeCaiga(page, `${APP}#/carta/bebidas`);
  await expect(page.getByText('Tenemos la foto de 2 de tus bebidas')).toBeVisible();
  await page.getByRole('button', { name: 'Verlas' }).click();
  const todas = page.getByRole('dialog', { name: 'Fotos para tus bebidas' });
  await expect(todas.getByRole('checkbox')).toHaveCount(2);
  await todas.getByText('Pepsi', { exact: true }).click();
  await todas.getByRole('button', { name: 'Poner 1 foto' }).click();
  await expect(todas.getByText('1 foto puesta.')).toBeVisible({ timeout: 15_000 });
  await todas.getByRole('button', { name: 'Hecho' }).click();
  await expect(page.getByText('Tenemos la foto de una de tus bebidas')).toBeVisible();
  expect(await conFoto()).toEqual(['Coca-Cola Zero', 'Mahou Cinco Estrellas', 'Pizza margarita']);

  // ── «Fanta» a secas: se pregunta, con las dos Fantas delante ──
  await page.getByText('Fanta', { exact: true }).filter({ visible: true }).first().click();
  await page
    .getByRole('dialog', { name: 'Fanta' })
    .getByRole('button', { name: /^Poner una foto/ })
    .click();
  const fanta = page.getByRole('dialog', { name: 'Foto de Fanta' });
  await expect(fanta.getByText('¿De qué marca es?')).toBeVisible();
  await expect(fanta.getByRole('button', { name: 'Usar esta foto' })).toBeDisabled();
  await expect(fanta.locator('button[aria-pressed] img').first()).toHaveAttribute(
    'src',
    /marca-fanta-naranja-mini/,
  );
});
