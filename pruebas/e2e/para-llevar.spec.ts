import { expect, test, type APIRequestContext } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';
import { codigoAhora } from './entrar-en-el-admin.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
} from '../../base-de-datos/semillas/claves-de-ejemplo.ts';
import { LA_PUERTA } from './la-puerta-del-tpv.ts';

/**
 * **Para llevar del local** (M29 · 1 · 1, decisión 0181; maqueta del 11-dic), desde la pantalla y con una
 * cuenta nueva de la casa, con la empresa de pruebas de Hacienda:
 *
 *   · **el tablero**: tres columnas, y Uber Eats, Glovo y Just Eat en «Próximamente»
 *   · **la hoja del cliente**: sin nombre no se sigue; a domicilio, con su teléfono, su calle y con
 *     cuánto paga. Arriba de la venta, quién es y cómo paga; abajo, **un solo botón, «Mandar a cocina»**
 *   · en el tablero, **en curso** con su hora; **«Listo»** lo pasa a Acabados; **«Cobrar»** en efectivo,
 *     y sale en «Ya salieron»
 *   · **el cliente recordado**: el mismo teléfono dice «Ane ya ha pedido 1 vez», y «Usar» pone su nombre
 *   · **Ajustes › Integraciones**: el tiempo de preparación, que se guarda solo
 *   · **la venta rápida, sin «Para llevar»**: lo que se mandó sin cobrar, en «1 sin cobrar»
 *
 * Que la hora, el ámbar y el cliente cuadren lo mira `para-llevar-del-local.prueba.ts`; aquí, que el
 * camino se hace de verdad en la pantalla.
 */
const TPV = 'http://localhost:5178/';

/** El admin, por la API: el código del segundo factor es el de este medio minuto. */
async function comoAdmin(request: APIRequestContext): Promise<string> {
  const entrada = await request.post(`${API}/v1/comandos/entrar_en_admin`, {
    headers: { 'x-idempotencia': `admin-${String(Date.now())}-${String(Math.random())}` },
    data: { correo: ADMIN_DE_EJEMPLO, contrasena: CLAVE_DE_EJEMPLO },
  });
  const { datos } = (await entrada.json()) as { datos: { token: string } };
  await ejecutarEnLaApi(request, datos.token, 'superar_doble_factor', { codigo: codigoAhora() });
  return datos.token;
}

test('para llevar del local: la hoja del cliente, mandar, listo, cobrar, el cliente recordado e Integraciones', async ({
  page,
  request,
}, info) => {
  test.setTimeout(180_000);
  // Con CAPTURAS_DE_LLEVAR=1 deja una foto de cada pantalla.
  const foto = async (paso: string) => {
    if (process.env['CAPTURAS_DE_LLEVAR'] === undefined) return;
    await page.screenshot({ path: info.outputPath(`${paso}.png`), fullPage: true });
  };

  // ── La cuenta: nueva y de la casa, que es quien puede llevar la empresa de pruebas ──
  const correo = `llevar-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar Llevar');
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const { organizacion } = await consultarEnLaApi<{ organizacion: { id: string } }>(
    request,
    token,
    'quien_soy',
  );
  const admin = await comoAdmin(request);
  await ejecutarEnLaApi(request, admin, 'admin_de_la_casa', {
    organizacion_id: organizacion.id,
    de_la_casa: true,
    motivo: 'La prueba de para llevar',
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
    ticket: 'T-PL',
    factura: 'F-PL',
    rectificativa: 'R-PL',
    otro_programa: false,
  });

  // ── La carta y la caja, por la API ──
  for (const [seccion, nombre, precio] of [
    ['Bebidas', 'Caña', 250],
    ['Pizzas', 'Margarita', 950],
  ] as const) {
    const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
      request,
      token,
      'crear_seccion',
      { nombre: seccion },
    );
    await ejecutarEnLaApi(request, token, 'crear_platos', {
      seccion_id: seccionId,
      platos: [{ nombre, precio_centimos: precio }],
    });
  }
  const { llave, tuPinNuevo: pin } = await ejecutarEnLaApi<{ llave: string; tuPinNuevo: string }>(
    request,
    token,
    'vincular_el_primer_aparato',
    { local_id: yo.local.id, funcion: 'caja', nombre: 'Caja 1', cajon_nuevo: 'Cajón 1' },
  );
  const dentro = (await (
    await request.post(`${API}/v1/comandos/entrar_con_pin`, {
      headers: { 'x-idempotencia': `pin-${unico(info)}` },
      data: { llave, pin },
    })
  ).json()) as { datos: { turno: string } };
  const enLaCaja = `tpv.${dentro.datos.turno}.${llave}`;
  // Una venta de la barra que se mandó y no se cobró: la venta rápida la enseña en «1 sin cobrar».
  await ejecutarEnLaApi(request, enLaCaja, 'abrir_mesa', {
    cuenta_id: crypto.randomUUID(),
    tipo: 'barra',
    por_pases: false,
    nombre: 'Mikel',
  });

  // ── En la puerta, «Venta rápida» con el PIN ──
  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, llave);
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: /^Venta rápida/ }).click();
  await expect(page.getByText('Teclea tu PIN')).toBeVisible();
  await page.keyboard.type(pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click();
  await expect(page).toHaveURL(/#\/rapida$/, { timeout: 15_000 });
  // Por debajo de 1024 (la tablet de pie y el móvil), el pedido sube desde una barra y el tablero va
  // en pestañas: Nuevos, En curso y Acabados.
  const enElMovil = (page.viewportSize()?.width ?? 1280) < 1024;
  const verLaColumna = async (nombre: string) => {
    if (!enElMovil) return;
    await page
      .getByRole('tablist', { name: 'Para llevar' })
      .getByRole('tab', { name: new RegExp(`^${nombre}`) })
      .click();
  };

  // ── La venta rápida ya no tiene «Para llevar»; lo que no se cobró, en «1 sin cobrar» ──
  await expect(page.getByRole('button', { name: 'Para llevar', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: /^1 sin cobrar/ }).click();
  const sinCobrar = page.getByRole('menu', { name: 'Sin cobrar' });
  await expect(sinCobrar.getByText('Se mandaron y no se han cobrado')).toBeVisible();
  await expect(sinCobrar.getByRole('menuitem', { name: /Mikel/ })).toBeVisible();
  await foto('01-sin-cobrar');
  await page.keyboard.press('Escape');
  await expect(sinCobrar).toHaveCount(0);

  // ── El tablero: tres columnas y las plataformas, «Próximamente» ──
  await abrirSinQueSeCaiga(page, `${TPV}#/llevar`);
  await expect(page).toHaveURL(/#\/llevar$/);
  if (!enElMovil) {
    for (const columna of ['Nuevos', 'En curso', 'Acabados']) {
      await expect(page.getByRole('region', { name: columna })).toBeVisible({ timeout: 15_000 });
    }
  }
  // Arriba, las plataformas en «Próximamente»; en Nuevos, que pronto entrarán solas.
  if (!enElMovil) {
    await expect(page.getByText('Próximamente').first()).toBeVisible({ timeout: 15_000 });
  }
  await verLaColumna('Nuevos');
  await expect(page.getByText(/^Muy pronto: entrarán solos/)).toBeVisible({ timeout: 15_000 });
  await foto('02-el-tablero-vacio');

  // ── «Para llevar del local»: primero el cliente ──
  await page.getByRole('button', { name: 'Para llevar del local' }).first().click();
  await expect(page).toHaveURL(/#\/llevar\/nuevo$/);
  const hoja = page.getByRole('dialog', { name: 'Para llevar del local' });
  await expect(hoja).toBeVisible({ timeout: 15_000 });
  // Sin nombre no se sigue: dice lo que falta.
  await hoja.getByRole('button', { name: 'Seguir con el pedido' }).click();
  await expect(hoja.getByRole('alert')).toHaveText('Falta el nombre.');
  await hoja.getByRole('button', { name: /^A domicilio/ }).click();
  await hoja.getByRole('textbox', { name: 'Teléfono' }).fill('600 123 456');
  await hoja.getByRole('textbox', { name: 'Nombre' }).fill('Ane');
  await hoja.getByRole('button', { name: 'Seguir con el pedido' }).click();
  await expect(hoja.getByRole('alert')).toHaveText('Falta la calle y el número.');
  await hoja.getByRole('textbox', { name: 'Calle y número' }).fill('Calle Mayor 3');
  await hoja.getByRole('textbox', { name: 'Piso y puerta' }).fill('2.º B');
  // En efectivo, con cuánto paga: el repartidor lleva el cambio.
  await hoja.getByRole('button', { name: '50 €', exact: true }).click();
  await foto('03-la-hoja-del-cliente');
  await hoja.getByRole('button', { name: 'Seguir con el pedido' }).click();
  await expect(hoja).toHaveCount(0);

  // ── Arriba, quién es y cómo paga; abajo, «Mandar a cocina» ──
  // En el móvil, el cliente va arriba, siempre a la vista; el pedido, en la hoja que sube de la barra.
  await expect(page.getByRole('heading', { name: 'Ane' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('A domicilio · Calle Mayor 3')).toBeVisible();
  await expect(page.getByText(/^Sobre las \d{2}:\d{2} · Efectivo, con 50 €$/)).toBeVisible();
  await page.getByRole('button', { name: 'Pizzas', exact: true }).click();
  await page.getByRole('button', { name: /^Margarita, 9,50 €/ }).click();
  await page.getByRole('button', { name: 'Bebidas', exact: true }).click();
  await page.getByRole('button', { name: /^Caña, 2,50 €/ }).click();
  const laVenta = enElMovil
    ? page.getByRole('dialog', { name: /^Para llevar · Ane/ })
    : page.getByRole('complementary', { name: 'La venta rápida' });
  if (enElMovil) await page.getByRole('button', { name: /^Ver el pedido/ }).click();
  await expect(laVenta.getByText(/^12,00\s€$/)).toBeVisible();
  // Ni cobrar ni pasar a una mesa: se cobra al recogerlo, desde el tablero.
  await expect(laVenta.getByRole('button', { name: 'Cobrar en efectivo' })).toHaveCount(0);
  await expect(laVenta.getByRole('button', { name: 'Pasar a una mesa' })).toHaveCount(0);
  await foto('04-la-venta-de-ane');
  await laVenta.getByRole('button', { name: 'Mandar a cocina' }).click();

  // ── En el tablero, en curso; «Listo» lo pasa a Acabados ──
  await expect(page).toHaveURL(/#\/llevar$/, { timeout: 15_000 });
  const ane = page.getByRole('article', { name: 'Ane' });
  await expect(ane).toBeVisible({ timeout: 15_000 });
  await expect(ane).toContainText(/Sale a las \d{2}:\d{2}/);
  await expect(ane).toContainText('2.º B');
  await foto('05-en-curso');
  await ane.getByRole('button', { name: 'Listo', exact: true }).click();
  await verLaColumna('Acabados');
  await expect(ane.getByRole('button', { name: 'Cobrar', exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(ane).toContainText('Listo para salir');
  await foto('06-listo-para-salir');

  // ── Cobrar en efectivo: el primer día, la caja se abre antes ──
  await ane.getByRole('button', { name: 'Cobrar', exact: true }).click();
  const antes = page.getByRole('dialog', { name: /^Cobrar/ }).filter({
    hasText: 'Abre la caja para cobrar',
  });
  await expect(antes).toBeVisible({ timeout: 15_000 });
  await antes.getByRole('button', { name: 'Abrir caja', exact: true }).click();
  await page.getByRole('button', { name: 'Uno más de 50 €', exact: true }).click();
  await page.getByRole('button', { name: /^Abrir caja con 50,00/ }).click();
  await page.getByRole('button', { name: 'Seguir', exact: true }).click({ timeout: 15_000 });
  const cobrar = page.getByRole('region', { name: 'Cobrar' });
  await expect(cobrar.getByText('A cobrar')).toBeVisible({ timeout: 15_000 });
  await expect(cobrar).toContainText('12,00');
  await page
    .getByRole('group', { name: 'Lo que te da' })
    .getByRole('button', { name: '50 €', exact: true })
    .click();
  await expect(cobrar).toContainText('38,00');
  await page.getByRole('button', { name: /^Cobrar 12,00/ }).click();
  await expect(page.getByText(/T-PL-\d{4}-000001/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Listo · entregado' }).click();

  // ── Ya salió ──
  await expect(page).toHaveURL(/#\/llevar$/, { timeout: 15_000 });
  await verLaColumna('Acabados');
  await expect(page.getByRole('article', { name: 'Ane' })).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByText('Ya salieron')).toBeVisible();
  await expect(page.getByText('Ane', { exact: true }).first()).toBeVisible();
  await foto('07-ya-salieron');

  // ── El cliente recordado: el mismo teléfono ──
  await page.getByRole('button', { name: 'Para llevar del local' }).first().click();
  await expect(hoja).toBeVisible({ timeout: 15_000 });
  await hoja.getByRole('textbox', { name: 'Teléfono' }).fill('600123456');
  await expect(hoja.getByText('Ane ya ha pedido 1 vez')).toBeVisible({ timeout: 15_000 });
  await foto('08-el-cliente-recordado');
  await hoja.getByRole('button', { name: 'Usar', exact: true }).click();
  await expect(hoja.getByRole('textbox', { name: 'Nombre' })).toHaveValue('Ane');
  // Cerrar sin seguir es no apuntar nada: de vuelta al tablero.
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/#\/llevar$/, { timeout: 15_000 });

  // ── Ajustes › Integraciones: el tiempo de preparación, que se guarda solo ──
  await abrirSinQueSeCaiga(page, `${TPV}#/ajustes/integraciones`);
  await expect(page.getByRole('heading', { name: 'Integraciones' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('list', { name: 'Las plataformas' })).toContainText('Uber Eats');
  await page.getByRole('button', { name: 'Tiempo de preparación: más minutos' }).click();
  await expect(page.getByText('20 min', { exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText(
    'Guardado. El tablero y la cocina lo cogen al momento.',
    { timeout: 15_000 },
  );
  await foto('09-integraciones');
});
