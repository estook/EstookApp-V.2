import { expect, test } from '@playwright/test';
import {
  consultarEnLaApi,
  ejecutarEnLaApi,
  entrarEnLaApp,
  irA,
  CLAVE_PROPIA,
  tokenDe,
  tokenDeAlguienNuevo,
} from './en-la-app.ts';

/**
 * **Cerrar Estook en los aparatos de alguien** (0226): ha perdido el móvil con Estook abierto. Pregunta
 * antes, se cierra de verdad y ofrece un PIN nuevo; a uno mismo no le sale. Con alguien recién
 * invitado, para no cerrarle la sesión a quien usan las demás pruebas.
 */
const ROSA = 'rosa@ejemplo.estook.com';

test('se cierra en sus aparatos, sin echarle del equipo', async ({ page, request }) => {
  const rosa = await tokenDe(request, ROSA);
  const yo = await consultarEnLaApi<{ organizacion: { id: string }; local: { id: string } }>(
    request,
    rosa,
    'quien_soy',
  );
  const suya = String(Math.random()).slice(2, 8);
  const nombre = `Olga ${suya}`;
  const correo = `olga-${String(Date.now())}-${suya}@ejemplo.estook.com`;
  await ejecutarEnLaApi(request, rosa, 'invitar_persona', {
    correo,
    nombre,
    rol: 'camarero',
    organizacion_id: yo.organizacion.id,
    local_id: yo.local.id,
  });
  const suMovil = await tokenDeAlguienNuevo(request, correo);
  await consultarEnLaApi(request, suMovil, 'quien_soy');

  await entrarEnLaApp(page, ROSA);
  await irA(page, 'equipo/personas');
  const fila = page.getByRole('listitem').filter({ hasText: nombre }).first();
  await fila.getByRole('button', { name: 'Acceso' }).click();

  const hoja = page.getByRole('dialog');
  await hoja.getByRole('button', { name: 'Cerrar Estook en sus aparatos' }).click();
  await expect(hoja.getByText(`¿Cerrar Estook en los aparatos de ${nombre}?`)).toBeVisible();
  // «Mejor no» vuelve y no cierra nada.
  await hoja.getByRole('button', { name: 'Mejor no' }).click();
  await consultarEnLaApi(request, suMovil, 'quien_soy');
  await hoja.getByRole('button', { name: 'Cerrar Estook en sus aparatos' }).click();
  // Nada se sale de su sitio.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await hoja.getByRole('button', { name: 'Sí, cerrarlo' }).click();

  // En la misma ventana, como en su maqueta.
  await expect(hoja.getByText('Cerrado en sus aparatos')).toBeVisible();
  await expect(hoja.getByRole('button', { name: 'Darle un PIN nuevo' })).toBeVisible();
  await expect(consultarEnLaApi(request, suMovil, 'quien_soy')).rejects.toThrow('sin_sesion');

  // Sigue en el equipo, y vuelve a entrar.
  await hoja.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
  await expect(fila).toBeVisible();
  await consultarEnLaApi(request, await tokenDe(request, correo, CLAVE_PROPIA), 'quien_soy');
});

test('a uno mismo no le sale', async ({ page }) => {
  await entrarEnLaApp(page, ROSA);
  await irA(page, 'equipo/personas');
  await page
    .getByRole('listitem')
    .filter({ hasText: 'Rosa' })
    .first()
    .getByRole('button', { name: 'Acceso' })
    .click();
  await expect(page.getByRole('button', { name: 'Darle un PIN nuevo' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cerrar Estook en sus aparatos' })).toHaveCount(0);
});
