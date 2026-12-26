import { expect, test } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { entrarEnLaApp } from './en-la-app.ts';
import { entrarEnElAdmin } from './entrar-en-el-admin.ts';

/**
 * **Estook no usa cookies** (0225): un navegador de verdad entra en la web, en la carta de un bar, en la app,
 * en el TPV y en el admin, y acaba sin ninguna. El código lo vigila `herramientas/sin-cookies.prueba.ts`.
 */
test('ni la web, ni la carta, ni la app, ni el TPV, ni el admin dejan una cookie', async ({
  page,
  context,
}) => {
  for (const url of [
    'http://localhost:5173/',
    'http://localhost:5173/precios/',
    'http://localhost:5175/carta/',
    'http://localhost:5175/factura',
    'http://localhost:5178/',
  ]) {
    await abrirSinQueSeCaiga(page, url);
    expect(await context.cookies(), url).toEqual([]);
  }
  await entrarEnLaApp(page, 'rosa@ejemplo.estook.com');
  expect(await context.cookies(), 'la app, ya dentro').toEqual([]);
  await entrarEnElAdmin(page);
  expect(await context.cookies(), 'el admin, ya dentro').toEqual([]);
});
