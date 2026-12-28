import { expect, test } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { APP, consultasSueltas, entrarEnLaApp } from './en-la-app.ts';

/**
 * **Negocio › Personal y los objetivos** (0240 y 0241), en la pantalla:
 *
 *   · Servicio › Empleados ya no está: su dirección lleva a Negocio › Personal
 *   · los objetivos se ponen en Equipo › Personas, con su botón a la izquierda de «Acceso»: el de todos y
 *     el de cada uno
 *   · quien atiende ve el suyo en su Panel, y nada más
 *
 * Cómo se cuenta lo de cada uno, y quién ve qué, lo prueba `el-personal-y-sus-objetivos.prueba.ts`.
 */
test('los objetivos: el de todos y el de una persona, y se leen al volver', async ({
  page,
  request,
}, info) => {
  test.slow();
  await cuentaNueva(page, request, `objetivos-${unico(info)}@correo-de-prueba.com`, 'Bar Meta');
  await pagarPro(page);
  await sinElAlta(page);

  await abrirSinQueSeCaiga(page, `${APP}#/servicio/empleados`);
  await expect(page).toHaveURL(/#\/negocio\/personal/);
  const periodo = page.getByRole('tablist', { name: 'Qué periodo' });
  await expect(periodo.getByRole('tab', { name: 'Mes' })).toHaveAttribute('aria-selected', 'true', {
    timeout: 15_000,
  });
  await expect(periodo.getByRole('tab')).toHaveCount(4);
  await page.getByRole('button', { name: 'Poner objetivos' }).click();
  await expect(page).toHaveURL(/#\/equipo\/personas/);

  // ── El de todos ──
  await page.getByRole('button', { name: 'Poner un objetivo a todos' }).click();
  const deTodos = page.getByRole('dialog', { name: 'El objetivo de todos' });
  await deTodos.getByLabel('Ventas al mes, sin IVA').fill('4000');
  await deTodos.getByRole('button', { name: 'Guardar' }).click();
  await expect(deTodos).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByText(/El objetivo de todos: 4\.000\s€ al mes por persona/)).toBeVisible();

  // ── El de una persona, a la izquierda de su «Acceso» ──
  const objetivos = page.getByRole('button', { name: 'Objetivos', exact: true }).first();
  const acceso = page.getByRole('button', { name: 'Acceso', exact: true }).first();
  const [a, b] = [await objetivos.boundingBox(), await acceso.boundingBox()];
  expect(a?.x).toBeLessThan(b?.x ?? 0);
  expect(a?.y).toBe(b?.y);
  await objetivos.click();
  const suyo = page.getByRole('dialog', { name: /^Objetivos de / });
  await suyo.getByRole('tab', { name: 'Uno suyo' }).click();
  await suyo.getByRole('tab', { name: 'A la semana' }).click();
  await suyo.getByLabel('Ventas a la semana, sin IVA').fill('1500');
  await suyo.getByRole('button', { name: 'Guardar' }).click();
  await expect(suyo).toHaveCount(0, { timeout: 15_000 });
  await objetivos.click();
  await expect(suyo.getByLabel('Ventas a la semana, sin IVA')).toHaveValue('1.500', {
    timeout: 15_000,
  });
});

test('la camarera ve su objetivo en su Panel, y nada si no lo hay', async ({ page }) => {
  // Contestada aquí: Bar Centro lo miran otras pruebas a la vez, y un objetivo de verdad les cambia el Panel.
  await consultasSueltas(page);
  let datos: unknown = {
    hay: true,
    hoy: '2026-12-28',
    objetivo: { periodo: 'mes', centimos: 850_000, desde: '2026-12-01', hasta: '2026-12-31' },
    lleva: 709_500,
    tocaLlevar: 767_700,
    platos: null,
  };
  await page.route('**/v1/consultas/mi_objetivo*', (ruta) => ruta.fulfill({ json: { datos } }));
  await entrarEnLaApp(page, 'sara@ejemplo.estook.com');
  const tarjeta = page.getByRole('region', { name: 'Tu objetivo' });
  await expect(tarjeta).toContainText('7.095 € de 8.500 €', { timeout: 15_000 });
  await expect(tarjeta).toContainText('Hoy tocaría llevar 7.677 €.');

  datos = { hay: false };
  await recargarSinQueSeCaiga(page);
  await expect(page.getByText('Para recomendar').first()).toBeVisible({ timeout: 15_000 });
  await expect(tarjeta).toHaveCount(0);
});
