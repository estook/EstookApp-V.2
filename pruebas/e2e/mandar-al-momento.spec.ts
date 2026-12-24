import {
  expect,
  test,
  type APIRequestContext,
  type Page,
  type Route,
  type TestInfo,
} from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, desdeOtroSitio, ejecutarEnLaApi } from './en-la-app.ts';
import { LA_PUERTA, tocarEnElTpv, verLasMesas } from './la-puerta-del-tpv.ts';

/**
 * **«Mandar a cocina» y «Marchar», al momento** (0215), con el internet de un restaurante de verdad:
 *
 *   · **lento**: se toca y se sigue; la mesa dice «Enviando», otra mesa no espera, y cobrar esa sí
 *   · **la respuesta que no llega**: se repite, y la cocina lo tiene una vez; tocar dos veces, también
 *   · **la app recargada a medias**: el envío sigue
 *   · **sin internet a medias**, pasa a lo guardado y sube una vez; **bloquear** no lo corta
 *   · **un «no» de Estook**: el aviso con su mesa, desde otra pantalla, y los platos otra vez apuntados
 */
const TPV = 'http://localhost:5178/';

interface ElBar {
  readonly pin: string;
  readonly enOtroAparato: string;
  readonly laMesa: (cuentaId: string) => Promise<{
    platos: { nombre: string; cantidad: number; estado: string }[];
    pases: { numero: number; marchadoEn: string | null }[];
  }>;
}

async function unBarConDosMesas(
  page: Page,
  request: APIRequestContext,
  info: TestInfo,
  que: string,
): Promise<ElBar> {
  await cuentaNueva(page, request, `${que}-${unico(info)}@correo-de-prueba.com`, 'Bar Momento');
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
    request,
    token,
    'crear_seccion',
    { nombre: 'Entrantes' },
  );
  await ejecutarEnLaApi(request, token, 'crear_platos', {
    seccion_id: seccionId,
    platos: [
      { nombre: 'Croquetas', precio_centimos: 900 },
      { nombre: 'Ensalada', precio_centimos: 700 },
    ],
  });
  const yo = await consultarEnLaApi<{ local: { id: string } }>(request, token, 'quien_soy');
  const { llave, tuPinNuevo: pin } = await ejecutarEnLaApi<{ llave: string; tuPinNuevo: string }>(
    request,
    token,
    'vincular_el_primer_aparato',
    { local_id: yo.local.id, funcion: 'caja', nombre: 'Caja 1', cajon_nuevo: 'Cajón 1' },
  );
  const entrar = async (conLlave: string) => {
    const respuesta = await request.post(`${API}/v1/comandos/entrar_con_pin`, {
      headers: { 'x-idempotencia': crypto.randomUUID() },
      data: { llave: conLlave, pin },
    });
    const dentro = (await respuesta.json()) as { datos: { turno: string } };
    return `tpv.${dentro.datos.turno}.${conLlave}`;
  };
  const enLaCaja = await entrar(llave);
  const { zonaId } = await ejecutarEnLaApi<{ zonaId: string }>(
    request,
    enLaCaja,
    'crear_zona_de_sala',
    { nombre: 'Salón' },
  );
  for (const x of [60, 300]) {
    await ejecutarEnLaApi(request, enLaCaja, 'crear_mesa', { zona_id: zonaId, x, y: 60 });
  }
  // El otro camarero, en su aparato: entrar en este echaría a quien está.
  const { codigo } = await ejecutarEnLaApi<{ codigo: string }>(
    request,
    enLaCaja,
    'sacar_codigo_para_vincular',
    { funcion: 'comandero', nombre: 'Otro' },
  );
  const vinculado = (await (
    await request.post(`${API}/v1/comandos/vincular_con_codigo`, {
      headers: {
        'x-idempotencia': crypto.randomUUID(),
        // Cada vuelta, desde otro sitio: veinte por hora desde uno (Anexo 11.3) no dan para todas aquí.
        'x-forwarded-for': desdeOtroSitio(),
      },
      data: { codigo },
    })
  ).json()) as { datos: { llave: string } };

  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, llave);
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await page.keyboard.type(pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click();
  await verLasMesas(page);
  // En un comandero no se entra sin fichar (0115): se ficha en la caja, con el de la pantalla ya dentro.
  await request.post(`${API}/v1/comandos/fichar_en_la_caja`, {
    headers: { 'x-idempotencia': crypto.randomUUID() },
    data: { llave, pin, que: 'entrada' },
  });
  const enOtroAparato = await entrar(vinculado.datos.llave);
  return {
    pin,
    enOtroAparato,
    laMesa: (cuentaId) =>
      consultarEnLaApi(request, enOtroAparato, 'la_mesa', { cuenta_id: cuentaId }),
  };
}

/** Abre la mesa por pases y apunta una de croquetas en P1 y otra en P2. */
async function abrirYApuntar(page: Page, numero: number): Promise<string> {
  await page.getByRole('button', { name: new RegExp(`^Mesa ${String(numero)}: Libre`) }).click();
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await page.getByRole('button', { name: /^Por pases/ }).click();
  await page.getByRole('button', { name: 'Entrantes', exact: true }).click({ timeout: 15_000 });
  await page.getByRole('button', { name: /^Croquetas, 9,00 €/ }).click();
  await page.getByRole('radio', { name: 'P2', exact: true }).click();
  await page.getByRole('button', { name: /^Croquetas, 9,00 €/ }).click();
  const cuentaId = /mesa\/([0-9a-f-]{36})/.exec(page.url())?.[1] ?? '';
  expect(cuentaId).not.toBe('');
  return cuentaId;
}

const elMandar = (page: Page) => page.getByRole('button', { name: /^Mandar \d/ });

/** Lo que hace con cada `mandar_a_cocina` y cada `marchar` que sale de la pantalla. */
async function enElCamino(
  page: Page,
  hacer: (ruta: Route) => Promise<void>,
): Promise<() => Promise<void>> {
  const donde = /\/v1\/comandos\/(mandar_a_cocina|marchar)(\?|$)/;
  const como = (ruta: Route) =>
    ruta.request().method() === 'OPTIONS' ? ruta.fallback() : hacer(ruta);
  await page.route(donde, como);
  return () => page.unroute(donde, como);
}

test('con internet lento se toca y se sigue: «Enviando», la otra mesa no espera y cobrar sí', async ({
  page,
  request,
}, info) => {
  test.slow();
  const bar = await unBarConDosMesas(page, request, info, 'lento');
  const primera = await abrirYApuntar(page, 1);
  let abrir: () => void = () => undefined;
  const barrera = new Promise<void>((r) => {
    abrir = r;
  });
  const soltar = await enElCamino(page, async (ruta) => {
    if ((ruta.request().postData() ?? '').includes(primera)) await barrera;
    await ruta.continue();
  });

  // **Se toca y se sigue**: el botón deja de estar al momento, sin esperar a nadie.
  await elMandar(page).click();
  await expect(elMandar(page)).toHaveCount(0);
  await expect(page.getByRole('status').getByText('Enviando a la cocina…')).toBeVisible();
  await expect(page.getByText(/^Mandado/)).toHaveCount(0);

  // En el plano, la mesa lo dice; y la 2 se abre, se manda y llega sin esperar a la 1.
  await page.getByRole('button', { name: 'Volver al plano' }).first().click();
  await expect(page.getByRole('button', { name: /^Mesa 1: Enviando/ })).toBeVisible();
  await abrirYApuntar(page, 2);
  await elMandar(page).click();
  await expect(page.getByRole('status').getByText(/^Mandado: a cocina 2/)).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole('button', { name: 'Volver al plano' }).first().click();
  await expect(page.getByRole('button', { name: /^Mesa 1: Enviando/ })).toBeVisible();
  expect((await bar.laMesa(primera)).platos).toHaveLength(0);

  // Cobrarla espera a que llegue: si no, lo último no entraría en la cuenta.
  await page.getByRole('button', { name: /^Mesa 1: Enviando/ }).click();
  await page.getByRole('button', { name: 'Pedir', exact: true }).click();
  await expect(
    page
      .getByText('Enviando', { exact: true })
      .or(page.getByRole('button', { name: /^Ver el pedido/ }))
      .first(),
  ).toBeVisible();
  await page
    .getByRole('button', { name: /^Cobrar/ })
    .locator('visible=true')
    .first()
    .click();
  await expect(page.getByText(/^Lo último de esta mesa va de camino/)).toBeVisible();
  abrir();
  await expect(page.getByText(/^Lo último de esta mesa va de camino/)).toHaveCount(0, {
    timeout: 15_000,
  });
  await expect(page.getByText('18,00 €').locator('visible=true').first()).toBeVisible({
    timeout: 15_000,
  });
  await soltar();
  expect((await bar.laMesa(primera)).platos.map((p) => p.estado)).not.toContain('sin_mandar');
});

test('nada llega dos veces ni se pierde: la respuesta que no llega, el doble toque, la recarga y un «no»', async ({
  page,
  request,
}, info) => {
  test.slow();
  const bar = await unBarConDosMesas(page, request, info, 'corte');
  const cuentaId = await abrirYApuntar(page, 1);

  // ── Llega a Estook y la respuesta se pierde; y se toca dos veces ──
  const claves: string[] = [];
  let dejar = await enElCamino(page, async (ruta) => {
    claves.push(ruta.request().headers()['x-idempotencia'] ?? '');
    if (claves.length > 1) return ruta.continue();
    await ruta.fetch();
    return ruta.abort();
  });
  await elMandar(page).dblclick();
  // El segundo toque cae donde ahora pone «Cobrar»: no cobra ni abre la caja.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    page.getByRole('status').getByText(/^Mandado: a cocina 2 · sale P1, P2 espera/),
  ).toBeVisible({ timeout: 15_000 });
  expect(claves).toHaveLength(2);
  expect(new Set(claves).size).toBe(1);
  let mesa = await bar.laMesa(cuentaId);
  expect(mesa.platos).toHaveLength(2);
  await dejar();

  // ── Se marcha P2 y la app se recarga antes de que conteste ──
  const colgadas: Route[] = [];
  dejar = await enElCamino(page, (ruta) => {
    colgadas.push(ruta);
    return Promise.resolve();
  });
  if ((page.viewportSize()?.width ?? 0) < 1024) {
    await page.getByRole('button', { name: /^Ver el pedido/ }).click();
  }
  await page.getByRole('button', { name: 'Marchar ya P2' }).click();
  await page.getByRole('button', { name: 'Marchar P2', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'P2', exact: true }).getByText('Enviando'),
  ).toBeVisible();
  expect((await bar.laMesa(cuentaId)).pases.find((p) => p.numero === 2)?.marchadoEn).toBeNull();
  await expect.poll(() => colgadas.length).toBe(1);
  await dejar();
  await recargarSinQueSeCaiga(page);
  await expect
    .poll(async () => (await bar.laMesa(cuentaId)).pases.find((p) => p.numero === 2)?.marchadoEn, {
      timeout: 20_000,
    })
    .toEqual(expect.any(String));
  await expect
    .poll(() => page.evaluate(() => window.localStorage.getItem('estook.tpv.envios')))
    .toBeNull();

  // ── Otro camarero marcha lo mismo a la vez: no es un fallo ──
  const repetido = await request.post(`${API}/v1/comandos/marchar`, {
    headers: {
      'x-idempotencia': crypto.randomUUID(),
      authorization: `Bearer ${bar.enOtroAparato}`,
    },
    data: { cuenta_id: cuentaId, pase: 2 },
  });
  expect(((await repetido.json()) as { error: { detalle: unknown } }).error.detalle).toMatchObject({
    yaMarchado: true,
  });

  // ── Un «no», con el camarero ya en otra pantalla ──
  dejar = await enElCamino(page, async (ruta) => {
    await new Promise((r) => setTimeout(r, 1_500));
    await ruta.fulfill({
      status: 409,
      headers: { 'access-control-allow-origin': '*' },
      json: {
        error: {
          codigo: 'ya_hecho',
          quePasa: 'Eso ya está hecho.',
          queSePuedeHacer: 'Vuelve a mirar.',
          boton: null,
          detalle: { porque: 'La ensalada se ha agotado.' },
        },
      },
    });
  });
  await page
    .getByRole('button', { name: /^Ensalada, 7,00 €/ })
    .or(page.getByRole('button', { name: 'Entrantes', exact: true }))
    .first()
    .click();
  if ((await elMandar(page).count()) === 0) {
    await page.getByRole('button', { name: /^Ensalada, 7,00 €/ }).click();
  }
  await elMandar(page).click();
  await page.getByRole('button', { name: 'Volver al plano' }).first().click();
  const aviso = page.getByRole('status').filter({ hasText: 'Mesa 1: no ha llegado a la cocina' });
  await expect(aviso).toBeVisible({ timeout: 15_000 });
  await expect(aviso).toContainText('La ensalada se ha agotado. Sin mandar: 1 Ensalada.');
  await dejar();

  // «Ver» lleva a su mesa, con la ensalada otra vez sin mandar; mandarla quita el aviso.
  await aviso.getByRole('button', { name: 'Ver' }).click();
  await expect(elMandar(page)).toBeVisible({ timeout: 15_000 });
  await elMandar(page).click();
  await expect(page.getByRole('status').getByText(/^Mandado: a cocina 1/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('Mesa 1: no ha llegado a la cocina')).toHaveCount(0);
  mesa = await bar.laMesa(cuentaId);
  expect(mesa.platos.map((p) => p.nombre).sort()).toEqual(['Croquetas', 'Croquetas', 'Ensalada']);
});

test('se va internet a medias o se bloquea la pantalla: el envío sigue y llega una vez', async ({
  page,
  request,
}, info) => {
  test.slow();
  const bar = await unBarConDosMesas(page, request, info, 'bloqueo');

  // ── Se bloquea con el envío de camino: el turno se cierra detrás de él, no delante ──
  const primera = await abrirYApuntar(page, 1);
  let dejar = await enElCamino(page, async (ruta) => {
    await new Promise((r) => setTimeout(r, 2_000));
    await ruta.continue();
  });
  await elMandar(page).click();
  await page.getByRole('button', { name: 'Volver al plano' }).first().click();
  await tocarEnElTpv(page, /: bloquear$/);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await page.keyboard.type(bar.pin);
  await expect(page.getByRole('button', { name: /^Mesa 1: P1/ })).toBeVisible({ timeout: 20_000 });
  expect((await bar.laMesa(primera)).platos.map((p) => p.estado)).not.toContain('sin_mandar');
  await dejar();

  // ── Se va internet con el envío a medias: pasa a lo guardado en el aparato, y sube una vez ──
  const segunda = await abrirYApuntar(page, 2);
  dejar = await enElCamino(page, async (ruta) => {
    await page.context().setOffline(true);
    await ruta.abort();
  });
  await elMandar(page).click();
  await expect(
    page
      .getByText('Guardado en este aparato: la cocina lo recibe al volver internet')
      .locator('visible=true'),
  ).toBeVisible({ timeout: 20_000 });
  await dejar();
  await page.context().setOffline(false);
  await expect
    .poll(async () => (await bar.laMesa(segunda)).platos.map((p) => p.estado), { timeout: 45_000 })
    .toHaveLength(2);
  await expect
    .poll(async () => (await bar.laMesa(segunda)).platos.map((p) => p.estado), { timeout: 20_000 })
    .not.toContain('sin_mandar');
});
