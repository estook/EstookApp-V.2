import { expect, test, type Page } from '@playwright/test';
import { consultasSueltas, entrarEnLaApp, irA } from './en-la-app.ts';

/**
 * **El Almacén con trescientos productos dibuja solo los que se ven** (0225): en una tablet floja, pintarlos
 * todos de golpe tardaba 1,2 segundos. Se ve igual y se recorre igual.
 */
const CUANTOS = 300;
const nombre = (n: number) => `Género ${String(n).padStart(3, '0')}`;

async function conMuchosProductos(page: Page): Promise<void> {
  await consultasSueltas(page);
  await page.route('**/consultas/mis_productos**', async (ruta) => {
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.json()) as { datos: { productos: Record<string, unknown>[] } };
    const [uno] = cuerpo.datos.productos;
    const busca = new URL(ruta.request().url()).searchParams.get('buscar') ?? '';
    cuerpo.datos.productos = Array.from({ length: CUANTOS }, (_, i) => ({
      ...uno,
      id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
      nombre: nombre(i + 1),
    })).filter((p) => p.nombre.toLowerCase().includes(busca.toLowerCase()));
    await ruta.fulfill({ response: respuesta, json: cuerpo });
  });
}

test('se dibujan los que se ven, se llega al último y buscar encuentra cualquiera', async ({
  page,
}) => {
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
