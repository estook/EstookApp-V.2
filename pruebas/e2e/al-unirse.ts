import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { ejecutarEnLaApi } from './en-la-app.ts';

/**
 * La primera vez que alguien del equipo entra (0278), «Aceptar y entrar». Las personas de las semillas ya lo han
 * hecho; a quien se invita en una prueba le sale, como en la vida.
 */
export async function aceptarAlEntrar(page: Page): Promise<void> {
  const boton = page.getByRole('button', { name: 'Aceptar y entrar' });
  // Se guarda por detrás: se espera, para que la prueba no cambie de página antes.
  await Promise.all([
    page.waitForResponse((r) => r.url().includes('aceptar_las_condiciones') && r.ok()),
    boton.click({ timeout: 15_000 }),
  ]);
  await expect(boton).toHaveCount(0);
}

/** Lo mismo, sin pasar por la pantalla. */
export async function yaHaAceptado(peticion: APIRequestContext, token: string): Promise<void> {
  await ejecutarEnLaApi(peticion, token, 'aceptar_las_condiciones', { por: 'mi' });
}
