import { expect, test, type Page } from '@playwright/test';
import { DONDE_SE_AVISA_DE_ALGO_RARO } from '../../packages/dominio/src/algo-raro.ts';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarGestion, sinElAlta, unico } from './cuenta-nueva.ts';
import { ejecutarEnLaApi, entrarEnElRestaurante, entrarEnLaApp } from './en-la-app.ts';
import { unLocalParaVenderOnline } from './una-tienda-online.ts';

/**
 * Lo que se informa (0278; maqueta `docs/maquetas/lo-que-se-informa.html`): la pantalla de quien se une al equipo,
 * la línea cuando cambian las condiciones, el cartel de los envases y «¿Ves algo raro en esta página?».
 *
 * Las personas de ejemplo ya lo han contestado todo (semilla `ya-estan-informados.sql`). Lo que le falta a cada una se
 * pone aquí en la respuesta de `quien_soy`; lo que se toca va a la API de verdad.
 */
async function leFalta(page: Page, que: { alUnirse: boolean; porLaCuenta: boolean }) {
  let falta = true;
  await page.route('**/v1/consultas/quien_soy**', async (ruta) => {
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.json()) as { datos?: Record<string, unknown> };
    if (falta && cuerpo.datos !== undefined) cuerpo.datos['condiciones'] = que;
    await ruta.fulfill({ response: respuesta, json: cuerpo });
  });
  return () => {
    falta = false;
  };
}

/** Nada se sale por los lados. */
const sinDesborde = async (page: Page) => {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);
};

test('quien se une al equipo ve una frase y un botón, y entra', async ({ page }) => {
  const yaNoLeFalta = await leFalta(page, { alUnirse: true, porLaCuenta: false });
  await entrarEnLaApp(page, 'sara@ejemplo.estook.com');

  const hoja = page.getByRole('dialog', { name: 'Hola, Sara' });
  await expect(hoja).toBeVisible();
  await expect(hoja).toContainText('Ya estás en el equipo de Bar Centro');
  await expect(hoja).toContainText('Si fichas con el móvil, se usa tu ubicación en ese momento');
  await expect(hoja.getByRole('link', { name: 'condiciones de uso' })).toHaveAttribute(
    'href',
    'https://estook.com/condiciones/',
  );
  await sinDesborde(page);

  await expect(hoja.getByRole('button', { name: 'Aceptar y entrar' })).toBeFocused();
  // Entrar es aceptar: ni «X», ni tocando fuera, ni con Esc.
  await expect(hoja.getByRole('button')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(hoja).toBeVisible();

  yaNoLeFalta();
  const aceptado = page.waitForResponse((r) => r.url().includes('aceptar_las_condiciones'));
  await hoja.getByRole('button', { name: 'Aceptar y entrar' }).click();
  await expect(hoja).toHaveCount(0);
  expect((await aceptado).ok()).toBe(true);
});

test('sin señal al aceptar se entra igual', async ({ page }) => {
  await leFalta(page, { alUnirse: true, porLaCuenta: false });
  await entrarEnLaApp(page, 'marcos@ejemplo.estook.com');
  await page.route('**/aceptar_las_condiciones', (ruta) => ruta.abort());
  const hoja = page.getByRole('dialog', { name: 'Hola, Marcos' });
  await hoja.getByRole('button', { name: 'Aceptar y entrar' }).click();
  await expect(hoja).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('si cambian las condiciones, una línea en el Panel de quien lleva la cuenta', async ({
  page,
}) => {
  const yaNoLeFalta = await leFalta(page, { alUnirse: false, porLaCuenta: true });
  await entrarEnLaApp(page, 'elena@ejemplo.estook.com');
  await entrarEnElRestaurante(page, 'Bar Puerto');
  const linea = page.getByRole('region', { name: 'Las condiciones' });
  await expect(linea).toContainText('Hemos actualizado las condiciones');
  await sinDesborde(page);
  yaNoLeFalta();
  const aceptado = page.waitForResponse((r) => r.url().includes('aceptar_las_condiciones'));
  await linea.getByRole('button', { name: 'Vale' }).click();
  await expect(linea).toHaveCount(0);
  expect((await aceptado).ok()).toBe(true);
});

test('el cartel de los envases: el aviso una vez, y el cartel para imprimir o descargar', async ({
  page,
  request,
}, info) => {
  test.slow();
  await cuentaNueva(page, request, `cartel-${unico(info)}@correo-de-prueba.com`, 'Casa Lucía');
  await pagarGestion(page);
  await sinElAlta(page);

  // De uno en uno: primero el recorrido, y al contestarlo, el cartel.
  const aviso = page.getByRole('region', { name: 'El cartel de los envases' });
  const recorrido = page.getByRole('region', { name: 'El recorrido de Estook' });
  await expect(recorrido).toBeVisible();
  await expect(aviso).toHaveCount(0);
  await recorrido.getByRole('button', { name: 'Ya lo conozco' }).click();
  await expect(aviso).toContainText('Si vendes para llevar, la ley pide un cartel');
  await sinDesborde(page);

  const visto = page.waitForResponse((r) => r.url().includes('ya_he_visto_el_cartel_de_envases'));
  await aviso.getByRole('button', { name: 'Ver el cartel' }).click();
  expect((await visto).ok()).toBe(true);

  const hoja = page.getByRole('dialog', { name: 'Cartel de los envases' });
  await expect(hoja).toContainText('Trae tu recipiente');
  await expect(hoja).toContainText('Casa Lucía');
  // No cobra el envase: no se le dice al cliente que se lo ahorra.
  await expect(hoja).not.toContainText('no pagas el envase');
  await expect(hoja.getByRole('link', { name: /Reglamento \(UE\) 2025\/40/ })).toBeVisible();
  await sinDesborde(page);

  // Imprimir: sale solo el cartel, en el papel elegido.
  await hoja.getByRole('radio', { name: 'A5, para la barra' }).click();
  await page.evaluate(() => {
    window.print = () => undefined;
  });
  await hoja.getByRole('button', { name: 'Imprimir' }).click();
  await page.emulateMedia({ media: 'print' });
  const papel = page.locator('body > [data-cartel]');
  await expect(papel).toHaveCount(1);
  await expect(papel).toBeVisible();
  await expect(hoja).toBeHidden();
  expect(await papel.locator('style').textContent()).toContain('size: A5');
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(papel).toBeHidden();

  // Descargar: el PDF lo hace el servidor.
  const bajado = page.waitForEvent('download');
  await hoja.getByRole('button', { name: 'Descargar' }).click();
  expect((await bajado).suggestedFilename()).toBe('cartel-de-los-envases-a5.pdf');

  // Y el aviso no vuelve: el cartel está en Ajustes.
  await hoja.getByRole('button', { name: 'Cerrar' }).last().click();
  await expect(page.getByText('Lo pide la ley si vendes para llevar')).toBeVisible();
  await abrirSinQueSeCaiga(page, 'http://localhost:5174/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(aviso).toHaveCount(0);
});

test('«¿Ves algo raro en esta página?», lo último de la carta y de la tienda', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(120_000);
  const bar = await unLocalParaVenderOnline(page, info, 'Casa Lucía');
  await ejecutarEnLaApi(page.request, bar.token, 'empezar_la_tienda_online', { con: 'todo' });
  const otro = await browser.newContext({
    viewport: { width: 320, height: 640 },
    locale: 'es-ES',
  });
  const movil = await otro.newPage();
  for (const pagina of ['carta', 'pedir']) {
    await abrirSinQueSeCaiga(movil, `http://localhost:5175/${pagina}/${bar.direccion}`);
    const enlace = movil.getByRole('link', { name: '¿Ves algo raro en esta página? Avísanos' });
    await expect(enlace).toHaveCount(1, { timeout: 20_000 });
    await expect(enlace).toHaveAttribute('href', DONDE_SE_AVISA_DE_ALGO_RARO);
    await sinDesborde(movil);
    // Es lo último: debajo no hay nada más escrito. Mientras llega la carta hay otro pie con el mismo enlace, que
    // se quita al pintarla: medirlo a mitad mide uno que ya no está (lección 458). Se mide hasta que vale.
    await expect(async () => {
      const debajo = await enlace.evaluate((a) => {
        const fin = a.getBoundingClientRect().bottom;
        const todos = Array.from(document.querySelectorAll('main p, main a, footer p, footer a'));
        return todos
          .filter((x) => x !== a && !x.contains(a) && x.closest('dialog') === null)
          .filter((x) => getComputedStyle(x).position !== 'fixed')
          .filter((x) => x.getBoundingClientRect().top > fin)
          .map((x) => x.textContent);
      });
      expect(debajo).toEqual([]);
    }).toPass({ timeout: 10_000 });
  }
  await otro.close();
});

test('el enlace lleva al punto de las condiciones que dice cómo avisar', async ({ page }) => {
  await abrirSinQueSeCaiga(
    page,
    DONDE_SE_AVISA_DE_ALGO_RARO.replace('https://estook.com', 'http://localhost:5173'),
  );
  const punto = page.locator(`[id="${new URL(DONDE_SE_AVISA_DE_ALGO_RARO).hash.slice(1)}"]`);
  await expect(punto).toContainText('22. Si ves algo ilegal en una página hecha con Estook');
  await expect(page.getByText('23. Si usas Estook en tu trabajo').first()).toBeAttached();
});
