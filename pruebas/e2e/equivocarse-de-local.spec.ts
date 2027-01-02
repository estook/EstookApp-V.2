import { expect, test, type Page } from '@playwright/test';
import { cuentaNueva, pagarGestion, sinElAlta, unico } from './cuenta-nueva.ts';
import { abrirElAjuste } from './en-la-app.ts';

/**
 * **Quien se equivoca al enlazar su local con Google lo deshace** (0283): en el alta, sin perder lo que había
 * escrito y sin volver a buscar; y después, en Ajustes. El Google de la API de pruebas contesta siempre «Bar
 * Centro», que para esta cuenta es, justo, el local de otro.
 */
const sinDesborde = async (page: Page) => {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);
};

test('«No es este local», en el alta y en Ajustes', async ({ page, request }, info) => {
  test.slow();
  await cuentaNueva(page, request, `otro-${unico(info)}@correo-de-prueba.com`, 'El Quiosco');
  await pagarGestion(page);
  const titulo = page.getByRole('heading', { level: 1 });
  for (let i = 0; i < 3 && (await titulo.innerText()) !== '¿Dónde está tu restaurante?'; i++) {
    const antes = await titulo.innerText();
    await page.getByRole('button', { name: 'Esto lo dejo para luego' }).click();
    await expect(titulo).not.toHaveText(antes);
  }
  await expect(titulo).toHaveText('¿Dónde está tu restaurante?');

  await page.getByLabel('Teléfono').fill('941 00 00 00');
  const lista = page.getByRole('list', { name: 'Lo que ha encontrado Google' });
  await lista.getByRole('button', { name: /Es este/ }).click();
  await expect(page.getByLabel('Cómo se llama')).toHaveValue('Bar Centro');
  await expect(page.getByLabel('Teléfono')).toHaveValue('943 00 00 00');
  await expect(lista).toHaveCount(0);
  await sinDesborde(page);

  // Vuelve lo suyo, y la lista, sin gastar otra búsqueda.
  let busquedas = 0;
  page.on('request', (r) => {
    if (r.url().includes('buscar_mi_local_en_google')) busquedas += 1;
  });
  await page.getByRole('button', { name: 'No es este local' }).click();
  await expect(page.getByLabel('Cómo se llama')).toHaveValue('El Quiosco');
  await expect(page.getByLabel('Teléfono')).toHaveValue('941 00 00 00');
  await expect(page.getByLabel('Dirección')).toHaveValue('');
  await expect(page.getByText('Rellenado desde Google')).toHaveCount(0);
  await expect(lista.getByRole('button', { name: /Es este/ })).toBeVisible();
  expect(busquedas).toBe(0);

  // Lo vuelve a tocar sin querer, sigue, y se da cuenta otro día: en Ajustes.
  await lista.getByRole('button', { name: /Es este/ }).click();
  await expect(page.getByLabel('Cómo se llama')).toHaveValue('Bar Centro');
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(titulo).not.toHaveText('¿Dónde está tu restaurante?');
  await sinElAlta(page);
  const hoja = await abrirElAjuste(page, 'ajustes/local#google', 'Tu ficha de Google');
  await expect(hoja.getByText('4,4 con 212 reseñas')).toBeVisible();
  await sinDesborde(page);
  await hoja.getByRole('button', { name: 'Quitar', exact: true }).click();
  await expect(hoja.getByText(/Ya no está enlazado con Google/)).toBeVisible();
  await expect(hoja.getByRole('button', { name: 'Buscar mi local en Google' })).toBeVisible();
});
