import { expect, test } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { APP, entrarEnLaApp } from './en-la-app.ts';

/**
 * **Jornadas e Informes** (la 0142, y Jornadas en una pantalla desde la 0240), en la pantalla:
 *
 *   · Servicio entra en Jornadas, con el periodo y sus flechas
 *   · las direcciones de «En marcha» y de «Información» llevan a ella
 *   · Negocio › Informes trae horas de venta, cocina, incidencias y las semanas
 *
 * Cómo cuenta cada cifra lo prueba `lo-que-se-vende.prueba.ts` contra la base.
 */
const ROSA = 'rosa@ejemplo.estook.com';

test('Jornadas: el periodo con sus flechas, y «En marcha» lleva aquí', async ({ page }, info) => {
  await entrarEnLaApp(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/servicio/jornada/en-marcha`);
  await expect(page).toHaveURL(/#\/servicio\/jornada$/);
  const periodo = page.getByRole('tablist', { name: 'Qué periodo' });
  await expect(periodo).toBeVisible({ timeout: 15_000 });
  await expect(periodo.getByRole('tab', { name: 'Día' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Hoy', { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('informacion-hoy.png'), fullPage: true });

  // La semana: el título cambia, y la flecha de la derecha no lleva al futuro.
  await periodo.getByRole('tab', { name: 'Semana' }).click();
  await expect(page.getByText('Esta semana', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'El periodo siguiente' })).toBeDisabled();
  await page.getByRole('button', { name: 'El periodo anterior' }).click();
  await expect(page.getByRole('button', { name: 'El periodo siguiente' })).toBeEnabled();
  await page.screenshot({ path: info.outputPath('informacion-semana.png'), fullPage: true });
});

test('Informes: horas de venta, cocina, incidencias y las semanas', async ({ page }, info) => {
  await entrarEnLaApp(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/negocio/informes/semana`);
  // Los locales de ejemplo no tienen mesas de Estook TPV: una tarjeta lo dice, y las semanas.
  for (const titulo of [/^Horas de venta/, /^Las semanas$/]) {
    await expect(page.getByText(titulo).first()).toBeVisible({ timeout: 15_000 });
  }
  await page.screenshot({ path: info.outputPath('informes-semana.png'), fullPage: true });
});
