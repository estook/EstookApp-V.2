import { expect, test } from '@playwright/test';
import { vigilarLosErrores } from './abrir.ts';
import { cuentaNueva, escribirLaFactura, unico, verElPlan } from './cuenta-nueva.ts';
import { loQueSeSale } from './una-tienda-online.ts';

/**
 * **Antes de pagar Estook TPV, dónde no puede hacer tickets** (0276 y 0281): en el País Vasco y, según el caso, en
 * Navarra, en Ceuta y en Melilla. Se dice al escribir el código postal, y donde es seguro que no va a poder **no se
 * cobra**. En Gestión no hay caja, y no se dice nada. Y en Canarias, sin IVA.
 */
test('con el domicilio fiscal donde no hay tickets, se dice antes de pagar Pro', async ({
  page,
  request,
}, info) => {
  const errores = vigilarLosErrores(page);
  await cuentaNueva(page, request, `norte-${unico(info)}@correo-de-prueba.com`, 'Bar Norte');
  const codigo = page.getByLabel('Código postal');
  const pagar = page.getByRole('button', { name: /^(Pagar \d|Poner la tarjeta)/ });
  const noSeCobra = page.getByText('este plan no te serviría');
  const aviso = page.getByText('hoy no puedes hacer tickets con Estook TPV ni abrir su caja');
  const sinIva = page.getByText('Sin IVA, por dónde está tu empresa');
  const carpeta = process.env['CAPTURAS_DE_LA_FICHA'];
  const foto = async (nombre: string) => {
    if (carpeta === undefined) return;
    await page.screenshot({
      path: `${carpeta}/${info.project.name}-${nombre}.png`,
      fullPage: true,
    });
  };

  await verElPlan(page, 'Pro');
  await page.getByRole('button', { name: /^(Elegir|Probar) Pro/ }).click();
  // Sin escribir nada, cada casilla dice lo que le falta, y nada se sale.
  await pagar.click();
  await expect(page.getByText('Escribe la calle.')).toBeVisible();
  expect(await loQueSeSale(page)).toEqual([]);
  await foto('pagar-lo-que-falta');

  await escribirLaFactura(page);
  await expect(page.getByText('IVA, 21 %')).toBeVisible();
  await expect(aviso).toHaveCount(0);
  await foto('pagar-en-madrid');

  await codigo.fill('48001');
  await expect(page.getByText('Todavía no, en el País Vasco')).toBeVisible();
  await expect(noSeCobra).toBeVisible();
  await expect(pagar).toBeDisabled();
  expect(await loQueSeSale(page)).toEqual([]);
  await foto('pagar-en-bilbao');

  // En Navarra, quien lleva el SII sí puede: se avisa y decide él.
  await codigo.fill('31001');
  await expect(aviso).toBeVisible();
  await expect(pagar).toBeEnabled();

  await codigo.fill('35002');
  await expect(aviso).toHaveCount(0);
  await expect(sinIva).toBeVisible();
  await foto('pagar-en-canarias');

  await page.getByRole('button', { name: 'Volver a los planes' }).click();
  await verElPlan(page, 'Gestión');
  await page.getByRole('button', { name: /^(Elegir|Probar) Gestión/ }).click();
  await page.getByRole('switch', { name: /Necesito factura con NIF/ }).click();
  await codigo.fill('48001');
  await expect(aviso).toHaveCount(0);
  await expect(noSeCobra).toHaveCount(0);
  await expect(pagar).toBeEnabled();
  expect(errores()).toEqual([]);
});
