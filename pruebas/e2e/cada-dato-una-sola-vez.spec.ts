import { expect, test } from '@playwright/test';
import { vigilarLosErrores } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unDni, unico } from './cuenta-nueva.ts';
import { irA } from './en-la-app.ts';
import { loQueSeSale } from './una-tienda-online.ts';

/**
 * **Cada dato, una sola vez** (M36, 0281): quien paga Pro escribe su NIF y su domicilio, y al hacer la facturación
 * ya están puestos. Y al cambiarlos se dice qué cambia solo, qué hay que pedir y qué no se toca.
 */
test('una cuenta nueva de Pro llega a sus tickets escribiendo el NIF una vez', async ({
  page,
  request,
}, info) => {
  test.setTimeout(120_000);
  const errores = vigilarLosErrores(page);
  const carpeta = process.env['CAPTURAS_DE_LA_FICHA'];
  const foto = async (nombre: string) => {
    if (carpeta === undefined) return;
    await page.screenshot({ path: `${carpeta}/${info.project.name}-${nombre}.png` });
  };
  const nif = unDni();
  await cuentaNueva(page, request, `una-vez-${unico(info)}@correo-de-prueba.com`, 'Bar Una Vez');
  await pagarPro(page, nif);
  await sinElAlta(page);

  await irA(page, 'ajustes/facturacion');
  const empresa = page.getByRole('button', { name: /^Tu empresa/ });
  const hoja = page.getByRole('dialog');
  await empresa.click();
  await expect(hoja.getByLabel('NIF de la empresa')).toHaveValue(nif);
  await expect(hoja.getByText(`✓ En Hacienda: PERSONA DE PRUEBA ${nif}`)).toBeVisible();
  await expect(hoja.getByLabel('Calle')).toHaveValue('Calle Mayor');
  await expect(hoja.getByLabel('Número')).toHaveValue('1');
  await expect(hoja.getByLabel('Código postal')).toHaveValue('28013');
  await expect(hoja.getByLabel('Municipio')).toHaveValue('Madrid');
  // Nada de «qué cambia» la primera vez: no hay nada que cambiar.
  await expect(hoja.getByText('Al guardarlo')).toHaveCount(0);
  await foto('la-empresa-ya-puesta');
  await hoja.getByRole('button', { name: 'Guardar la empresa' }).click();
  await expect(hoja).toHaveCount(0);

  // Ahora se muda: se dice qué pasa antes de guardarlo.
  await empresa.click();
  await expect(hoja.getByText('Al guardarlo')).toHaveCount(0);
  await hoja.getByLabel('Número').fill('40');
  await expect(hoja.getByText('Al guardarlo')).toBeVisible();
  await expect(hoja.getByText('lo que ya has emitido')).toBeVisible();
  await expect(hoja.getByText('el cobro con tarjeta')).toHaveCount(0);
  await hoja.getByLabel('Código postal').fill('48001');
  await expect(hoja.getByText('Ahí Estook todavía no puede hacer tickets')).toBeVisible();
  expect(await loQueSeSale(page)).toEqual([]);
  await hoja.getByText('Al guardarlo', { exact: true }).scrollIntoViewIfNeeded();
  await foto('la-empresa-se-muda');
  await hoja.getByLabel('Código postal').fill('28013');
  await hoja.getByRole('button', { name: 'Guardar la empresa' }).click();
  await expect(hoja).toHaveCount(0);
  expect(errores()).toEqual([]);
});
