import { expect, test, type Page } from '@playwright/test';
import { consultasSueltas, ejecutarEnLaApi, entrarEnLaApp, irA, tokenDe } from './en-la-app.ts';

/**
 * **El Almacén con trescientos productos dibuja solo los que se ven** (0225): en una tablet floja, pintarlos
 * todos de golpe tardaba 1,2 segundos. Se ve igual y se recorre igual.
 */
const CUANTOS = 300;
const nombre = (n: number) => `Género ${String(n).padStart(3, '0')}`;

async function conMuchosProductos(page: Page): Promise<void> {
  await consultasSueltas(page);
  let molde: Record<string, unknown> | undefined;
  await page.route('**/consultas/mis_productos**', async (ruta) => {
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.json()) as {
      datos: { productos: Record<string, unknown>[] } & Record<string, unknown>;
    };
    // Buscando «Género» no sale el molde: se guarda el de la primera vez.
    molde ??= cuerpo.datos.productos[0];
    const busca = new URL(ruta.request().url()).searchParams.get('texto') ?? '';
    cuerpo.datos.productos = Array.from({ length: CUANTOS }, (_, i) => ({
      ...molde,
      id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
      nombre: nombre(i + 1),
    })).filter((p) => p.nombre.toLowerCase().includes(busca.toLowerCase()));
    cuerpo.datos['cuantosHay'] = CUANTOS;
    cuerpo.datos['cuantosCumplen'] = cuerpo.datos.productos.length;
    cuerpo.datos['hayMas'] = false;
    await ruta.fulfill({ response: respuesta, json: cuerpo });
  });
}

test('se dibujan los que se ven, se llega al último y buscar encuentra cualquiera', async ({
  page,
  request,
}) => {
  // Uno de verdad, del que salen los trescientos: así tienen la forma que da la API.
  await ejecutarEnLaApi(
    request,
    await tokenDe(request, 'rosa@ejemplo.estook.com'),
    'crear_producto',
    {
      nombre: `Molde ${String(Date.now())}`,
      formato: 'Kilo',
      factor: 1000,
      unidad_de_uso: 'g',
      precio_centimos: 1200,
      cantidad_inicial: 5000,
    },
  );
  await entrarEnLaApp(page, 'rosa@ejemplo.estook.com');
  await conMuchosProductos(page);
  await irA(page, 'almacen/productos');
  const el = (n: number) => page.getByText(nombre(n), { exact: true }).filter({ visible: true });
  await expect(el(1)).toBeVisible({ timeout: 15_000 });

  const dibujados = async () => {
    const filas = await page.locator('tbody tr, [role="listitem"]').allTextContents();
    return new Set(filas.flatMap((f) => /Género \d+/.exec(f) ?? [])).size;
  };
  await expect.poll(dibujados).toBeLessThan(120);
  // El hueco de los que no se dibujan está: la página mide lo que miden todos.
  const alto = () => page.evaluate(() => document.documentElement.scrollHeight);
  expect(await alto()).toBeGreaterThan(CUANTOS * 40);

  for (let vez = 0; vez < 60 && !(await el(CUANTOS).isVisible()); vez += 1) {
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await page.waitForTimeout(100);
  }
  await expect(el(CUANTOS)).toBeInViewport();
  expect(await dibujados()).toBeLessThan(120);

  // Y de vuelta arriba, los primeros otra vez, sin huecos en blanco.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await expect(el(1)).toBeInViewport();

  await page.getByRole('searchbox').or(page.getByPlaceholder(/Busca/)).first().fill('Género 27');
  await expect(el(270)).toBeVisible();
  await expect(el(1)).toHaveCount(0);
});
