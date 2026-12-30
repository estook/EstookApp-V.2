import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';
import { codigoAhora } from './entrar-en-el-admin.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
} from '../../base-de-datos/semillas/claves-de-ejemplo.ts';

/**
 * **Quién lo lleva y su dinero** (el reparto del local, entrega 2; decisión 0255), con sus dos pantallas a la
 * vez: la caja en el ordenador y el comandero en un móvil. Y **el móvil que solo reparte** (entrega 3; 0256).
 *
 *   · en Ajustes › Reparto se enciende, y «Cobrar» pasa a ser «¿Quién lo lleva?»
 *   · **«Lo llevo yo»** en el comandero: dos pedidos, con cuánto cambio se sale, y una entrega cada vez
 *   · en la puerta: cobrado y entregado, **sin cobertura también**, y con otra forma de pago
 *   · **al volver**, la caja ve lo que trae y lo recibe de una vez; el móvil queda libre
 *   · lo que no se entrega vuelve a la caja: se envía otra vez, o se anula
 *
 * Que el cajón, los tickets y el almacén cuadren lo mira `el-reparto.prueba.ts` contra la base; aquí, que se
 * hace de verdad en la pantalla y que nada se sale de su sitio.
 */
const TPV = 'http://localhost:5178/';

/** Un local nuevo con su carta, la caja abierta, un comandero y tres pedidos a domicilio listos. */
async function unLocalQueReparte(page: Page, info: TestInfo) {
  const { request } = page;
  const correo = `reparto-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar Reparto');
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const { organizacion } = await consultarEnLaApi<{ organizacion: { id: string } }>(
    request,
    token,
    'quien_soy',
  );
  const entrada = await request.post(`${API}/v1/comandos/entrar_en_admin`, {
    headers: { 'x-idempotencia': `admin-${unico(info)}` },
    data: { correo: ADMIN_DE_EJEMPLO, contrasena: CLAVE_DE_EJEMPLO },
  });
  const admin = ((await entrada.json()) as { datos: { token: string } }).datos.token;
  await ejecutarEnLaApi(request, admin, 'superar_doble_factor', { codigo: codigoAhora() });
  await ejecutarEnLaApi(request, admin, 'admin_de_la_casa', {
    organizacion_id: organizacion.id,
    de_la_casa: true,
    motivo: 'La prueba del reparto',
  });
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /¿Cómo te llamas\?|¿Qué tipo de local tienes\?|¿Dónde está tu local\?/,
    { timeout: 20_000 },
  );
  await sinElAlta(page);
  const yo = await consultarEnLaApi<{ local: { id: string } }>(request, token, 'quien_soy');
  await ejecutarEnLaApi(request, admin, 'admin_poner_la_empresa_de_pruebas', {
    local_id: yo.local.id,
  });
  await ejecutarEnLaApi(request, token, 'poner_las_series', {
    ticket: 'T-RE',
    factura: 'F-RE',
    rectificativa: 'R-RE',
    otro_programa: false,
  });
  const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
    request,
    token,
    'crear_seccion',
    { nombre: 'Pizzas' },
  );
  const { creados } = await ejecutarEnLaApi<{ creados: { platoId: string }[] }>(
    request,
    token,
    'crear_platos',
    { seccion_id: seccionId, platos: [{ nombre: 'Margarita', precio_centimos: 1050 }] },
  );
  const platoId = creados[0]?.platoId ?? '';
  const { llave, tuPinNuevo: pin } = await ejecutarEnLaApi<{ llave: string; tuPinNuevo: string }>(
    request,
    token,
    'vincular_el_primer_aparato',
    { local_id: yo.local.id, funcion: 'caja', nombre: 'Caja 1', cajon_nuevo: 'Cajón 1' },
  );
  const conPin = await request.post(`${API}/v1/comandos/entrar_con_pin`, {
    headers: { 'x-idempotencia': `pin-${unico(info)}` },
    data: { llave, pin },
  });
  const enLaCaja = `tpv.${((await conPin.json()) as { datos: { turno: string } }).datos.turno}.${llave}`;
  // En el comandero se entra fichado: se ficha en la caja.
  const fichado = await request.post(`${API}/v1/comandos/fichar_en_la_caja`, {
    headers: { 'x-idempotencia': `ficha-${unico(info)}` },
    data: { llave, pin, que: 'entrada' },
  });
  expect(fichado.ok(), await fichado.text()).toBe(true);
  await ejecutarEnLaApi(request, enLaCaja, 'abrir_caja', {
    turno_id: crypto.randomUUID(),
    contado: { '5000': 2 },
  });
  for (const [nombre, calle, pagaCon] of [
    ['Ane López', 'Calle Mayor, 10', 5000],
    ['Marta', 'Avenida de la Paz, 31', null],
    ['Jon Ruiz', 'Calle San Juan, 8', null],
  ] as const) {
    const cuenta = crypto.randomUUID();
    await ejecutarEnLaApi(request, enLaCaja, 'abrir_mesa', {
      cuenta_id: cuenta,
      tipo: 'para_llevar',
      nombre,
      entrega: {
        como: 'domicilio',
        telefono: '600111222',
        direccion: calle,
        piso: '2.º B',
        nota: 'El timbre no va: llamar al llegar',
        forma_prevista: 'efectivo',
        ...(pagaCon === null ? {} : { paga_con: pagaCon }),
      },
    });
    await ejecutarEnLaApi(request, enLaCaja, 'mandar_a_cocina', {
      cuenta_id: cuenta,
      platos: [{ id: crypto.randomUUID(), plato_id: platoId, cantidad: 2 }],
    });
    await ejecutarEnLaApi(request, enLaCaja, 'listo_para_llevar', { cuenta_id: cuenta });
  }
  const { codigo } = await ejecutarEnLaApi<{ codigo: string }>(
    request,
    enLaCaja,
    'sacar_codigo_para_vincular',
    { funcion: 'comandero', nombre: 'Móvil de la sala' },
  );
  const vinculado = await request.post(`${API}/v1/comandos/vincular_con_codigo`, {
    headers: { 'x-idempotencia': `codigo-${unico(info)}` },
    data: { codigo },
  });
  const comandero = ((await vinculado.json()) as { datos: { llave: string } }).datos.llave;
  return { llave, comandero, pin, enLaCaja };
}

/** Entra en un aparato con el PIN, y lo deja en «Para llevar». */
async function entrar(page: Page, llave: string, pin: string) {
  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, llave);
  await abrirSinQueSeCaiga(page, `${TPV}#/llevar`);
  await expect(page.getByText(/tu PIN/i).first()).toBeVisible({ timeout: 15_000 });
  await page.keyboard.type(pin);
  const sinFichar = page.getByRole('button', { name: 'Entrar sin fichar' });
  await expect(sinFichar.or(page.locator('header')).first()).toBeVisible({ timeout: 15_000 });
  if (await sinFichar.isVisible()) await sinFichar.click();
  await expect(page.locator('header').first()).toBeVisible({ timeout: 15_000 });
  await page.evaluate(() => {
    window.location.hash = '#/llevar';
  });
}

/** Nada a lo ancho por fuera de la pantalla: tiene que salir una lista vacía. */
function loQueSeSale(page: Page) {
  return page.evaluate(() => {
    const ancho = document.documentElement.clientWidth;
    return Array.from(document.querySelectorAll<HTMLElement>('main *, dialog[open] *'))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (r.right > ancho + 1 || r.left < -1);
      })
      .map((e) => e.textContent.slice(0, 40));
  });
}

test('el reparto: lo lleva un camarero con su móvil, cobra en la puerta, y la caja recibe su dinero', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(240_000);
  // Dos pantallas a la vez, cada una con su ancho: basta con hacerlo una vez.
  test.skip(info.project.name !== 'escritorio', 'La caja va en el ordenador');
  const foto = async (de: Page, paso: string) => {
    if (process.env['CAPTURAS_DEL_REPARTO'] === undefined) return;
    await de.screenshot({ path: info.outputPath(`${paso}.png`) });
  };
  const { llave, comandero, pin } = await unLocalQueReparte(page, info);

  // ── En la caja, sin encenderlo, Para llevar es el de siempre ──
  await entrar(page, llave, pin);
  const acabados = page.getByRole('region', { name: 'Acabados' });
  const ane = acabados.getByRole('article', { name: /Ane López/ });
  await expect(ane.getByRole('button', { name: 'Cobrar' })).toBeVisible({ timeout: 15_000 });

  // ── Ajustes › Reparto ──
  await page.evaluate(() => {
    window.location.hash = '#/ajustes/reparto';
  });
  const interruptor = page.getByRole('switch', { name: 'Apuntar quién lleva cada pedido' });
  await expect(interruptor).toHaveAttribute('aria-checked', 'false', { timeout: 15_000 });
  await interruptor.click();
  await expect(interruptor).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('status').getByText(/^Guardado/)).toBeVisible();
  await foto(page, '01-ajustes');
  await page.evaluate(() => {
    window.location.hash = '#/llevar';
  });
  await expect(ane.getByRole('button', { name: '¿Quién lo lleva?' })).toBeVisible({
    timeout: 15_000,
  });
  await foto(page, '02-la-caja');

  // ── El comandero, en un móvil ──
  const otro = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const movil = await otro.newPage();
  await entrar(movil, comandero, pin);
  await movil.getByRole('tab', { name: /^Para repartir/ }).click();
  await foto(movil, '03-el-comandero');
  await movil
    .getByRole('article', { name: /Ane López/ })
    .getByRole('button', { name: 'Lo llevo yo' })
    .click();
  await expect(movil.getByRole('heading', { level: 1, name: /^Reparto/ })).toBeVisible({
    timeout: 15_000,
  });
  // Ya va marcado el que tocó; se lleva otro más.
  await expect(movil.getByRole('button', { name: /Calle Mayor, 10/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await movil.getByRole('button', { name: /Avenida de la Paz, 31/ }).click();
  await foto(movil, '04-elige');
  expect(await loQueSeSale(movil)).toEqual([]);
  await movil.getByRole('button', { name: 'Salir con 2 pedidos' }).click();

  // ── ¿Con cuánto cambio sales? Ane paga 21,00 € con 50 €: hacen falta 29,00 € ──
  const cambio = movil.getByRole('dialog', { name: '¿Con cuánto cambio sales?' });
  await expect(cambio).toContainText('Para devolver hacen falta 29,00 €');
  await foto(movil, '05-el-cambio');
  await cambio.getByRole('button', { name: '30 €' }).click();

  // ── La primera entrega ──
  await expect(movil.getByRole('heading', { level: 1, name: /^2 entregas/ })).toBeVisible({
    timeout: 15_000,
  });
  const parada = movil.getByRole('region', { name: 'La entrega' });
  await expect(parada).toContainText('Calle Mayor, 10');
  await expect(parada).toContainText('Cobra en efectivo');
  await expect(parada).toContainText('Devuelve 29,00 €');
  await expect(parada.getByRole('link', { name: 'Ir' })).toHaveAttribute(
    'href',
    /google\.com\/maps.*Calle%20Mayor/,
  );
  await expect(parada.getByRole('link', { name: 'Llamar' })).toHaveAttribute(
    'href',
    'tel:600111222',
  );
  await foto(movil, '06-la-parada');
  expect(await loQueSeSale(movil)).toEqual([]);

  // En la caja, quién está en la calle, y que hay que darle su cambio.
  const suChip = acabados.getByRole('button', { name: /: Dale 30,00 € de cambio$/ });
  await expect(suChip).toBeVisible({ timeout: 15_000 });
  await expect(acabados.getByText(/ · salió a las \d\d:\d\d/).first()).toBeVisible();
  await foto(page, '07-la-caja-con-uno-en-la-calle');
  await suChip.click();
  await expect(page.getByRole('status').getByText(/30,00 € para /)).toBeVisible();
  await expect(acabados.getByRole('button', { name: /: 2 en la calle$/ })).toBeVisible();

  // **Sin cobertura**: lo marca, pasa a la siguiente, y se manda solo al volver.
  await otro.setOffline(true);
  await movil.waitForTimeout(700);
  await movil.getByRole('button', { name: 'Cobrado y entregado' }).click();
  await expect(movil.getByText('Ane López, entregado')).toBeVisible();
  await movil.getByRole('button', { name: 'Deshacer' }).click();
  await expect(parada).toContainText('Calle Mayor, 10');
  await movil.waitForTimeout(700);
  await movil.getByRole('button', { name: 'Cobrado y entregado' }).click();
  await expect(parada).toContainText('Avenida de la Paz, 31');
  await expect(movil.getByText(/^Sin cobertura/)).toBeVisible({ timeout: 30_000 });
  await foto(movil, '08-sin-cobertura');
  // Cerrar el navegador (lo hace el mapa) no lo pierde. Se recarga con cobertura, que es quien trae la web.
  await otro.setOffline(false);
  await recargarSinQueSeCaiga(movil);
  await expect(parada).toContainText('Avenida de la Paz, 31', { timeout: 20_000 });
  await expect(acabados.getByRole('button', { name: /: 1 en la calle$/ })).toBeVisible({
    timeout: 30_000,
  });

  // ── La segunda paga con tarjeta ──
  await movil.getByRole('button', { name: 'Paga de otra forma' }).click();
  await movil
    .getByRole('dialog', { name: '¿Cómo paga?' })
    .getByRole('button', { name: /^Tarjeta/ })
    .click();
  await expect(parada).toContainText('Cobra con el datáfono');
  await movil.waitForTimeout(700);
  await movil.getByRole('button', { name: 'Cobrado y entregado' }).click();

  // ── De vuelta: 30,00 € de cambio y 21,00 € de Ane ──
  await expect(movil.getByRole('button', { name: /^Llevas 51,00 € de la caja/ })).toBeVisible({
    timeout: 15_000,
  });
  await foto(movil, '09-de-vuelta');
  await movil.getByRole('button', { name: /^Llevas 51,00 €/ }).click();
  await foto(movil, '10-su-dinero');
  await movil.keyboard.press('Escape');
  const trae = acabados.getByRole('button', { name: /: Trae 51,00 €$/ });
  await expect(trae).toBeVisible({ timeout: 30_000 });
  await trae.click();
  const dinero = page.getByRole('dialog', { name: /^El dinero de / });
  await expect(dinero).toContainText('Cambio que se llevó');
  await expect(dinero).toContainText('Ane López');
  await foto(page, '11-el-dinero');
  await dinero.getByRole('button', { name: 'Está bien, 51,00 €' }).click();
  await expect(
    page.getByRole('status').getByText(/^51,00 € de .*, en el cajón\. Cobrado el \d+\.$/),
  ).toBeVisible({
    timeout: 15_000,
  });
  await expect(acabados.getByRole('group', { name: 'Quién reparte' })).toHaveCount(0);

  // ── Su móvil queda libre ──
  await expect(movil.getByRole('heading', { name: 'Reparto acabado' })).toBeVisible({
    timeout: 30_000,
  });
  await movil.getByRole('button', { name: 'Volver al comandero' }).click();
  await expect(movil.getByRole('tablist', { name: 'Para llevar' })).toBeVisible({
    timeout: 15_000,
  });

  // ── El tercero lo da la caja, y no contesta nadie ──
  const jon = acabados.getByRole('article', { name: /Jon Ruiz/ });
  await jon.getByRole('button', { name: '¿Quién lo lleva?' }).click();
  const quien = page.getByRole('dialog', { name: '¿Quién lo lleva?' });
  await expect(quien).toContainText('Calle San Juan, 8');
  await foto(page, '12-quien-lo-lleva');
  await quien.getByRole('button', { name: /^Lucía/ }).click();
  const conCuanto = page.getByRole('dialog', { name: /^¿Con cuánto cambio sale / });
  await expect(conCuanto).toContainText('no ha dicho con cuánto paga');
  await foto(page, '13-con-cuanto');
  await conCuanto.getByRole('button', { name: 'Sin cambio' }).click();
  await expect(page.getByRole('status').getByText(/sale con el \d+/)).toBeVisible({
    timeout: 15_000,
  });

  // En su comandero ya sabe que lo lleva, y sigue desde ahí.
  await movil.getByRole('button', { name: /^Llevas 1 pedido/ }).click();
  await expect(parada).toContainText('Calle San Juan, 8', { timeout: 15_000 });
  await movil.getByRole('button', { name: 'No se ha podido entregar' }).click();
  const quePasa = movil.getByRole('dialog', { name: '¿Qué ha pasado?' });
  await quePasa.getByRole('button', { name: 'No contesta' }).click();
  await foto(movil, '14-que-ha-pasado');
  await quePasa.getByRole('button', { name: 'Lo llevo de vuelta' }).click();
  await expect(movil.getByText('Devuelve al local')).toBeVisible();

  // ── En la caja, arriba y en rojo: se envía otra vez ──
  await expect(jon).toContainText('No entregado: no contesta', { timeout: 30_000 });
  await foto(page, '15-no-entregado');
  await jon.getByRole('button', { name: 'Volver a enviarlo' }).click();
  await expect(jon.getByRole('button', { name: '¿Quién lo lleva?' })).toBeVisible({
    timeout: 15_000,
  });
  await otro.close();
});

test('el móvil que solo reparte: se añade en Ajustes, entra solo su dueño, y no enseña nada más', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(240_000);
  test.skip(info.project.name !== 'escritorio', 'La caja va en el ordenador');
  const foto = async (de: Page, paso: string) => {
    if (process.env['CAPTURAS_DEL_REPARTO'] === undefined) return;
    await de.screenshot({ path: info.outputPath(`${paso}.png`) });
  };
  const { llave, pin } = await unLocalQueReparte(page, info);
  await entrar(page, llave, pin);

  // ── Ajustes › Reparto: con el reparto apagado no se ofrece ──
  await page.evaluate(() => {
    window.location.hash = '#/ajustes/reparto';
  });
  const interruptor = page.getByRole('switch', { name: 'Apuntar quién lleva cada pedido' });
  await expect(interruptor).toHaveAttribute('aria-checked', 'false', { timeout: 15_000 });
  const anadir = page.getByRole('button', { name: 'Añadir un móvil que solo reparte' });
  await expect(anadir).toHaveCount(0);
  await interruptor.click();
  await foto(page, '20-ajustes');
  await anadir.click();

  // ── La hoja, ya en Reparto: hay que decir de quién es ──
  const hoja = page.getByRole('dialog', { name: 'Añadir un aparato' });
  await expect(hoja.getByRole('radio', { name: 'Reparto' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(hoja.getByRole('button', { name: 'Sacar el código' })).toBeDisabled();
  await foto(page, '21-anadir');
  await hoja.getByRole('radio', { name: /^Lucía/ }).click();
  await expect(hoja.getByLabel('Cómo se llama')).toHaveValue(/^Móvil de Lucía/);
  await foto(page, '22-de-quien');
  await hoja.getByRole('button', { name: 'Sacar el código' }).click();
  const elCodigo = page.getByRole('dialog', { name: /^Móvil de Lucía/ });
  await expect(elCodigo.getByText('Vale diez minutos, una vez.')).toBeVisible({ timeout: 15_000 });
  await expect(elCodigo.getByRole('img', { name: /^El QR/ })).toBeVisible();
  await foto(page, '23-el-codigo');
  const codigo = (
    (await elCodigo.getByLabel(/^Código \d/).getAttribute('aria-label')) ?? ''
  ).replace(/\D/g, '');
  await elCodigo.getByRole('button', { name: 'Hecho' }).click();

  // ── Su móvil: el código, su PIN y el reparto ──
  const otro = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const movil = await otro.newPage();
  await abrirSinQueSeCaiga(movil, TPV);
  await expect(movil.getByText('El código de vinculación')).toBeVisible({ timeout: 15_000 });
  await movil.keyboard.type(codigo);
  await expect(movil.getByText(/tu PIN/i).first()).toBeVisible({ timeout: 15_000 });
  await foto(movil, '24-su-pin');
  expect(await loQueSeSale(movil)).toEqual([]);
  // Sin cobertura no hay pedidos que ver: lo dice, y no promete entrar con lo de otro día.
  await otro.setOffline(true);
  await movil.keyboard.type(pin);
  await expect(movil.getByText('Prueba otra vez en cuanto vuelva.')).toBeVisible({
    timeout: 30_000,
  });
  await foto(movil, '25-sin-cobertura');
  await otro.setOffline(false);
  await recargarSinQueSeCaiga(movil);
  await expect(movil.getByText(/tu PIN/i).first()).toBeVisible({ timeout: 15_000 });
  await movil.keyboard.type(pin);
  await expect(movil.getByRole('heading', { level: 1, name: /^Reparto/ })).toBeVisible({
    timeout: 15_000,
  });
  await foto(movil, '26-elige');
  // Ni la sala, ni los tickets, ni una flecha para volver: ni escribiendo la dirección.
  await movil.evaluate(() => {
    window.location.hash = '#/tickets';
  });
  await expect(movil.getByRole('heading', { level: 1, name: /^Reparto/ })).toBeVisible();
  await expect(movil.getByRole('button', { name: /^Volver/ })).toHaveCount(0);
  await expect(movil.getByRole('navigation')).toHaveCount(0);

  await movil.getByRole('button', { name: /Avenida de la Paz, 31/ }).click();
  await movil.getByRole('button', { name: /^Salir con / }).click();
  await movil
    .getByRole('dialog', { name: '¿Con cuánto cambio sales?' })
    .getByRole('button', { name: 'Sin cambio' })
    .click();
  const parada = movil.getByRole('region', { name: 'La entrega' });
  await expect(parada).toContainText('Avenida de la Paz, 31', { timeout: 15_000 });
  await foto(movil, '27-la-parada');
  expect(await loQueSeSale(movil)).toEqual([]);

  // ── En la caja, a quién se le da: con su móvil ──
  await page.evaluate(() => {
    window.location.hash = '#/llevar';
  });
  const acabados = page.getByRole('region', { name: 'Acabados' });
  await expect(acabados.getByRole('button', { name: /: 1 en la calle$/ })).toBeVisible({
    timeout: 30_000,
  });
  // La lista se acaba de mover, y un toque en ese momento no cuenta (0187).
  await page.waitForTimeout(700);
  await acabados
    .getByRole('article', { name: /Jon Ruiz/ })
    .getByRole('button', { name: '¿Quién lo lleva?' })
    .click();
  await expect(page.getByRole('dialog', { name: '¿Quién lo lleva?' })).toContainText(
    'Con su móvil de reparto',
  );
  await foto(page, '28-quien-lo-lleva');
  await page.keyboard.press('Escape');

  await movil.waitForTimeout(700);
  await movil.getByRole('button', { name: 'Cobrado y entregado' }).click();
  const trae = acabados.getByRole('button', { name: /: Trae 21,00 €$/ });
  await expect(trae).toBeVisible({ timeout: 30_000 });
  await trae.click();
  await page
    .getByRole('dialog', { name: /^El dinero de / })
    .getByRole('button', { name: 'Está bien, 21,00 €' })
    .click();

  // ── Acabado: vuelve a su PIN, y no al comandero ──
  await expect(movil.getByRole('heading', { name: 'Reparto acabado' })).toBeVisible({
    timeout: 30_000,
  });
  await foto(movil, '29-acabado');
  await movil.getByRole('button', { name: 'Entrar con mi PIN' }).click();
  await expect(movil.getByText(/tu PIN/i).first()).toBeVisible({ timeout: 15_000 });
  await otro.close();

  // ── En la lista de aparatos, de quién es ──
  await page.evaluate(() => {
    window.location.hash = '#/ajustes/aparatos';
  });
  await expect(page.getByRole('button', { name: /Móvil de Lucía/ })).toContainText(
    /Reparto · solo entra Lucía/,
    { timeout: 15_000 },
  );
  await foto(page, '30-aparatos');
});

/** La ventana de un pedido, desde su tarjeta. Tras moverse la lista, los toques no cuentan un momento. */
async function laVentanaDe(page: Page, nombre: string, como: string) {
  const tarjeta = page.getByRole('article', { name: new RegExp(`${como}, ${nombre}$`) });
  await expect(tarjeta).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(700);
  await tarjeta.getByRole('button').first().click();
  const ventana = page.getByRole('dialog', { name: nombre });
  await expect(ventana).toBeVisible({ timeout: 15_000 });
  return ventana;
}

test('el envío, el pedido mínimo y la calle que se busca sola', async ({ page }, info) => {
  test.setTimeout(240_000);
  test.skip(info.project.name !== 'escritorio', 'La caja va en el ordenador');
  const foto = async (paso: string) => {
    if (process.env['CAPTURAS_DEL_REPARTO'] === undefined) return;
    await page.screenshot({ path: info.outputPath(`${paso}.png`) });
  };
  const { llave, pin } = await unLocalQueReparte(page, info);
  await entrar(page, llave, pin);

  // ── Ajustes › Reparto: los mismos de la carta online ──
  await page.evaluate(() => {
    window.location.hash = '#/ajustes/reparto';
  });
  await expect(page.getByText('Sin envío')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Envío a domicilio: más' }).click();
  await expect(page.getByText(/^2,00\s€$/)).toBeVisible();
  // Tocado deprisa, llega a su sitio y se guarda una vez.
  for (let i = 0; i < 6; i += 1) {
    await page.getByRole('button', { name: 'Pedido mínimo: más' }).click();
  }
  await expect(page.getByText(/^15,00\s€$/)).toBeVisible();
  await expect(page.getByRole('status').getByText(/^Guardado/)).toBeVisible({ timeout: 15_000 });
  expect(await loQueSeSale(page)).toEqual([]);
  await foto('01-ajustes');

  // ── La hoja del cliente: la calle sale al escribirla, y un toque la pone ──
  const apuntar = async (nombre: string) => {
    await page.evaluate(() => {
      window.location.hash = '#/llevar/nuevo';
    });
    const hoja = page.getByRole('dialog', { name: 'Para llevar del local' });
    await expect(hoja).toBeVisible({ timeout: 15_000 });
    await expect(hoja.getByText('Pedido mínimo')).toHaveCount(0);
    await hoja.getByRole('button', { name: /^A domicilio/ }).click();
    await expect(hoja.getByText('Se suma solo al pedido')).toBeVisible();
    await expect(hoja.getByText('Si no llega, avisa y deja seguir')).toBeVisible();
    await hoja.getByRole('textbox', { name: 'Teléfono' }).fill('600 000 020');
    await hoja.getByRole('textbox', { name: 'Nombre' }).fill(nombre);
    return hoja;
  };
  const hoja = await apuntar('Laura');
  const calle = hoja.getByRole('textbox', { name: 'Calle y número' });
  await calle.pressSequentially('mayor 12');
  const calles = hoja.getByRole('list', { name: 'Calles que se parecen' });
  await expect(calles.getByRole('button')).toHaveCount(3, { timeout: 15_000 });
  // El callejero oficial pide que se diga de quién es el dato.
  await expect(hoja.getByText(/CC BY 4\.0 scne\.es/)).toBeVisible();
  expect(await loQueSeSale(page)).toEqual([]);
  await foto('02-la-calle');
  await calles.getByRole('button', { name: /^Calle Mayor, 12/ }).click();
  await expect(calle).toHaveValue('Calle Mayor, 12');
  await expect(calles).toHaveCount(0);
  await foto('03-la-calle-puesta');
  await hoja.getByRole('button', { name: 'Seguir con el pedido' }).click();

  // ── La venta: el envío sumado, y lo que falta para el mínimo, que deja seguir ──
  const venta = page.getByRole('complementary', { name: 'La venta rápida' });
  await page.getByRole('button', { name: 'Pizzas', exact: true }).click();
  await page.getByRole('button', { name: /^Margarita, 10,50 €/ }).click();
  await expect(venta.getByText('Envío a domicilio')).toBeVisible();
  await expect(venta.getByText(/^12,50\s€$/)).toBeVisible();
  await expect(venta.getByRole('status')).toHaveText(
    /^Pedido mínimo a domicilio: 15,00\s€\. Faltan 4,50\s€\.$/,
  );
  await foto('04-la-venta');
  await page.getByRole('button', { name: /^Margarita, 10,50 €/ }).click();
  await expect(venta.getByRole('status')).toHaveCount(0);
  await venta.getByRole('button', { name: 'Mandar a cocina' }).click();

  // ── En su ventana, con lo que lleva ──
  const ventana = await laVentanaDe(page, 'Laura', 'A domicilio');
  await expect(ventana).toContainText(/Envío a domicilio2,00\s€Total23,00\s€/, { timeout: 15_000 });
  await foto('05-la-ventana');

  // ── Al final lo recoge: el envío se quita solo ──
  await ventana.getByRole('button', { name: 'Cambiar los datos' }).click();
  const datos = page.getByRole('dialog', { name: 'Cambiar los datos' });
  await expect(datos.getByText('Se suma solo al pedido')).toHaveCount(0);
  await datos.getByRole('button', { name: /^Lo recoge/ }).click();
  await datos.getByRole('button', { name: 'Guardar' }).click();
  const recoge = await laVentanaDe(page, 'Laura', 'Lo recoge');
  await expect(recoge).toContainText(/Total21,00\s€/, { timeout: 15_000 });
  await expect(recoge.getByText('Envío a domicilio')).toHaveCount(0);
  await page.keyboard.press('Escape');

  // ── En la cuenta de otro: va aparte, y se quita con un toque si se le invita ──
  const segunda = await apuntar('Nerea');
  await segunda.getByRole('textbox', { name: 'Calle y número' }).fill('Avenida de la Paz, 3');
  await segunda.getByRole('button', { name: 'Seguir con el pedido' }).click();
  await page.getByRole('button', { name: 'Pizzas', exact: true }).click();
  await page.getByRole('button', { name: /^Margarita, 10,50 €/ }).click();
  await venta.getByRole('button', { name: 'Mandar a cocina' }).click();
  const deNerea = await laVentanaDe(page, 'Nerea', 'A domicilio');
  await deNerea.getByRole('button', { name: 'Abrir la cuenta' }).click();
  const envio = page.getByRole('region', { name: 'Envío', exact: true });
  await expect(envio).toContainText('Envío a domicilio', { timeout: 15_000 });
  await foto('06-la-cuenta');
  await envio.getByRole('button', { name: /Envío a domicilio/ }).click();
  const quitar = page.getByRole('dialog', { name: '1 Envío a domicilio' });
  await expect(quitar).toContainText('Se cobra con el pedido');
  await expect(quitar.getByRole('tab')).toHaveCount(0);
  await foto('07-quitarlo');
  await quitar.getByRole('button', { name: 'Quitar', exact: true }).click();
  await expect(envio).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByText(/^10,50\s€$/).first()).toBeVisible();
});

test('sin internet, lo de a domicilio se apunta con su envío, y al volver sube una vez', async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  test.skip(info.project.name !== 'escritorio', 'La caja va en el ordenador');
  const { llave, pin, enLaCaja } = await unLocalQueReparte(page, info);
  await ejecutarEnLaApi(page.request, enLaCaja, 'guardar_el_reparto', {
    minutos_de_reparto: 10,
    envio: { envio_centimos: 200, pedido_minimo_centimos: null },
  });
  await entrar(page, llave, pin);
  await page.evaluate(() => {
    window.location.hash = '#/llevar/nuevo';
  });
  const hoja = page.getByRole('dialog', { name: 'Para llevar del local' });
  await hoja.getByRole('button', { name: /^A domicilio/ }).click();
  await expect(hoja.getByText('Se suma solo al pedido')).toBeVisible({ timeout: 15_000 });
  await page.context().setOffline(true);
  await hoja.getByRole('textbox', { name: 'Teléfono' }).fill('600 000 021');
  await hoja.getByRole('textbox', { name: 'Nombre' }).fill('Iker');
  // Sin internet no hay calles que proponer: se escribe, y se sigue.
  await hoja.getByRole('textbox', { name: 'Calle y número' }).pressSequentially('mayor 12');
  await hoja.getByRole('button', { name: 'Seguir con el pedido' }).click();
  await page.getByRole('button', { name: 'Pizzas', exact: true }).click();
  await page.getByRole('button', { name: /^Margarita, 10,50 €/ }).click();
  const venta = page.getByRole('complementary', { name: 'La venta rápida' });
  await expect(venta.getByText(/^12,50\s€$/)).toBeVisible();
  await venta.getByRole('button', { name: 'Mandar a cocina' }).click();
  await expect(page).toHaveURL(/#\/llevar$/, { timeout: 45_000 });
  await page.context().setOffline(false);
  const iker = page.getByRole('article', { name: /A domicilio, Iker$/ });
  await expect(iker).toHaveCount(1, { timeout: 60_000 });
  await expect(await laVentanaDe(page, 'Iker', 'A domicilio')).toContainText(
    /Envío a domicilio2,00\s€Total12,50\s€/,
  );
});
