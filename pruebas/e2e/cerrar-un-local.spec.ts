import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, consultasSueltas, ejecutarEnLaApi, irA } from './en-la-app.ts';
import { LA_PUERTA } from './la-puerta-del-tpv.ts';

/**
 * **Cerrar un local** (0234), en la pantalla y con el Stripe de mentira: los cinco momentos de la maqueta
 * (`docs/maquetas/cerrar-un-local.html`), echarse atrás, ver lo suyo y volver a abrirlo.
 */
const TPV = 'http://localhost:5178/';

/** Las fotos para comparar con la maqueta: solo con `CON_FOTOS_DE_CERRAR=<carpeta>`. */
async function foto(
  page: Page,
  info: TestInfo,
  nombre: string,
  /** Al pasar de ordenador a móvil Ajustes se monta de nuevo, y una ventana abierta se cierra. */
  abrir?: () => Promise<void>,
) {
  const carpeta = process.env['CON_FOTOS_DE_CERRAR'];
  if (carpeta === undefined) return;
  for (const [cual, width, height] of [
    ['pc', 1240, 900],
    ['tablet', 820, 1100],
    ['movil', 390, 844],
  ] as const) {
    if (info.project.name !== 'escritorio') return;
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(350);
    if (abrir !== undefined && !(await page.getByRole('dialog').isVisible())) await abrir();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${carpeta}/${nombre}-${cual}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(350);
  if (abrir !== undefined && !(await page.getByRole('dialog').isVisible())) await abrir();
}

async function hacer(page: Page, comando: string, datos: Record<string, unknown>) {
  const token = await page.evaluate(() => window.localStorage.getItem('estook.sesion'));
  const r = await page.request.post(`${API}/v1/comandos/${comando}`, {
    headers: {
      authorization: `Bearer ${token ?? ''}`,
      'x-idempotencia': `${comando}-${String(Date.now())}-${String(Math.random())}`,
    },
    data: datos,
  });
  expect(r.ok(), await r.text()).toBe(true);
}

/** Nada se sale por la derecha. */
async function cabe(page: Page) {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);
}

const laTarjeta = (page: Page, nombre: string): Locator =>
  page.getByRole('region', { name: nombre, exact: true });

/** Ajustes › Plan y locales › «Tus locales», en su hoja (0272). */
const TUS_LOCALES = 'ajustes/suscripcion#tus-locales';

test('se cierra un restaurante, se echa atrás, se cierra de verdad y se vuelve a abrir', async ({
  page,
  request,
}, info) => {
  test.setTimeout(120_000);
  const correo = `cierra-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Casa Pura');
  await pagarPro(page);
  await sinElAlta(page);
  for (const nombre of ['La Marina', 'El Horno', 'Bar Norte', 'La Terraza']) {
    await hacer(page, 'crear_local', { nombre });
  }
  await recargarSinQueSeCaiga(page);
  await irA(page, TUS_LOCALES);

  // 1 · Dónde se cierra.
  const cuenta = laTarjeta(page, 'Tu plan');
  await expect(cuenta).toContainText('327,75 € + IVA al mes · 5 restaurantes');
  await expect(cuenta).toContainText('327,75 € + IVA al mes');
  const suyos = laTarjeta(page, 'Tus restaurantes');
  await expect(suyos.getByRole('listitem')).toHaveCount(5);
  await cabe(page);
  await foto(page, info, '1-donde');

  // 2 · Antes de cerrarlo: qué pasa, qué día y cuánto se paga después.
  const abrirLaHoja = () => suyos.getByRole('button', { name: 'Cerrar La Terraza' }).click();
  await abrirLaHoja();
  const hoja = page.getByRole('dialog', { name: 'Cerrar La Terraza' });
  await expect(hoja).toContainText(/Hasta el .+, todo sigue igual/);
  await expect(hoja).toContainText('No se borra nada');
  await expect(hoja).toContainText('Ahora, 5 restaurantes');
  await expect(hoja).toContainText('327,75 €');
  await expect(hoja).toContainText('262,20 €');
  await expect(hoja).toContainText('Hoy no se cobra ni se devuelve nada.');
  await foto(page, info, '2-antes', abrirLaHoja);
  await hoja.getByRole('button', { name: 'No', exact: true }).click();
  await expect(hoja).toBeHidden();
  await expect(suyos).not.toContainText('Se cierra el');

  // 3 · Pedido y aún abierto; se echa atrás, y se vuelve a pedir.
  const cerrarla = async () => {
    await abrirLaHoja();
    await hoja.getByRole('button', { name: /^Cerrar La Terraza el / }).click();
    await expect(hoja).toBeHidden();
    await expect(suyos).toContainText(/Se cierra el .+\. Hasta entonces, todo igual/);
    await expect(cuenta).toContainText(
      /Pagado hasta el .+\. Desde el .+, 262,20 € \+ IVA al mes por 4 restaurantes\./,
    );
  };
  await cerrarla();
  await foto(page, info, '3-pedido');
  await suyos.getByRole('button', { name: 'No cerrar La Terraza' }).click();
  await expect(suyos).not.toContainText('Se cierra el');
  await expect(cuenta).toContainText('Se renueva el');
  await cerrarla();

  // 5 · El día que acaba lo pagado: cerrado, y se paga por cuatro.
  const cobro = await request.post(
    `${API}/pruebas/stripe/cobrar?correo=${encodeURIComponent(correo)}`,
  );
  expect(cobro.ok()).toBe(true);
  await recargarSinQueSeCaiga(page);
  await expect(cuenta).toContainText('262,20 € + IVA al mes · 4 restaurantes');
  await expect(suyos.getByRole('listitem')).toHaveCount(4);
  const cerrados = laTarjeta(page, 'Cerrados');
  await expect(cerrados).toContainText(
    'Sus tickets, facturas, fichajes y nóminas siguen guardados',
  );
  await cabe(page);
  await foto(page, info, '5-cerrado');

  // Ver lo suyo: se dice que está cerrado, y se vuelve aquí.
  await cerrados.getByRole('button', { name: 'Ver lo de La Terraza' }).click();
  await expect(page.getByText(/^La Terraza está cerrado desde el/)).toBeInViewport();
  await foto(page, info, '6-lo-suyo');
  await page.getByRole('button', { name: 'Volver a tus restaurantes' }).click();
  await expect(cerrados).toBeVisible();

  // Y volver a abrirlo dice lo que se cobra hoy.
  const abrirLaOtra = () =>
    cerrados.getByRole('button', { name: 'Volver a abrir La Terraza' }).click();
  await abrirLaOtra();
  const abrir = page.getByRole('dialog', { name: 'Volver a abrir La Terraza' });
  await expect(abrir).toContainText(/Hoy se cobran .+ €, IVA incluido/);
  await foto(page, info, '7-volver', abrirLaOtra);
  await abrir.getByRole('button', { name: 'Volver a abrir La Terraza hoy' }).click();
  await expect(abrir).toBeHidden();
  await expect(cuenta).toContainText('327,75 € + IVA al mes · 5 restaurantes');
  await expect(cerrados).toHaveCount(0);
});

test('si queda algo abierto ese día se dice, y si no se puede leer no se cierra a ciegas', async ({
  page,
  request,
}, info) => {
  test.setTimeout(90_000);
  await cuentaNueva(page, request, `queda-${unico(info)}@correo-de-prueba.com`, 'Casa Pura');
  await pagarPro(page);
  await sinElAlta(page);
  await hacer(page, 'crear_local', { nombre: 'La Terraza' });
  // El servidor lo cuenta en sus pruebas: aquí se mira cómo se enseña. Sueltas, porque lo que se pide a
  // la vez viaja junto y la ruta de abajo no lo vería (en Safari pasaba siempre).
  await consultasSueltas(page);
  await page.route('**/v1/consultas/mi_suscripcion*', async (ruta) => {
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.json()) as {
      datos: { restaurantes: { nombre: string; como: string; queda: string | null }[] };
    };
    for (const r of cuerpo.datos.restaurantes) {
      if (r.nombre !== 'La Terraza') continue;
      r.como = 'terminando';
      r.queda = 'Quedan 2 mesas y la Caja 1 sin cerrar';
    }
    await ruta.fulfill({ response: respuesta, json: cuerpo });
  });
  await recargarSinQueSeCaiga(page);
  await irA(page, TUS_LOCALES);
  const suyos = laTarjeta(page, 'Tus restaurantes');
  await expect(suyos).toContainText(
    'Se cierra en cuanto terminéis. Quedan 2 mesas y la Caja 1 sin cerrar',
  );
  await expect(suyos.getByRole('button', { name: 'Entrar en La Terraza' })).toBeVisible();
  await cabe(page);
  await foto(page, info, '4-queda');

  await page.route('**/v1/consultas/que_pasa_al_cerrar*', (ruta) => ruta.abort());
  const abrirLaHoja = () => suyos.getByRole('button', { name: 'Cerrar Casa Pura' }).click();
  await abrirLaHoja();
  const hoja = page.getByRole('dialog', { name: 'Cerrar Casa Pura' });
  await expect(hoja.getByRole('button', { name: 'Volver a probar' })).toBeVisible();
  await expect(hoja.getByRole('button', { name: /^Cerrar Casa Pura el/ })).toHaveCount(0);
  await foto(page, info, '8-error', abrirLaHoja);
});

test('su caja dice que está cerrado y no se desvincula: al volver a abrirlo, sigue como estaba', async ({
  page,
  request,
}, info) => {
  test.setTimeout(120_000);
  const correo = `caja-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Casa Pura');
  await pagarPro(page);
  await sinElAlta(page);
  await hacer(page, 'crear_local', { nombre: 'La Terraza' });
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const { restaurantes } = await consultarEnLaApi<{
    restaurantes: { id: string; nombre: string }[];
  }>(request, token, 'mi_suscripcion');
  const terraza = restaurantes.find((r) => r.nombre === 'La Terraza')?.id ?? '';
  await ejecutarEnLaApi(request, token, 'cerrar_un_local', { local_id: terraza });
  // Con el cierre ya pedido, su caja se vincula y trabaja como siempre.
  const { llave } = await ejecutarEnLaApi<{ llave: string }>(
    request,
    token,
    'vincular_el_primer_aparato',
    { local_id: terraza, funcion: 'caja', nombre: 'Caja 1', cajon_nuevo: 'Cajón 1' },
  );
  const cobro = await request.post(
    `${API}/pruebas/stripe/cobrar?correo=${encodeURIComponent(correo)}`,
  );
  expect(cobro.ok()).toBe(true);

  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, llave);
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText('Este local está cerrado en Estook.')).toBeVisible({
    timeout: 15_000,
  });
  await cabe(page);
  await foto(page, info, '9-la-caja');

  // Vincular el primer aparato cierra la sesión de quien lo hace: se vuelve a entrar.
  const otraVez = (await (
    await request.post(`${API}/v1/comandos/entrar`, {
      headers: { 'x-idempotencia': `entrar-${unico(info)}` },
      data: { correo, contrasena: 'Una frase que recuerdo, 1' },
    })
  ).json()) as { datos: { token: string } };
  await ejecutarEnLaApi(request, otraVez.datos.token, 'volver_a_abrir_un_local', {
    local_id: terraza,
  });
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
});

test('con un solo restaurante no hay nada que cerrar: está «Cancelar la suscripción»', async ({
  page,
  request,
}, info) => {
  await cuentaNueva(page, request, `uno-${unico(info)}@correo-de-prueba.com`, 'Bar Único');
  await pagarPro(page);
  await sinElAlta(page);
  await irA(page, TUS_LOCALES);
  const hoja = page.getByRole('dialog', { name: 'Tus locales' });
  await expect(hoja).toContainText('Bar Único');
  await expect(hoja.getByRole('button', { name: /^Cerrar Bar/ })).toHaveCount(0);
  await expect(hoja).toContainText('Añadir un local');
  await page.keyboard.press('Escape');
  await expect(hoja).toBeHidden();
  await expect(laTarjeta(page, 'Tu plan')).toContainText('1 restaurante');
  await expect(page.getByRole('button', { name: 'Cancelar la suscripción' })).toBeVisible();
});
