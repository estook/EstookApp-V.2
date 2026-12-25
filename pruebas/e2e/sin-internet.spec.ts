import { expect, test, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, desdeOtroSitio, ejecutarEnLaApi } from './en-la-app.ts';
import { LA_PUERTA, tocarEnElTpv, verLasMesas } from './la-puerta-del-tpv.ts';

/**
 * **T5 · 2 · 1 · Cada aparato aguanta solo** (decisión 0122), con el navegador sin red de
 * verdad, como el «terminado cuando» con el iPhone en modo avión:
 *
 *   · con internet, la caja lee la sala y la carta, y quien entra queda apuntado
 *   · **sin internet** se abre la mesa 1, se piden dos croquetas y se manda: sale «guardado
 *     aquí», la franja dice cuántas cosas faltan y «Ver» las enseña
 *   · se bloquea y **se vuelve a entrar sin internet** con el mismo PIN
 *   · vuelve internet: «Conexión recuperada · 3 cosas subidas, ninguna repetida», y en Estook
 *     la mesa tiene las croquetas **una vez**, mandadas
 */
const TPV = 'http://localhost:5178/';

/** Un bar con la mesa 1 y croquetas a 9 €, y su caja con internet y con todo leído. */
async function unBarConLaCajaAbierta(
  page: Page,
  request: APIRequestContext,
  info: TestInfo,
  quien: string,
) {
  await cuentaNueva(page, request, `${quien}-${unico(info)}@correo-de-prueba.com`, 'Bar Corte');
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';

  const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
    request,
    token,
    'crear_seccion',
    { nombre: 'Entrantes' },
  );
  const { creados } = await ejecutarEnLaApi<{ creados: { platoId: string }[] }>(
    request,
    token,
    'crear_platos',
    {
      seccion_id: seccionId,
      platos: [{ nombre: 'Croquetas', precio_centimos: 900 }],
    },
  );
  const yo = await consultarEnLaApi<{ local: { id: string } }>(request, token, 'quien_soy');
  const { llave, tuPinNuevo: pin } = await ejecutarEnLaApi<{ llave: string; tuPinNuevo: string }>(
    request,
    token,
    'vincular_el_primer_aparato',
    { local_id: yo.local.id, funcion: 'caja', nombre: 'Caja 1', cajon_nuevo: 'Cajón 1' },
  );
  const entrarPorLaApi = async (clave: string, enEste = llave) => {
    const dentro = (await (
      await request.post(`${API}/v1/comandos/entrar_con_pin`, {
        headers: { 'x-idempotencia': `${clave}-${unico(info)}` },
        data: { llave: enEste, pin },
      })
    ).json()) as { datos: { turno: string } };
    return `tpv.${dentro.datos.turno}.${enEste}`;
  };
  const enLaCaja = await entrarPorLaApi('pin');
  const { codigo } = await ejecutarEnLaApi<{ codigo: string }>(
    request,
    enLaCaja,
    'sacar_codigo_para_vincular',
    { funcion: 'comandero', nombre: 'Comandero 1' },
  );
  const vinculado = (await (
    await request.post(`${API}/v1/comandos/vincular_con_codigo`, {
      headers: {
        'x-idempotencia': `vincular-${unico(info)}`,
        // Cada vuelta, desde otro sitio: veinte por hora desde uno (Anexo 11.3) no dan para todas aquí.
        'x-forwarded-for': desdeOtroSitio(),
      },
      data: { codigo },
    })
  ).json()) as { datos: { llave: string } };
  /**
   * El otro aparato, con alguien dentro: entrar otra vez en la caja echaría a quien está en ella. En un
   * comandero no se entra sin fichar (0115): se ficha en la caja, con el de la pantalla ya dentro.
   */
  const entrarEnElComandero = async () => {
    await request.post(`${API}/v1/comandos/fichar_en_la_caja`, {
      headers: { 'x-idempotencia': `fichar-${unico(info)}` },
      data: { llave, pin, que: 'entrada' },
    });
    return entrarPorLaApi('comandero', vinculado.datos.llave);
  };
  const { zonaId } = await ejecutarEnLaApi<{ zonaId: string }>(
    request,
    enLaCaja,
    'crear_zona_de_sala',
    { nombre: 'Salón' },
  );
  const { mesaId } = await ejecutarEnLaApi<{ mesaId: string }>(request, enLaCaja, 'crear_mesa', {
    zona_id: zonaId,
    x: 60,
    y: 60,
  });

  // ── Con internet: la caja lee la sala y la carta, y quien entra queda apuntado ──
  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, llave);
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await page.keyboard.type(pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click();
  await verLasMesas(page);
  await expect(page.getByRole('button', { name: /^Mesa 1: Libre/ })).toBeVisible({
    timeout: 15_000,
  });
  const guardado = (clave: string) =>
    page.evaluate((c) => window.localStorage.getItem(c) ?? '', clave);
  await expect
    .poll(() => guardado('estook.tpv.copia.la_carta'), { timeout: 15_000 })
    .toContain('Croquetas');
  await expect.poll(() => guardado('estook.tpv.copia.aparato')).toContain('clavePublica');
  await expect
    .poll(() => guardado('estook.tpv.quien-entro-hoy'), { timeout: 15_000 })
    .toContain('"permisos"');

  return {
    pin,
    guardado,
    entrarPorLaApi,
    entrarEnElComandero,
    mesaId,
    croquetas: creados[0]?.platoId ?? '',
  };
}

/** Abre la mesa 1, pide dos croquetas y las manda. */
async function abrirPedirYMandar(page: Page, vuelve: 'internet' | 'Estook' = 'internet') {
  await page.getByRole('button', { name: /^Mesa 1: Libre/ }).click();
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await page.getByRole('button', { name: /^Por pases/ }).click();
  await page.getByRole('button', { name: 'Entrantes', exact: true }).click({ timeout: 15_000 });
  await page.getByRole('button', { name: /^Croquetas, 9,00 €/ }).click();
  await page.getByRole('button', { name: /^Croquetas, 9,00 €/ }).click();
  await page.getByRole('button', { name: /^Mandar \d/ }).click();
  await expect(
    page
      .getByText(`Guardado en este aparato: la cocina lo recibe al volver ${vuelve}`)
      .locator('visible=true'),
  ).toBeVisible({ timeout: 15_000 });
}

test('sin internet se sigue: abrir la mesa, pedir, mandar, bloquear y entrar; al volver, sube una vez', async ({
  page,
  request,
}, info) => {
  test.slow();
  const { pin, guardado, entrarPorLaApi } = await unBarConLaCajaAbierta(
    page,
    request,
    info,
    'sin-internet',
  );

  // ── Sin internet: abrir la mesa 1, pedir dos croquetas y mandar ──
  await page.context().setOffline(true);
  await abrirPedirYMandar(page);
  await expect(
    page.getByText(/^Sin conexión\. Se guarda aquí.*· 3 por subir$/).locator('visible=true'),
  ).toBeVisible();
  const cuentaId = /mesa\/([0-9a-f-]{36})/.exec(page.url())?.[1] ?? '';
  expect(cuentaId).not.toBe('');

  // Lo que espera, a la vista.
  await page.getByRole('button', { name: 'Ver', exact: true }).locator('visible=true').click();
  await expect(page.getByRole('heading', { name: 'Por subir · 3 cosas' })).toBeVisible();
  await expect(page.getByText('Mesa 1 · 2 platos pedidos')).toBeVisible();
  // Con «Esc», no tocando fuera: en el ordenador, el centro del fondo queda debajo de la hoja,
  // y según lo que tarde en subir, el toque lo recibe ella (salía «flaky» a veces).
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Por subir · 3 cosas' })).toBeHidden();

  // En el plano, la mesa 1 ocupada aunque Estook aún no lo sepa.
  await page.getByRole('button', { name: 'Volver al plano' }).first().click();
  await expect(page.getByRole('button', { name: /^Mesa 1: Sin mandar/ })).toBeVisible({
    timeout: 15_000,
  });

  // ── Se bloquea, y se vuelve a entrar sin internet con el mismo PIN ──
  await tocarEnElTpv(page, /: bloquear$/);
  await expect(
    page.getByText('Sin conexión: entra quien ya entró hoy en este aparato.'),
  ).toBeVisible({
    timeout: 15_000,
  });
  await page.keyboard.type(pin);
  await expect(page.getByRole('button', { name: /^Mesa 1: Sin mandar/ })).toBeVisible({
    timeout: 15_000,
  });

  // ── Vuelve internet: sube solo, una vez ──
  await page.context().setOffline(false);
  await expect(
    page.getByText('Conexión recuperada · 3 cosas subidas, ninguna repetida'),
  ).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole('button', { name: /^Mesa 1: P1 · / })).toBeVisible({
    timeout: 15_000,
  });
  expect(await guardado('estook.tpv.por-subir')).toBe('');

  const otraVez = await entrarPorLaApi('comprobar');
  const respuesta = await request.get(`${API}/v1/consultas/la_mesa?cuenta_id=${cuentaId}`, {
    headers: { authorization: `Bearer ${otraVez}` },
  });
  const { datos: mesa } = (await respuesta.json()) as {
    datos: { platos: { nombre: string; cantidad: number; estado: string }[] };
  };
  expect(mesa.platos).toHaveLength(1);
  expect(mesa.platos[0]).toMatchObject({ nombre: 'Croquetas', cantidad: 2 });
  expect(mesa.platos[0]?.estado).not.toBe('sin_mandar');
});

/**
 * **Hay internet, y lo caído es Estook** (0219): delante contesta un 503 que no es nuestro, o la API dice
 * que su base no contesta. Antes cada cosa salía en rojo y nada se guardaba; ahora se sigue igual.
 */
test('si se cae Estook y no internet, el TPV sigue solo y al volver sube una vez (0219)', async ({
  page,
  request,
}, info) => {
  test.slow();
  const { guardado, entrarPorLaApi } = await unBarConLaCajaAbierta(
    page,
    request,
    info,
    'estook-caido',
  );
  await page.route(`${API}/**`, (ruta) =>
    ruta.fulfill({
      status: 503,
      headers: { 'access-control-allow-origin': '*' },
      contentType: 'text/html',
      body: '<h1>Service Unavailable</h1>',
    }),
  );
  await abrirPedirYMandar(page, 'Estook');
  // **Y dice que es Estook, no internet** (0220): nadie apaga el router. Sin caja de centro, la cocina
  // aún no lo recibe.
  await expect(
    page
      .getByText(
        'Estook no responde. Todo se guarda y se sube después, pero la cocina aún no lo recibe · 3 por subir',
      )
      .locator('visible=true'),
  ).toBeVisible();
  // Si entonces se va también el internet del local, el aviso es el de siempre.
  await page.context().setOffline(true);
  await expect(
    page.getByText(/^Sin conexión\. Se guarda aquí.*· 3 por subir$/).locator('visible=true'),
  ).toBeVisible();
  await page.context().setOffline(false);
  const cuentaId = /mesa\/([0-9a-f-]{36})/.exec(page.url())?.[1] ?? '';

  await page.unroute(`${API}/**`);
  await expect.poll(() => guardado('estook.tpv.por-subir'), { timeout: 60_000 }).toBe('');
  const respuesta = await request.get(`${API}/v1/consultas/la_mesa?cuenta_id=${cuentaId}`, {
    headers: { authorization: `Bearer ${await entrarPorLaApi('comprobar')}` },
  });
  const { datos: mesa } = (await respuesta.json()) as {
    datos: { platos: { nombre: string; cantidad: number; estado: string }[] };
  };
  expect(mesa.platos).toHaveLength(1);
  expect(mesa.platos[0]).toMatchObject({ nombre: 'Croquetas', cantidad: 2 });
  expect(mesa.platos[0]?.estado).not.toBe('sin_mandar');
});

test('la misma mesa, abierta en otro aparato mientras este no tenía internet: lo de los dos acaba en ella (0216)', async ({
  page,
  request,
}, info) => {
  test.slow();
  const { entrarEnElComandero, guardado, mesaId, croquetas } = await unBarConLaCajaAbierta(
    page,
    request,
    info,
    'la-misma-mesa',
  );
  const enElComandero = await entrarEnElComandero();
  await page.context().setOffline(true);
  await abrirPedirYMandar(page);

  // El otro aparato, con internet, la ve libre: la abre y manda una.
  const laOtra = crypto.randomUUID();
  await ejecutarEnLaApi(request, enElComandero, 'abrir_mesa', {
    cuenta_id: laOtra,
    mesa_id: mesaId,
    personas: 2,
  });
  await ejecutarEnLaApi(request, enElComandero, 'mandar_a_cocina', {
    cuenta_id: laOtra,
    platos: [{ id: crypto.randomUUID(), plato_id: croquetas }],
  });

  await page.context().setOffline(false);
  await expect(
    page.getByText('Conexión recuperada · 3 cosas subidas, ninguna repetida'),
  ).toBeVisible({ timeout: 45_000 });
  expect(await guardado('estook.tpv.por-subir')).toBe('');
  // Quien la miraba sigue en la mesa 1, ya en la cuenta de los dos.
  await expect.poll(() => page.url()).toContain(laOtra);

  const respuesta = await request.get(`${API}/v1/consultas/la_mesa?cuenta_id=${laOtra}`, {
    headers: { authorization: `Bearer ${enElComandero}` },
  });
  const { datos: mesa } = (await respuesta.json()) as {
    datos: { platos: { cantidad: number; estado: string }[] };
  };
  expect(mesa.platos.map((p) => p.cantidad).sort()).toEqual([1, 2]);
  expect(mesa.platos.some((p) => p.estado === 'sin_mandar')).toBe(false);
});

test('lo que no ha podido subir dice de qué mesa es, sin abrir la lista (0217)', async ({
  page,
  request,
}, info) => {
  test.slow();
  await unBarConLaCajaAbierta(page, request, info, 'de-que-mesa');
  await page.evaluate(() => {
    const cosa = (id: string, que: string, cuentaId: string) => ({
      id,
      nombre: 'marchar',
      entrada: { cuenta_id: cuentaId, pase: 1 },
      hechoEn: Date.now(),
      quien: { id: 'quien', nombre: 'Lucía' },
      con: { turno: 'el-suyo' },
      que,
      cuentaId,
      fallo: 'Esa mesa ya está cobrada.',
    });
    localStorage.setItem(
      'estook.tpv.por-subir',
      JSON.stringify([cosa('una', 'Mesa 6 · marchar el 1.º', 'mesa-6')]),
    );
  });
  await recargarSinQueSeCaiga(page);
  const franja = page.getByText('Mesa 6: 1 cosa sin subir').locator('visible=true');
  await expect(franja).toBeVisible();
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sobra).toBeLessThanOrEqual(0);
});
