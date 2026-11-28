import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';

/**
 * El local en Google, desde la pantalla (M7, entrega 5 · decisión 0040).
 *
 * La API de pruebas lleva **un Google de mentira** —no hay clave, y no sale a
 * internet—, que contesta siempre «Bar Centro». Lo que se prueba es el camino de
 * una persona: buscar el local por su nombre, tocarlo, y ver su ficha guardada con
 * su valoración y lo gastado del tope.
 *
 * **Sin tocar la ubicación del fichaje**: se deja apagado «Medir los fichajes desde
 * su ubicación de Google». Las pruebas de fichar miden metros desde la de Bar
 * Centro, y cambiarla aquí las haría depender del orden.
 */
const APP = 'http://localhost:5174/';
const CLAVE = 'estook en desarrollo';
const ROSA = 'rosa@ejemplo.estook.com';

async function entrar(page: Page, correo: string) {
  await abrirSinQueSeCaiga(page, APP);
  await page.evaluate(() => {
    try {
      window.localStorage.clear();
    } catch {
      /* en navegación privada no se puede, y no pasa nada */
    }
  });
  // Por `abrir.ts`: el Safari de las pruebas se cae a veces por dentro al navegar.
  await abrirSinQueSeCaiga(page, APP);
  await page.getByLabel('Tu correo').fill(correo);
  await page.getByLabel('Tu contraseña').fill(CLAVE);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Entra en Estook' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test('se busca el local en Google, se elige y queda su ficha con lo gastado del tope', async ({
  page,
}) => {
  await entrar(page, ROSA);
  // En su hoja desde las bases firmes (0084).
  await abrirSinQueSeCaiga(page, `${APP}#/ajustes/local#google`);
  await expect(page.getByRole('heading', { level: 2, name: 'Dónde está tu local' })).toBeVisible();

  // O lo busca por primera vez, o ya estaba enlazado (el otro navegador corre a la
  // vez) y se vuelve a buscar: las dos llevan al mismo buscador.
  const buscarPrimero = page.getByRole('button', { name: 'Buscar mi local en Google' });
  const buscarOtraVez = page.getByRole('button', { name: 'No es este: buscarlo' });
  await expect(buscarPrimero.or(buscarOtraVez)).toBeVisible();
  await buscarPrimero.or(buscarOtraVez).click();

  await page.getByLabel('Nombre del local y ciudad').fill('Bar Centro');
  const encontrado = page.getByRole('option', { name: /Bar Centro/ });
  await expect(encontrado).toBeVisible();
  await encontrado.click();

  // **Pregunta antes de usar lo de Google** (la Auditoría 3, M3; Richi, 28-nov), y «Dejar lo mío» no
  // cambia nada del local.
  await expect(
    page.getByText('¿Usar el teléfono, la dirección y la posición de Google?'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Dejar lo mío' }).click();

  await expect(
    page.getByText(/Tu teléfono, tu dirección y tu ubicación siguen como estaban/),
  ).toBeVisible();
  await expect(page.getByText('★ 4,4 · 212 reseñas')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Verlo en Google Maps' })).toBeVisible();
  // Y lo gastado del tope, a la vista: es lo que se pidió cuidar.
  await expect(page.getByText(/Este mes: \d+ de 40 fichas/)).toBeVisible();

  // Traerla otra vez el mismo día no vuelve a pedirla: una vez cada 24 horas.
  await page.getByRole('button', { name: 'Traerlo otra vez de Google' }).click();
  await expect(page.getByText(/Ya se trajo en las últimas 24 horas/)).toBeVisible();
});
