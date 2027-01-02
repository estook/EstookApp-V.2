import { expect, test } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarEsencial, sinElAlta, unico } from './cuenta-nueva.ts';
import { APP, enSuSitio } from './en-la-app.ts';

/**
 * El IVA de cada plato, 1 · 1 (0185), en la pantalla: **«Nuevo plato»** dice qué es para Hacienda y
 * lo que paga en el local y para llevar; lo dudoso sale **«Por revisar»** y un toque lo resuelve.
 * Los porcentajes, los de la península (lo investigado, A11 y A28 a A30).
 */
test('nuevo plato con lo que es para Hacienda, y lo dudoso por revisar', async ({
  page,
  request,
}, info) => {
  test.slow();
  await cuentaNueva(page, request, `iva-${unico(info)}@correo-de-prueba.com`, 'Bar Hacienda');
  await pagarEsencial(page);
  await sinElAlta(page);

  // Uno de golpe, para tener carta; luego, «Nuevo plato».
  await abrirSinQueSeCaiga(page, `${APP}#/carta/carta/por-secciones?hacer=nuevo`);
  const deGolpe = page.getByRole('dialog', { name: 'Añadir platos' });
  await deGolpe.getByLabel('Plato 1').fill('Croquetas de jamón');
  await deGolpe.getByRole('button', { name: 'Añadir el plato' }).click();
  await expect(deGolpe).toHaveCount(0);

  await page.getByRole('button', { name: 'Nuevo plato', exact: true }).click();
  const nuevo = page.getByRole('dialog', { name: 'Nuevo plato' });
  await nuevo.getByLabel('Nombre').fill('Barra de masa madre');
  // Estook lo propone solo: pan sin más, al 10 % en el local y al 4 % para llevar.
  const hacienda = nuevo.getByText('Pan y básicos sin elaborar');
  await expect(hacienda).toBeVisible();
  await expect(nuevo.getByText('Propuesto por Estook: es pan, sin nada más')).toBeVisible();
  await expect(nuevo.getByText('10 %', { exact: true })).toBeVisible();
  await expect(nuevo.getByText('4 %', { exact: true })).toBeVisible();

  // «Cambiar»: las seis opciones, en la misma hoja; se elige comida elaborada.
  await nuevo.getByRole('button', { name: 'Cambiar' }).click();
  const opciones = page.getByRole('dialog', { name: '¿Qué es para Hacienda?' });
  await expect(opciones.getByRole('radio')).toHaveCount(6);
  await opciones.getByRole('radio', { name: /^Comida elaborada/ }).click();
  await opciones.getByRole('button', { name: 'Elegir' }).click();
  await expect(nuevo.getByText('Elegido por tu local')).toBeVisible();
  await nuevo.getByRole('button', { name: 'Guardar plato' }).click();
  await expect(nuevo).toHaveCount(0);

  // Una limonada de la casa: puede llevar azúcar. Queda por revisar, al 21 % mientras tanto.
  await page.getByRole('button', { name: 'Nuevo plato', exact: true }).click();
  await nuevo.getByLabel('Nombre').fill('Limonada de la casa');
  await nuevo.getByRole('radio', { name: 'Bebida' }).click();
  await expect(nuevo.getByText(/quedará por revisar/)).toBeVisible();
  await nuevo.getByRole('button', { name: 'Guardar plato' }).click();
  await expect(nuevo).toHaveCount(0);

  await expect(page.getByText('1 por revisar para Hacienda')).toBeVisible();
  await page.getByRole('button', { name: 'Revisar' }).click();
  const revisar = page.getByRole('dialog', { name: 'Por revisar' });
  await expect(revisar.getByText('¿Lleva azúcar o edulcorante añadido?')).toBeVisible();
  // La hoja entra subiendo: un toque a mitad de camino puede caer fuera del botón (lección 458).
  await enSuSitio(revisar);
  await revisar.getByRole('button', { name: 'Sin azúcar, 10 % para llevar' }).click();
  await expect(revisar.getByText('Todo revisado.')).toBeVisible();
  await revisar.getByRole('button', { name: 'Hecho' }).click();
  await expect(page.getByText(/por revisar para Hacienda/)).toHaveCount(0);

  // La ficha lo dice, y su historial también. Sin sección, una bebida está en Bebidas (0190).
  await abrirSinQueSeCaiga(page, `${APP}#/carta/bebidas`);
  await page.getByRole('button', { name: /^Limonada de la casa/ }).click();
  const ficha = page.getByRole('dialog', { name: 'Limonada de la casa' });
  await expect(
    ficha.getByRole('region', { name: 'Para Hacienda' }).getByText('Bebida sin alcohol'),
  ).toBeVisible();
});
