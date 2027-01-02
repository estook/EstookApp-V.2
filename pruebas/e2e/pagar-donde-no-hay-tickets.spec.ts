import { expect, test } from '@playwright/test';
import { vigilarLosErrores } from './abrir.ts';
import { cuentaNueva, unico, verElPlan } from './cuenta-nueva.ts';
import { loQueSeSale } from './una-tienda-online.ts';

/**
 * **Antes de pagar Estook TPV, dónde no puede hacer tickets** (0276): en el País Vasco, en Navarra, en Ceuta y
 * en Melilla las normas son otras, y sin tickets la caja no se abre (0275). Se dice al escribir la dirección
 * fiscal, y no cuando ya se ha pagado. En Gestión no hay caja, y no se dice nada.
 */
test('con el domicilio fiscal donde no hay tickets, se dice antes de pagar Pro', async ({
  page,
  request,
}, info) => {
  const errores = vigilarLosErrores(page);
  await cuentaNueva(page, request, `norte-${unico(info)}@correo-de-prueba.com`, 'Bar Norte');
  const direccion = page.getByLabel('Dirección fiscal');
  const aviso = page.getByText('hoy no puedes hacer tickets con Estook TPV ni abrir su caja');

  await verElPlan(page, 'Pro');
  await page.getByRole('button', { name: /^(Elegir|Probar) Pro/ }).click();
  await direccion.fill('Calle Mayor, 1, 28013 Madrid');
  await expect(aviso).toHaveCount(0);
  await direccion.fill('Gran Vía 12, 48001 Bilbao');
  await expect(aviso).toBeVisible();
  await expect(page.getByText('Todavía no, en el País Vasco')).toBeVisible();
  expect(await loQueSeSale(page)).toEqual([]);
  const carpeta = process.env['CAPTURAS_DE_LAS_PUERTAS'];
  if (carpeta !== undefined) {
    await aviso.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${carpeta}/${info.project.name}-pagar-en-bilbao.png` });
  }
  await direccion.fill('Calle Triana 20, 35002 Las Palmas');
  await expect(aviso).toHaveCount(0);

  await page.getByRole('button', { name: 'Volver a los planes' }).click();
  await verElPlan(page, 'Gestión');
  await page.getByRole('button', { name: /^(Elegir|Probar) Gestión/ }).click();
  await page.getByRole('switch', { name: /Necesito factura con NIF/ }).click();
  await direccion.fill('Gran Vía 12, 48001 Bilbao');
  await expect(aviso).toHaveCount(0);
  expect(errores()).toEqual([]);
});
