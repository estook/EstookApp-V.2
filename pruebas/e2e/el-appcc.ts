import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { cuentaNueva, pagarEsencial, pagarGestion, pagarPro, sinElAlta } from './cuenta-nueva.ts';
import { ejecutarEnLaApi } from './en-la-app.ts';

/** Lo que comparten las pruebas del APPCC: un local propio, configurarlo y mirar que nada se sale. */
const FOTOS = process.env['FOTOS_DEL_APPCC'];
const TEMA = process.env['TEMA_DEL_APPCC'];

/** El ordenador de la prueba y lo que hay en la calle: del móvil más estrecho a la tablet de pie. */
const ANCHOS = [320, 360, 390, 768] as const;

const loQueSeSale = (page: Page) =>
  page.evaluate(() => {
    const raiz = document.documentElement;
    const cortados = Array.from(
      document.querySelectorAll('main button, dialog[open] button, h1, h2'),
    )
      // Un botón que es solo un dibujo no corta nada: lo suyo de más es dónde se puede tocar.
      .filter((b) => b.scrollWidth > b.clientWidth + 1 && b.textContent.trim() !== '')
      .map((b) => b.textContent);
    return [...(raiz.scrollWidth > raiz.clientWidth ? ['la página'] : []), ...cortados];
  });

/** Cada pantalla, medida en todos los anchos: nada se sale a lo ancho ni se corta dentro de su botón o su título. */
export async function mirar(page: Page, nombre: string) {
  const suya = page.viewportSize();
  if (FOTOS !== undefined && TEMA !== undefined) {
    await page.evaluate((t) => {
      document.documentElement.setAttribute('data-tema', t);
    }, TEMA);
  }
  for (const ancho of [...ANCHOS, null]) {
    if (suya === null && ancho !== null) continue;
    if (suya !== null) {
      await page.setViewportSize(
        ancho === null ? suya : { width: ancho, height: ancho === 768 ? 1024 : 780 },
      );
    }
    if (FOTOS !== undefined) {
      await page.waitForTimeout(250);
      const cual = `${nombre}-${TEMA ?? ''}${String(ancho ?? suya?.width ?? 0)}`;
      await page.screenshot({ path: `${FOTOS}/${cual}.png` });
    }
    await expect
      .poll(() => loQueSeSale(page), {
        message: `lo que se sale en «${nombre}», a ${String(ancho ?? suya?.width)} de ancho`,
        timeout: 2_000,
      })
      .toEqual([]);
  }
}

const elToken = (page: Page) =>
  page.evaluate(() => window.localStorage.getItem('estook.sesion') ?? '');

/** El local, en Valencia: su guía oficial admite no apuntar las temperaturas (lo investigado, G3). */
export async function unLocalPropio(
  page: Page,
  request: APIRequestContext,
  sufijo: string,
  plan: 'gestion' | 'esencial' | 'pro',
) {
  await cuentaNueva(page, request, `appcc-${sufijo}@ejemplo.estook.com`, 'Bar Norte');
  await { gestion: pagarGestion, esencial: pagarEsencial, pro: pagarPro }[plan](page);
  await sinElAlta(page);
  const token = await elToken(page);
  await ejecutarEnLaApi(request, token, 'guardar_donde_esta', {
    nombre: 'Bar Norte',
    direccion: 'Calle Mayor, 1',
    codigo_postal: '46001',
    poblacion: 'Valencia',
    provincia: 'Valencia',
    telefono: null,
  });
  await ejecutarEnLaApi(request, token, 'ya_he_visto_el_recorrido', {}).catch(() => undefined);
  return token;
}

export const boton = (page: Page, nombre: string | RegExp) =>
  page.getByRole('button', {
    name: nombre,
    ...(typeof nombre === 'string' ? { exact: true } : {}),
  });

/** Los cinco pasos, con lo que propone Estook. */
export async function configurar(
  page: Page,
  {
    friendo = false,
    completo = false,
  }: {
    readonly friendo?: boolean;
    /** Con las temperaturas apuntadas. */
    readonly completo?: boolean;
  } = {},
) {
  await boton(page, 'Revisar y empezar').click();
  await expect(page.getByRole('heading', { name: '¿Qué se hace en el local?' })).toBeVisible();
  if (friendo) await page.getByRole('checkbox', { name: /^Freír/ }).click();
  await mirar(page, '12-1-que-se-hace');
  await boton(page, 'Seguir').click();
  await expect(page.getByRole('heading', { name: 'Neveras y congeladores' })).toBeVisible();
  await mirar(page, '12-2-neveras');
  await boton(page, 'Seguir').click();
  await expect(page.getByRole('heading', { name: 'Zonas de limpieza' })).toBeVisible();
  await mirar(page, '12-3-limpieza');
  await boton(page, 'Seguir').click();
  await expect(page.getByRole('heading', { name: 'Cómo llevar el control' })).toBeVisible();
  await mirar(page, '12-4-forma');
  if (completo) await page.getByRole('radio', { name: /^Completo/ }).click();
  await boton(page, completo ? 'Usar el Completo' : 'Usar el Sencillo').click();
  await expect(page.getByRole('heading', { name: 'Quién se encarga' })).toBeVisible();
  await mirar(page, '12-5-quien');
  await boton(page, 'Aprobar y empezar').click();
  await expect(page.getByRole('heading', { name: 'Toca abrir la cocina' })).toBeVisible();
}

export const teclear = async (page: Page, numero: string) => {
  for (const cifra of numero) await boton(page, cifra).click();
};
