import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, APP, consultarEnLaApi, ejecutarEnLaApi, tokenDeAlguienNuevo } from './en-la-app.ts';

/**
 * **La gestoría** (0243; maqueta aprobada el 28-dic), con una cuenta nueva:
 *
 *   · quien lleva la empresa elige qué va y en qué formato, lo descarga y lo envía con su copia
 *   · A3 pide el código de la empresa antes de nada, y se queda guardado
 *   · la gestoría, al entrar, ve el trimestre y los tickets, y ninguna app
 *   · nada se sale de su sitio en ningún ancho
 *
 * Que las cifras cuadren lo mira `la-gestoria.prueba.ts`; aquí, que la pantalla lo hace.
 */
const ANCHOS = [1440, 1280, 1024, 768, 390, 320] as const;

function loQueSeSale(page: Page) {
  return page.evaluate(() => {
    const ancho = document.documentElement.clientWidth;
    return Array.from(document.querySelectorAll<HTMLElement>('.syn *, header *'))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        // Las pestañas van en un carril que se desliza: que asomen por un lado es lo suyo.
        return (
          r.width > 0 && r.right > ancho + 1 && e.closest('[role="tablist"], .carril') === null
        );
      })
      .map((e) => `${e.tagName}.${e.className}: ${e.textContent.slice(0, 40)}`);
  });
}

async function enTodosLosAnchos(page: Page, nombre: string) {
  const deAntes = page.viewportSize();
  for (const ancho of ANCHOS) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await expect.poll(() => loQueSeSale(page), `${nombre} a ${String(ancho)} px`).toEqual([]);
  }
  if (deAntes !== null) await page.setViewportSize(deAntes);
}

async function descarga(page: Page): Promise<string> {
  const bajada = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar', exact: true }).click();
  return (await bajada).suggestedFilename();
}

test('el trimestre: elegirlo, descargarlo, enviarlo, y lo que ve la gestoría', async ({
  page,
  request,
}, info) => {
  test.setTimeout(150_000);
  const correo = `gestoria-${unico(info)}@correo-de-prueba.com`;
  const suGestoria = `asesoria-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar del Trimestre');
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';

  // ── Quien lleva la empresa ──
  await abrirSinQueSeCaiga(page, `${APP}#/negocio/dinero/gestoria`);
  const loQueVa = page.getByRole('region', { name: 'Lo que se prepara' });
  await expect(loQueVa).toContainText(/\d\.º trimestre de \d{4}, hasta hoy\./, {
    timeout: 20_000,
  });
  await expect(loQueVa.getByRole('switch')).toHaveCount(4);
  await expect(page.getByRole('radio')).toHaveText([
    'Excel',
    'PDF',
    'A3',
    'Sage',
    'Contasol',
    'Holded',
  ]);
  await expect(page.getByText('Los impuestos los presenta tu gestoría.')).toBeVisible();
  expect(await descarga(page)).toMatch(/^bar-del-trimestre-\d{4}-t\d\.xlsx$/);
  await enTodosLosAnchos(page, 'la gestoría');

  // El trimestre de antes, y vuelta.
  await page.getByRole('button', { name: 'El trimestre anterior' }).click();
  await expect(loQueVa).not.toContainText('hasta hoy');
  await page.getByRole('button', { name: 'El trimestre siguiente' }).click();
  await expect(loQueVa).toContainText('hasta hoy');

  // Sin nada encendido no hay nada que mandar.
  for (const uno of await loQueVa.getByRole('switch').all()) await uno.click();
  await expect(page.getByRole('button', { name: 'Descargar', exact: true })).toBeDisabled();
  for (const uno of await loQueVa.getByRole('switch').all()) await uno.click();

  // A3 necesita el código de la empresa: se pide una vez.
  await page.getByRole('radio', { name: 'A3' }).click();
  await page.getByRole('button', { name: 'Descargar', exact: true }).click();
  const cuentas = page.getByRole('dialog', { name: 'Las cuentas de tu gestoría' });
  await cuentas.getByLabel('Código de tu empresa en A3').fill('42');
  await expect(cuentas.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  await cuentas.getByLabel('Código de tu empresa en A3').fill('00042');
  await enTodosLosAnchos(page, 'sus cuentas');
  await cuentas.getByRole('button', { name: 'Guardar' }).click();
  await expect(cuentas).toHaveCount(0);
  // Con el código ya puesto, un local que no ha vendido nada no se lleva un fichero vacío: se dice.
  await page.getByRole('button', { name: 'Descargar', exact: true }).click();
  await expect(
    page.getByText('no tiene ventas ni facturas de compra que pasar a A3').first(),
  ).toBeVisible();

  // Se envía, con copia, y al volver dice cuándo.
  await page.getByRole('radio', { name: 'Excel' }).click();
  await page.getByRole('button', { name: 'Enviar a mi gestoría' }).click();
  const enviar = page.getByRole('dialog', { name: 'Enviar a mi gestoría' });
  await enviar.getByLabel('El correo de tu gestoría').fill(suGestoria);
  await enviar.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Enviado a' })).toContainText(
    `Enviado a ${suGestoria}, con copia para ti.`,
  );
  const mandado = (await (
    await request.get(`${API}/pruebas/ultimo-correo?para=${encodeURIComponent(suGestoria)}`)
  ).json()) as { texto: string };
  expect(mandado.texto).toContain('Bar del Trimestre');
  await recargarSinQueSeCaiga(page);
  await expect(page.getByText(/^Lo último que se envió: \d\.º trimestre de/)).toBeVisible({
    timeout: 20_000,
  });

  // Y su cuadro del Resumen lleva aquí.
  await abrirSinQueSeCaiga(page, `${APP}#/negocio/resumen`);
  await page.getByRole('button', { name: /^Gestoría/ }).click();
  await expect(loQueVa).toBeVisible();

  // ── La gestoría, al entrar ──
  const yo = await consultarEnLaApi<{ organizacion: { id: string } }>(request, token, 'quien_soy');
  await ejecutarEnLaApi(request, token, 'invitar_persona', {
    correo: suGestoria,
    nombre: 'Asesoría',
    apellidos: 'De Prueba',
    rol: 'gestoria',
    organizacion_id: yo.organizacion.id,
  });
  const suToken = await tokenDeAlguienNuevo(request, suGestoria);
  await page.evaluate((t) => {
    window.localStorage.setItem('estook.sesion', t);
  }, suToken);
  await abrirSinQueSeCaiga(page, APP);
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Bar del Trimestre' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(loQueVa.getByRole('switch')).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Enviar a mi gestoría' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^(Negocio|Servicio|Equipo|Apps)$/ })).toHaveCount(
    0,
  );
  expect(await descarga(page)).toMatch(/\.xlsx$/);
  await enTodosLosAnchos(page, 'lo que ve la gestoría');
  await page.getByRole('tab', { name: 'Tickets y facturas' }).click();
  await expect(page.getByLabel('Buscar por número, cliente o NIF')).toBeVisible();
});
