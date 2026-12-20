import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import {
  APP,
  consultasSueltas,
  ejecutarEnLaApi,
  entrarEnLaApp,
  irA,
  tokenDe,
} from './en-la-app.ts';

/**
 * Lo que vio Richi en el Panel del móvil al mirar O (25-sep-2026).
 *
 *   a  «Hoy» ocupaba la pantalla entera con tres avisos: ahora sale plegado en el
 *      móvil —cuántas cosas hay y la más urgente—, se abre tocando la cabecera, y
 *      sin nada que atender no aparece.
 *   c  El «+» se aparta al bajar por la pantalla y vuelve al subir, **solo en el
 *      móvil**: en una pantalla grande no tapa nada.
 *   d  Del repaso: la ficha de una persona o de un producto, cerrada, dejaba un
 *      «Cargando» escondido y vivo para siempre; y «Entrar» se movía bajo el dedo
 *      al aparecer Google.
 *
 * El punto de la línea de ventas (b) se prueba sin navegador, en
 * `formasDeLaTendencia.prueba.ts`.
 *
 * Con Rosa, como las de lo de hoy de O, y sin pisarse: lo que se aparta con «Luego»
 * vive en el navegador de cada prueba, y los avisos van por tipo —«2 lotes caducan
 * hoy» es uno—, así que los lotes de otra prueba no alargan la lista.
 */
const ROSA = 'rosa@ejemplo.estook.com';

const esMovil = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;

/** Dos lotes con fecha, hoy y mañana: dos cosas en lo de hoy, que ya se pliegan. */
async function dosCosasParaHoy(page: Page): Promise<void> {
  const token = await tokenDe(page.request, ROSA);
  const dia = (mas: number) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(
      new Date(Date.now() + mas * 86_400_000),
    );
  for (const [nombre, caduca] of [
    ['Nata de hoy del móvil', dia(0)],
    ['Leche de mañana del móvil', dia(1)],
  ] as const) {
    const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
      page.request,
      token,
      'crear_producto',
      { nombre: `${nombre} ${String(Date.now()).slice(-5)}`, unidad_de_uso: 'l', zona: 'cocina' },
    );
    await ejecutarEnLaApi(page.request, token, 'apuntar_entrada', {
      producto_id: productoId,
      cuanto: 1,
      lote: 'L-M',
      caduca_el: caduca,
    });
  }
}

test('lo de hoy va en el botón «Hoy» con su número, y se abre entero en su hoja (0148)', async ({
  page,
}) => {
  // Desde el rediseño (0148), «nada a lo ancho para decir poco» (Richi, 21-nov): lo de hoy
  // ya no ocupa la pantalla encima del Panel, ni plegado. Es un botón con su número, y su
  // hoja lo enseña entero, en el móvil y en el escritorio.
  await dosCosasParaHoy(page);
  await entrarEnLaApp(page, ROSA);

  const boton = page.getByRole('button', { name: /^Hoy, \d+ cosas que atender$/ });
  await expect(boton).toBeVisible({ timeout: 15_000 });
  await boton.click();
  const hoy = page.getByRole('dialog', { name: 'Hoy' }).getByRole('region', { name: 'Hoy' });
  expect(await hoy.getByRole('listitem').count()).toBeGreaterThanOrEqual(2);
  // Entera: dentro de su hoja no se pliega.
  await expect(hoy.getByRole('button', { name: /^Hoy/, expanded: false })).toHaveCount(0);
});

test('sin nada que atender, el botón «Hoy» lo dice y su hoja también (16-oct)', async ({
  page,
}) => {
  // Lo de hoy lo contesta la prueba, con una sola cosa. Con lo de verdad no se puede:
  // en GitHub los tres navegadores comparten la base, y mientras esta apartaba lo de
  // Rosa, las de compras le creaban pedidos en borrador, cada uno un aviso nuevo
  // (Safari, 25-sep). Lo que se prueba aquí es la pantalla, no la lista.
  await consultasSueltas(page);
  await page.route('**/v1/consultas/lo_de_hoy', (ruta) =>
    ruta.fulfill({
      json: {
        datos: {
          hoy: '2026-09-25',
          cosas: [
            {
              id: 'bajo-minimo',
              escalon: 4,
              titulo: '1 producto está por debajo del mínimo',
              detalle: null,
              centimos: null,
              app: 'almacen',
              tono: 'info',
              accion: { texto: 'Verlos', ir: '/almacen/productos/bajo-minimo' },
            },
          ],
        },
      },
    }),
  );
  await entrarEnLaApp(page, ROSA);

  await page.getByRole('button', { name: 'Hoy, 1 cosa que atender' }).click();
  const hoja = page.getByRole('dialog', { name: 'Hoy' });
  const hoy = hoja.getByRole('region', { name: 'Hoy' });
  await expect(hoy).toBeVisible();

  // Apartada la única, lo de hoy no sale (Richi, 16-oct), y el botón se queda sin número.
  await hoy.getByRole('button', { name: /^Recordarme/ }).click();
  await expect(hoy).toHaveCount(0);
  await expect(hoja.getByText(/Nada que atender ahora/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Hoy, sin nada que atender' })).toBeVisible();
});

test('el «+» se aparta al bajar y vuelve al subir, solo en el móvil', async ({ page }) => {
  await entrarEnLaApp(page, ROSA);
  const mas = page.getByRole('button', { name: 'Qué quieres hacer' });
  const opacidad = () => mas.evaluate((boton) => getComputedStyle(boton).opacity);
  await expect(mas).toBeVisible();
  // Que haya por dónde bajar: nada más entrar, los widgets todavía no han llegado y
  // la página no da para 500 px. Sin esto la prueba bajaba 30 y se quedaba ahí.
  // En el escritorio basta con poco: con Pro el Panel ya no lleva «¿Cómo entran tus ventas?»
  // (0142) y es más corto; lo que se mira ahí es que el «+» no se mueva al bajar.
  const cuanto = esMovil(page) ? 500 : 150;
  await page.waitForFunction(
    (bajar) => document.documentElement.scrollHeight > window.innerHeight + bajar + 100,
    cuanto,
    { timeout: 15_000 },
  );
  // Y que el Panel haya llegado entero: sin siluetas de carga. Si «Hoy» o un widget
  // llegan mientras se baja, Safari mueve la página él solo para no perder lo que se
  // mira, y el «+» se aparta con razón. Lo cazó GitHub el 22-oct (M16a): el «+» volvía
  // al subir y se iba otra vez cuando terminaba de cargar lo de arriba.
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });

  // `scrollBy` y no la rueda: en el Safari de móvil de las pruebas no hay rueda.
  await page.evaluate((bajar) => {
    window.scrollBy(0, bajar);
  }, cuanto);
  if (esMovil(page)) {
    await expect.poll(opacidad).toBe('0');
    await page.evaluate(() => {
      window.scrollBy(0, -200);
    });
    await expect.poll(opacidad).toBe('1');
  } else {
    // En el escritorio no se mueve: espera un poco para dar tiempo a equivocarse.
    await page.waitForTimeout(400);
    expect(await opacidad()).toBe('1');
  }
});

test('una ficha cerrada no deja un «Cargando» escondido en la pantalla', async ({ page }) => {
  // Con la ficha cerrada su consulta está apagada, y TanStack la da por pendiente
  // para siempre: el «Cargando la ficha» se quedaba vivo, escondido, anunciándose.
  await entrarEnLaApp(page, ROSA);
  for (const donde of ['equipo', 'equipo/personas', 'almacen/productos']) {
    await irA(page, donde);
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });
  }
});

test('«PIN» y «Contraseña» no se mueven bajo el dedo cuando llega Google', async ({ page }) => {
  // Se retiene `como_se_entra`, que es lo que dice si hay Google, y se mide el botón
  // antes y después de soltarla. Antes de arreglarlo bajaba 94 px, y quien lo
  // pulsaba justo entonces tocaba el aire (lo cazó Safari en GitHub, 25-sep).
  let soltar: () => void = () => {};
  const retenida = new Promise<void>((listo) => {
    soltar = listo;
  });
  await page.route('**/v1/consultas/como_se_entra', async (ruta) => {
    await retenida;
    await ruta.continue();
  });
  await abrirSinQueSeCaiga(page, APP);

  // Desde la 0200, la primera pantalla acaba en «PIN» y «Contraseña», en la misma fila.
  const pin = page.getByRole('button', { name: 'PIN', exact: true });
  await expect(pin).toBeVisible();
  // Las líneas de la puerta entran subiendo un poco (0175): se mide cuando han terminado de
  // entrar, que lo que se mira es si **llegar Google** lo mueve.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animacion) => animacion.effect?.getTiming().iterations !== Infinity)
        .map((animacion) => animacion.finished.catch(() => undefined)),
    ),
  );
  const antes = await pin.boundingBox();

  soltar();
  await page.waitForResponse('**/v1/consultas/como_se_entra');
  await expect(page.getByRole('button', { name: 'Continuar con Google' })).toBeVisible();
  const despues = await pin.boundingBox();
  expect(despues?.y).toBe(antes?.y);
});
