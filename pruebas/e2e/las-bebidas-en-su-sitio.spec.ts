import { expect, test } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { APP } from './en-la-app.ts';

/**
 * **Carta › Bebidas · «Añadir bebida»** (0190, la parte 3; maqueta «Las bebidas en su sitio»), en
 * Estook y con una cuenta nueva sin nada en el almacén:
 *
 *   · «Añadir bebida» enseña los tres caminos: del almacén, combinado y elaborada
 *   · los cafés sin escandallos: el kilo de café y el litro de leche se escriben en la hoja, se dan de
 *     alta al guardar, y el café sale en su tipo, «Cafés e infusiones»
 *   · la dosis de las copas, en el pie de Tipos de bebida
 *
 * La misma hoja en el TPV, con el almacén y el combinado, en `anadir-bebida.spec.ts`.
 */
test('añadir bebida en la carta: los tres caminos, los cafés y la dosis de las copas', async ({
  page,
  request,
}, info) => {
  test.slow();
  await cuentaNueva(
    page,
    request,
    `bebidas-sitio-${unico(info)}@correo-de-prueba.com`,
    'Bar Cafés',
  );
  await pagarPro(page);
  await sinElAlta(page);

  await abrirSinQueSeCaiga(page, `${APP}#/carta/bebidas`);
  await expect(page.getByText('Tus bebidas, aquí')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('main').getByRole('button', { name: 'Añadir bebida' }).first().click();

  // ── Los tres caminos ──
  const hoja = page.getByRole('dialog');
  await expect(hoja.getByText('¿Cómo se sirve?')).toBeVisible({ timeout: 15_000 });
  await expect(hoja.getByRole('button', { name: /^Del almacén/ })).toBeVisible();
  await expect(hoja.getByRole('button', { name: /^Combinado/ })).toBeVisible();
  await hoja.getByRole('button', { name: /^Elaborada/ }).click();

  // ── Los cafés: solo el café solo, con su precio, y el café y la leche dados de alta ──
  await expect(page.getByRole('dialog', { name: 'Elaborada · tus cafés' })).toBeVisible();
  await hoja.getByLabel('Kilo de café').fill('20');
  await hoja.getByLabel('Litro de leche').fill('1');
  const marcados = hoja.locator('button[aria-pressed="true"][aria-label^="Vender "]');
  for (const nombre of await marcados.evaluateAll((botones) =>
    botones.map((b) => b.getAttribute('aria-label') ?? ''),
  )) {
    if (nombre !== 'Vender Café solo')
      await hoja.getByRole('button', { name: nombre, exact: true }).click();
  }
  await hoja.getByLabel('Precio de Café solo').fill('1,30');
  await hoja.getByRole('button', { name: 'Guardar 1 café' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByText('Cafés e infusiones').first()).toBeVisible();
  await expect(page.getByText('Café solo').first()).toBeVisible();

  // ── La dosis de las copas, en el pie de Tipos de bebida ──
  await page.getByRole('button', { name: 'Más opciones de las bebidas' }).click();
  await page.getByRole('button', { name: /^Tipos de bebida/ }).click();
  await page.getByRole('button', { name: 'Dosis de las copas · 50 ml' }).click();
  const dosis = page.getByRole('dialog', { name: 'Dosis de las copas' });
  await expect(dosis).toBeVisible();
});
