import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { cuentaNueva, verElPlan, pagarGestion, sinElAlta, unico } from './cuenta-nueva.ts';
import { laJornada } from './el-dia.ts';
import { irA } from './en-la-app.ts';
import { conLaMaquetaDeGestion } from './gestion-de-la-maqueta.ts';

/**
 * **El plan de Gestión, de principio a fin** (0232): elegirlo y pagarlo sin NIF, el primer día, el total del
 * día, Cuentas, el Almacén, los Escandallos, la suscripción y pasar a Pro.
 *
 * Con `CON_FOTOS_DE_GESTION=<carpeta>` deja las fotos.
 */
async function foto(page: Page, info: TestInfo, nombre: string, cargando = false) {
  const carpeta = process.env['CON_FOTOS_DE_GESTION'];
  if (carpeta === undefined) return;
  if (!cargando) await expect(page.locator('.cc-hueco')).toHaveCount(0, { timeout: 15_000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${carpeta}/${nombre}-${info.project.name}.png`, fullPage: true });
}

/** Nada se sale de su sitio: ningún ancho tiene barra de lado. */
async function nadaSeSale(page: Page) {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);
}

/**
 * **En qué periodo de Cuentas cae ayer.** El mes, casi siempre; el día 1, no: ayer es del mes pasado, y se
 * mira en la semana o en el año. Solo un 1 de enero que cae en lunes no lo lleva ninguno (lección 447).
 */
function dondeCaeAyer(): 'Mes' | 'Semana' | 'Año' | null {
  const [hoy, ayer] = [laJornada(), laJornada(-1)];
  if (hoy.slice(0, 7) === ayer.slice(0, 7)) return 'Mes';
  if (new Date(`${hoy}T12:00:00Z`).getUTCDay() !== 1) return 'Semana';
  return hoy.slice(0, 4) === ayer.slice(0, 4) ? 'Año' : null;
}

test('una cuenta de Gestión: se paga, se pone el total, y se pasa a Pro', async ({
  page,
  request,
}, info) => {
  test.setTimeout(120_000);
  await cuentaNueva(page, request, `gestion-${unico(info)}@correo-de-prueba.com`, 'Casa Pura');
  await foto(page, info, '01-elegir');
  await nadaSeSale(page);
  await verElPlan(page, 'Gestión');
  await page.getByRole('button', { name: /^(Elegir|Probar) Gestión/ }).click();
  // El NIF es opcional: apagado, se paga con recibo.
  await expect(page.getByRole('switch', { name: /Necesito factura con NIF/ })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await foto(page, info, '02-pagar');
  await page.getByRole('switch', { name: /Necesito factura con NIF/ }).click();
  await foto(page, info, '02-pagar-con-factura');
  await page.getByRole('button', { name: 'Volver a los planes' }).click();
  await pagarGestion(page);
  await sinElAlta(page);
  await foto(page, info, '05-primer-dia');
  await nadaSeSale(page);

  for (const ruta of [
    'cuentas/resumen',
    'almacen/resumen',
    'escandallos/resumen',
    'carta/carta',
    'calendario',
    'equipo',
    'ajustes',
    'ajustes/suscripcion',
  ]) {
    await irA(page, ruta);
    await foto(page, info, `vacia-${ruta.replace('/', '-')}`);
    await nadaSeSale(page);
  }

  // El total de ayer, a mano: 2.541,00 € con IVA son 2.310 sin él.
  await irA(page, '?m=0');
  await page.getByRole('button', { name: 'Empezar: Pon el total de ayer' }).click();
  await page.getByLabel(/total de caja, con IVA/i).fill('2541');
  await expect(page.getByText('Sin IVA, 2.310,00 €.')).toBeVisible();
  await foto(page, info, '07-a-mano');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Ayer: 2.310 €')).toBeVisible();
  await foto(page, info, '07-puesto');
  await irA(page, 'cuentas/resumen');
  const donde = dondeCaeAyer();
  if (donde !== null) {
    await page.getByRole('radio', { name: donde }).click();
    await expect(page.getByText('vendidos en 1 día, sin IVA')).toBeVisible();
  }

  // Pasar a Pro: se pide el NIF, se dice lo que se cobra hoy, y el TPV aparece.
  await irA(page, 'ajustes/suscripcion');
  await page.getByRole('button', { name: 'Ver qué cambia con Pro' }).click();
  const pasar = page.getByRole('button', { name: /^Pasar a Pro y pagar \d/ });
  await expect(pasar).toBeVisible();
  await foto(page, info, '11-pasar-a-pro');
  await nadaSeSale(page);
  await pasar.click();
  await expect(
    page
      .getByText(/NIF/)
      .filter({ hasText: /falta|escribe|pon/i })
      .first(),
  ).toBeVisible();
  await page.getByLabel('NIF o CIF').fill('12345678Z');
  await page.getByLabel('Nombre o razón social').fill('Lucía Pérez');
  await page.getByLabel('Dirección fiscal').fill('Calle Mayor, 1, 28013 Madrid');
  await pasar.click();
  // «69,00 €» ya se lee antes de pagar: lo que dice que se ha cambiado es el plan.
  await expect(page.getByRole('region', { name: 'Tu plan' })).toContainText('Estook Pro', {
    timeout: 15_000,
  });
  await expect(page.getByRole('button', { name: 'Ver qué cambia con Pro' })).toHaveCount(0);
  await irA(page, 'negocio/resumen');
  await expect(page.getByRole('heading', { level: 1 }).first()).not.toHaveText('Cuentas');

  // Y volver: se dice lo que se deja de tener, y no entra hasta acabar lo pagado.
  await irA(page, 'ajustes/suscripcion');
  await page.getByRole('button', { name: 'Cambiar de plan' }).click();
  await page
    .getByRole('dialog', { name: 'Tu plan' })
    .getByRole('button', { name: /^Gestión/ })
    .click();
  await expect(page.getByText('Gestión no lleva Estook TPV')).toBeVisible();
  await foto(page, info, '11-volver-a-gestion');
  await page.getByRole('button', { name: 'Sí, cambiar' }).click();
  await expect(page.getByText(/Gestión.*(desde|el) .*\d/).first()).toBeVisible();
  await foto(page, info, '11-pedido');
});

/** Las láminas 5, 6, 8, 9, 10 y 14, con sus números. En la tablet también: es otro reparto. */
test('las pantallas de Gestión caben y dicen lo de su maqueta', async ({ page, request }, info) => {
  test.setTimeout(180_000);
  const correo = `gestion-m-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Casa Pura');
  await pagarGestion(page);
  await sinElAlta(page);
  await page.getByRole('button', { name: 'Ya lo conozco' }).click();
  const suyo = page.viewportSize() ?? { width: 1280, height: 720 };
  const tamanos =
    info.project.name === 'escritorio'
      ? [
          { como: '', ...suyo },
          { como: '-tablet', width: 820, height: 1000 },
        ]
      : [{ como: '', ...suyo }];

  for (const { como: enQue, width, height } of tamanos) {
    await page.setViewportSize({ width, height });
    await conLaMaquetaDeGestion(page, 'por_la_manana');
    await irA(page, '?m=1');
    await expect(page.getByText('¿Cuánto se vendió ayer, jueves?')).toBeVisible();
    await expect(page.getByText('Han subido 3 precios')).toBeVisible();
    await foto(page, info, `m5-panel${enQue}`);
    await nadaSeSale(page);

    await irA(page, 'cuentas/resumen');
    await expect(page.getByText('Miércoles, 23')).toBeVisible();
    await foto(page, info, `m9-cuentas${enQue}`);
    await nadaSeSale(page);

    await irA(page, 'almacen/resumen');
    await expect(page.getByText('32 % de lo vendido.')).toBeVisible();
    await foto(page, info, `m10-almacen${enQue}`);
    await nadaSeSale(page);

    await irA(page, 'escandallos/resumen');
    await expect(page.getByText('Pulpo a la brasa deja 2,25 € menos')).toBeVisible();
    await foto(page, info, `m14-escandallos${enQue}`);
    await nadaSeSale(page);

    await conLaMaquetaDeGestion(page, 'puesto');
    await irA(page, '?m=2');
    await expect(page.getByText('Género, 31 %. Personal, 28 %.')).toBeVisible();
    await foto(page, info, `m6-puesto${enQue}`);

    await conLaMaquetaDeGestion(page, 'faltan');
    await irA(page, '?m=3');
    await expect(page.getByText('Faltan 3 días')).toBeVisible();
    await foto(page, info, `m7-faltan${enQue}`);
    await nadaSeSale(page);

    await conLaMaquetaDeGestion(page, 'cargando');
    await irA(page, '?m=4');
    await foto(page, info, `m8-cargando${enQue}`, true);
    await conLaMaquetaDeGestion(page, 'falla');
    await irA(page, '?m=5');
    await expect(page.getByText('No se han podido leer las cuentas')).toBeVisible({
      timeout: 20_000,
    });
    await foto(page, info, `m8-falla${enQue}`, true);

    // Con las fotos del mes gastadas no se hace ninguna para nada: se dice antes, y a mano se puede.
    await conLaMaquetaDeGestion(page, 'sin_fotos');
    await irA(page, 'almacen/compras/pedidos?registrar=foto');
    await expect(page.getByText('Ya has hecho las 120 fotos de este mes')).toBeVisible();
    await expect(page.getByText(/^Vuelven el 1 de \S+\. Mientras, los albaranes/)).toBeVisible();
    await foto(page, info, `m8-sin-fotos${enQue}`);
    await page.getByRole('button', { name: 'Apuntarlo a mano' }).click();
    await expect(page).toHaveURL(/registrar=mano/);
  }
});
