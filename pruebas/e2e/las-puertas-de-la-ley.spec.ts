import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga, vigilarLosErrores } from './abrir.ts';
import { cuentaNueva, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, APP, CLAVE_PROPIA, consultarEnLaApi, ejecutarEnLaApi, tokenDe } from './en-la-app.ts';
import { LA_PUERTA } from './la-puerta-del-tpv.ts';
import { elAdmin, loQueSeSale, unLocalParaVenderOnline } from './una-tienda-online.ts';

/**
 * **Las puertas de la ley** (0275), desde la pantalla:
 *
 *   · la tienda online sin teléfono ni correo dice qué falta, lleva a ponerlo y se abre sola
 *   · un plato sin sus alérgenos no se vende en ella hasta que alguien los pone o dice que no lleva
 *   · la caja, sin la facturación, lo dice antes de abrir, y lleva a acabarla
 *
 * Que lo nieguen también el servidor y la base lo mira `las-puertas-de-la-ley.prueba.ts`.
 */
const TPV = 'http://localhost:5178/';

/** Con CAPTURAS_DE_LAS_PUERTAS=<carpeta> deja una foto de cada paso. */
const foto = async (page: Page, info: TestInfo, paso: string) => {
  const carpeta = process.env['CAPTURAS_DE_LAS_PUERTAS'];
  if (carpeta === undefined) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${carpeta}/${info.project.name}-${paso}.png` });
};

test('la tienda online dice qué falta de quien vende y de cada plato, y se abre al ponerlo', async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  const errores = vigilarLosErrores(page);
  const bar = await unLocalParaVenderOnline(page, info, 'Casa Lola', false);
  const { request } = page;
  await ejecutarEnLaApi(request, bar.token, 'empezar_la_tienda_online', { con: 'todo' });
  const tienda = async () =>
    (await (
      await request.get(`${API}/v1/consultas/la_tienda_online?direccion=${bar.direccion}`)
    ).json()) as {
      datos: {
        ahora: { abierta: boolean; porque: string | null };
        vende: { correo: string | null };
        secciones: { platos: { nombre: string }[] }[];
      };
    };
  const seVenden = async () =>
    (await tienda()).datos.secciones.flatMap((s) => s.platos.map((p) => p.nombre));
  expect((await tienda()).datos.ahora).toMatchObject({
    abierta: false,
    porque: 'sin_quien_vende',
  });
  expect(await seVenden()).toEqual([]);

  // ── Quién vende ──
  await abrirSinQueSeCaiga(page, `${APP}#/carta/carta-online`);
  await page.getByRole('tab', { name: 'Pedidos online' }).click();
  const aviso = page.getByText('Tu tienda no puede abrir todavía');
  await expect(aviso).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Faltan el teléfono y un correo para tus clientes.')).toBeVisible();
  expect(await loQueSeSale(page)).toEqual([]);
  await foto(page, info, '1-falta-quien-vende');
  await page.getByRole('button', { name: 'Ponerlo', exact: true }).click();
  const datos = page.getByRole('dialog');
  await datos.getByLabel('Teléfono').fill('944 000 001');
  await datos.getByLabel('Correo para tus clientes').fill('hola@casa-lola.example');
  expect(await loQueSeSale(page)).toEqual([]);
  await foto(page, info, '2-los-datos');
  await datos.getByRole('button', { name: 'Guardar' }).filter({ visible: true }).click();
  await expect.poll(async () => (await tienda()).datos.vende.correo).toBe('hola@casa-lola.example');

  // ── Los alérgenos ──
  await abrirSinQueSeCaiga(page, `${APP}#/carta/carta-online`);
  await page.getByRole('tab', { name: 'Pedidos online' }).click();
  const lista = page.getByRole('region', { name: 'Lo que vendes online' });
  await expect(lista.getByRole('link', { name: 'Faltan sus alérgenos' })).toHaveCount(3, {
    timeout: 20_000,
  });
  await expect(aviso).toHaveCount(0);
  expect(await loQueSeSale(page)).toEqual([]);
  await foto(page, info, '3-faltan-alergenos');
  await lista
    .getByRole('group', { name: 'Hamburguesas' })
    .getByRole('link', { name: 'Faltan sus alérgenos' })
    .click();
  const plato = page.getByRole('dialog', { name: 'Hamburguesa' });
  const ninguno = plato.getByRole('checkbox', { name: 'No lleva ninguno de los catorce' });
  // Se abre ya por los alérgenos: no hay que buscarlos.
  await expect(plato.getByText('Alérgenos, picante y más')).toBeInViewport();
  await ninguno.click();
  await expect(ninguno).toHaveAttribute('aria-checked', 'true');
  // Poner uno lo quita: las dos cosas a la vez no pueden ser.
  const gluten = plato.getByRole('checkbox', { name: /gluten/ });
  await gluten.click();
  await expect(ninguno).toHaveCount(0);
  await gluten.click();
  await expect(ninguno).toHaveAttribute('aria-checked', 'false');
  await ninguno.click();
  await foto(page, info, '4-no-lleva-ninguno');
  await plato.getByRole('button', { name: 'Guardar' }).click();
  await expect(plato.getByText('Guardado')).toBeVisible();
  await bar.laCajaDaSenales();
  await expect.poll(seVenden).toEqual(['Hamburguesa']);
  expect((await tienda()).datos.ahora.abierta).toBe(true);
  expect(errores()).toEqual([]);
});

test('la caja, sin la facturación, lo dice antes de abrir y lleva a acabarla', async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  test.skip(info.project.name !== 'escritorio', 'La caja no es un móvil');
  const { request } = page;
  const correo = `puertas-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar Nuevo');
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const { organizacion } = await consultarEnLaApi<{ organizacion: { id: string } }>(
    request,
    token,
    'quien_soy',
  );
  const admin = await elAdmin(request, info);
  await ejecutarEnLaApi(request, admin, 'admin_de_la_casa', {
    organizacion_id: organizacion.id,
    de_la_casa: true,
    motivo: 'La prueba de las puertas',
  });
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /¿Cómo te llamas\?|¿Qué tipo de local tienes\?|¿Dónde está tu local\?/,
    { timeout: 20_000 },
  );
  await sinElAlta(page);
  const yo = await consultarEnLaApi<{ local: { id: string } }>(request, token, 'quien_soy');
  const { llave, tuPinNuevo: pin } = await ejecutarEnLaApi<{ llave: string; tuPinNuevo: string }>(
    request,
    token,
    'vincular_el_primer_aparato',
    { local_id: yo.local.id, funcion: 'caja', nombre: 'Caja 1', cajon_nuevo: 'Cajón 1' },
  );
  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, llave);
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Abrir caja', exact: true }).click();
  await page.keyboard.type(pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click();

  await expect(
    page.getByRole('heading', { name: 'Antes de abrir, acaba tu facturación' }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/^Faltan los datos de tu empresa\./)).toBeVisible();
  await expect(page.getByRole('heading', { name: '¿Con cuánto empiezas?' })).toHaveCount(0);
  await foto(page, info, '5-la-caja');
  await page.getByRole('button', { name: 'Ir a Facturación' }).click();
  await expect(page).toHaveURL(/ajustes\/facturacion/);

  // Con la empresa y sus series, la caja se abre como siempre.
  await ejecutarEnLaApi(request, admin, 'admin_poner_la_empresa_de_pruebas', {
    local_id: yo.local.id,
  });
  await ejecutarEnLaApi(request, await tokenDe(request, correo, CLAVE_PROPIA), 'poner_las_series', {
    ticket: 'T-NU',
    factura: 'F-NU',
    rectificativa: 'R-NU',
    otro_programa: false,
  });
  await recargarSinQueSeCaiga(page);
  await page.getByRole('button', { name: 'Abrir caja', exact: true }).click();
  await expect(page.getByRole('heading', { name: '¿Con cuánto empiezas?' })).toBeVisible({
    timeout: 15_000,
  });
});
