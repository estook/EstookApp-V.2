import { createHmac, randomUUID } from 'node:crypto';
import {
  expect,
  test,
  type APIRequestContext,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';
import { codigoAhora } from './entrar-en-el-admin.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
} from '../../base-de-datos/semillas/claves-de-ejemplo.ts';
import { LA_PUERTA } from './la-puerta-del-tpv.ts';
import { SECRETO_DE_UBER_DE_MENTIRA } from '../../servidor/infraestructura/uber-de-mentira.ts';
import {
  CLAVE_DE_GLOVO_DE_MENTIRA,
  unPedidoDeGlovo,
} from '../../servidor/infraestructura/glovo-de-mentira.ts';

/**
 * **Para llevar del local** (M29 · 1 · 1, decisión 0181; maqueta del 11-dic), desde la pantalla y con una
 * cuenta nueva de la casa, con la empresa de pruebas de Hacienda:
 *
 *   · **el tablero** (0253): tres fases; Uber Eats y Glovo por conectar, y Just Eat fuera
 *   · **la hoja del cliente**: sin nombre no se sigue; a domicilio, con su teléfono, su calle y con
 *     cuánto paga. Arriba de la venta, quién es y cómo paga; abajo, **un solo botón, «Mandar a cocina»**
 *   · en el tablero, **en curso**, con su número, su calle y su hora. Tocarlo abre **su ventana**: a dónde
 *     va, qué lleva y cómo paga; ahí se **cambian los datos** y se vuelve a imprimir. **«Listo»** lo pasa a
 *     «Para repartir»; **«Cobrar»** en efectivo, y sale en «Entregados»
 *   · **el cliente recordado**: el mismo teléfono dice «Ane ya ha pedido 1 vez», y «Usar» pone su nombre
 *   · **Ajustes › Integraciones y Reparto**: el tiempo de preparación y el de llegar, que se guardan solos
 *   · **la venta rápida, sin el botón «Para llevar» de antes** (su «En el local | Para llevar» solo cambia
 *     el IVA, 0185, y lo mira `la-venta-rapida.spec.ts`): lo que se mandó sin cobrar, en «1 sin cobrar»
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

/**
 * Un local nuevo de la casa, con su carta y su caja, y dentro por «Venta rápida» con el PIN. Deja
 * una venta de la barra mandada y sin cobrar (Mikel), para «1 sin cobrar».
 */
async function unLocalConSuCaja(page: Page, request: APIRequestContext, info: TestInfo) {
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
  const plato: Record<string, string> = {};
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
    const { creados } = await ejecutarEnLaApi<{ creados: { platoId: string }[] }>(
      request,
      token,
      'crear_platos',
      { seccion_id: seccionId, platos: [{ nombre, precio_centimos: precio }] },
    );
    plato[nombre] = creados[0]?.platoId ?? '';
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
  // Con su caña: la que no tiene nada pedido se deshace sola y no se enseña (0199).
  const laDeMikel = crypto.randomUUID();
  await ejecutarEnLaApi(request, enLaCaja, 'abrir_mesa', {
    cuenta_id: laDeMikel,
    tipo: 'barra',
    por_pases: false,
    nombre: 'Mikel',
  });
  await ejecutarEnLaApi(request, enLaCaja, 'mandar_a_cocina', {
    cuenta_id: laDeMikel,
    platos: [{ id: crypto.randomUUID(), plato_id: plato['Caña'], pase: 1 }],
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
  return { localId: yo.local.id };
}

/**
 * Cómo se ve el título del móvil: «entero» (nada se sale de su caja, ni a lo ancho ni a lo alto),
 * «fuera» (no se pone, porque no hay sitio) o «cortado», que nunca vale. El 12-dic salía «Para» en vez
 * de «Para llevar»: al cambiar de pantalla, nadie volvía a medirlo.
 */
function elTituloDelMovil(page: Page) {
  return page.evaluate(() => {
    const t = document.querySelector<HTMLElement>('[data-titulo-del-movil]');
    if (t === null) return 'no está';
    if (t.offsetParent === null) return 'fuera';
    const cabe = t.scrollWidth <= t.clientWidth + 1 && t.scrollHeight <= t.clientHeight + 1;
    return cabe ? 'entero' : 'cortado';
  });
}

/** Los botones de la barra de arriba que se pisan o se salen de ella: tiene que salir una lista vacía. */
function loQueSePisaArriba(page: Page) {
  return page
    .locator('header')
    .first()
    .evaluate((h) => {
      const barra = h.getBoundingClientRect();
      const botones = Array.from(h.querySelectorAll<HTMLElement>('button'))
        .filter((b) => b.offsetParent !== null)
        .map((b) => ({
          que: b.getAttribute('aria-label') ?? b.textContent,
          caja: b.getBoundingClientRect(),
          dentro: b.scrollWidth > b.clientWidth + 1,
        }))
        .sort((a, b) => a.caja.left - b.caja.left);
      return botones
        .filter(
          (b, i) =>
            b.dentro ||
            b.caja.right > barra.right ||
            b.caja.right > (botones[i + 1]?.caja.left ?? barra.right) + 0.5,
        )
        .map((b) => b.que);
    });
}

/** Los textos que se cortan con «…» dentro de `donde`: tiene que salir una lista vacía. */
function loQueSeCorta(donde: Locator) {
  return donde.evaluate((d) =>
    Array.from(d.querySelectorAll<HTMLElement>('.truncate'))
      .filter((t) => t.scrollWidth > t.clientWidth + 1)
      .map((t) => t.textContent),
  );
}

/**
 * Lo que se sale de su tarjeta (Richi, 12-dic: «Espera al repartidor» y «Ya lo recogió» se salían): el
 * texto de cada botón, chip o línea que pasa del borde de su pedido. Tiene que salir una lista vacía.
 */
function loQueSeSale(pedido: Locator) {
  return pedido.evaluate((p) => {
    const caja = p.getBoundingClientRect();
    return Array.from(p.querySelectorAll<HTMLElement>('button, span, b, small, p'))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && (r.right > caja.right + 1 || r.left < caja.left - 1);
      })
      .map((e) => e.textContent);
  });
}

/** Con CAPTURAS_DE_LLEVAR=1 deja una foto de cada pantalla. */
function lasFotos(page: Page, info: TestInfo) {
  return async (paso: string) => {
    if (process.env['CAPTURAS_DE_LLEVAR'] === undefined) return;
    await page.screenshot({ path: info.outputPath(`${paso}.png`), fullPage: true });
  };
}

test('para llevar del local: la hoja del cliente, mandar, listo, cobrar, el cliente recordado e Integraciones', async ({
  page,
  request,
}, info) => {
  test.setTimeout(180_000);
  const foto = lasFotos(page, info);
  await unLocalConSuCaja(page, request, info);
  // Por debajo de 1024 (la tablet de pie y el móvil), el pedido sube desde una barra y el tablero va
  // en pestañas: Nuevos, En curso y Acabados.
  const enElMovil = (page.viewportSize()?.width ?? 1280) < 1024;
  const verLaColumna = async (nombre: string) => {
    if (!enElMovil) return;
    await page
      .getByRole('tablist', { name: 'Para llevar' })
      .getByRole('tab', { name: new RegExp(`^(${nombre})`) })
      .click();
  };

  // ── La venta rápida ya no tiene el botón «Para llevar» (el de ahora es una opción del IVA, 0185);
  //    lo que no se cobró, en «1 sin cobrar» ──
  await expect(page.getByRole('button', { name: 'Para llevar', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: /^1 sin cobrar/ }).click();
  const sinCobrar = page.getByRole('menu', { name: 'Sin cobrar' });
  await expect(sinCobrar.getByText('Pendientes de cobrar')).toBeVisible();
  await expect(sinCobrar.getByRole('menuitem', { name: /Mikel/ })).toBeVisible();
  await foto('01-sin-cobrar');
  await page.keyboard.press('Escape');
  await expect(sinCobrar).toHaveCount(0);

  // ── El tablero: tres columnas y las plataformas, por conectar ──
  await abrirSinQueSeCaiga(page, `${TPV}#/llevar`);
  await expect(page).toHaveURL(/#\/llevar$/);
  if (!enElMovil) {
    for (const columna of ['Nuevos', 'En curso', 'Acabados']) {
      await expect(page.getByRole('region', { name: columna })).toBeVisible({ timeout: 15_000 });
    }
  }
  // Arriba, Uber Eats y Glovo «Sin conectar» (la API de pruebas tiene los dos abiertos). **Nuevos, para
  // los pedidos** (Richi, 13-dic, 0186): sin la tarjeta de «Conectar»; en el móvil, una línea.
  if (!enElMovil) {
    await expect(page.getByText('Sin conectar')).toHaveCount(2, { timeout: 15_000 });
  }
  await verLaColumna('Nuevos');
  await expect(page.getByText(/^Nada por aceptar\./)).toBeVisible({ timeout: 15_000 });
  if (enElMovil) {
    await expect(page.getByText(/se conectan en Ajustes › Integraciones/)).toBeVisible();
  }
  await expect(page.getByText('Los pedidos de Uber Eats, aquí')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Conectar Uber Eats' })).toHaveCount(0);
  // **Just Eat, fuera del tablero** (Richi, 12-dic): exige su tablet. Ni arriba ni en los logos de
  // Nuevos; en Ajustes › Integraciones sigue en «Próximamente» (se mira más abajo).
  await expect(page.getByText('Just Eat')).toHaveCount(0);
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

  // ── En el tablero, en curso: su número, a dónde va y lo que le queda ──
  await expect(page).toHaveURL(/#\/llevar$/, { timeout: 15_000 });
  const ane = page.getByRole('article', { name: /^\d+, A domicilio, Ane$/ });
  await expect(ane).toBeVisible({ timeout: 15_000 });
  await expect(ane).toContainText('Calle Mayor 3');
  await expect(ane).toContainText('2.º B · Ane');
  await expect(ane).toContainText(/\d+ min/, { timeout: 15_000 });
  // Lo acaba de apuntar este aparato: a sí mismo no se avisa.
  await expect(ane).not.toContainText('Nuevo');
  expect(await loQueSeSale(ane)).toEqual([]);
  await foto('05-en-curso');

  // ── Tocarlo abre su ventana: todo lo suyo, y cambiar los datos ──
  await ane.getByRole('button', { name: 'Calle Mayor 3' }).click();
  const ventana = page.getByRole('dialog', { name: 'Ane', exact: true });
  await expect(ventana.getByRole('region', { name: 'Dónde va' })).toContainText('Calle Mayor 3');
  await expect(ventana.getByRole('link', { name: '600 123 456' })).toHaveAttribute(
    'href',
    'tel:600123456',
  );
  const loQueLleva = ventana.getByRole('region', { name: 'Lo que lleva' });
  await expect(loQueLleva).toContainText('Margarita');
  await expect(loQueLleva).toContainText('Caña');
  await expect(loQueLleva).toContainText(/Total\s*12,00\s€/);
  await expect(loQueLleva).toContainText('Paga en efectivo, con 50 €');
  await expect(loQueLleva).toContainText(/Cambio: 38,00\s€/);
  await expect(ventana.getByRole('button', { name: 'Abrir la cuenta' })).toBeVisible();
  expect(await loQueSeSale(ventana)).toEqual([]);
  await foto('05a-la-ventana');
  await ventana.getByRole('button', { name: 'Cambiar los datos' }).click();
  const cambiar = page.getByRole('dialog', { name: 'Cambiar los datos' });
  await expect(cambiar.getByRole('textbox', { name: 'Nombre' })).toHaveValue('Ane');
  await cambiar.getByRole('textbox', { name: 'Calle y número' }).fill('Calle Mayor 30');
  await cambiar.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Ane: datos cambiados.')).toBeVisible({ timeout: 15_000 });
  await expect(ane).toContainText('Calle Mayor 30', { timeout: 15_000 });

  // **Reimprimir** (0185, 7), en la ventana. Sin impresora en el local, lo dice; que salgan la comanda y
  // el ticket lo mira `reimprimir-y-los-cafes.prueba.ts`.
  await ane.getByRole('button', { name: 'Calle Mayor 30' }).click();
  await ventana.getByRole('button', { name: 'Reimprimir', exact: true }).click();
  await expect(page.getByText(/De este pedido no hay nada que imprimir/)).toBeVisible({
    timeout: 15_000,
  });

  // ── «Listo» lo pasa a «Para repartir» ──
  await ane.getByRole('button', { name: 'Listo', exact: true }).click();
  // **La cocina no lo ha tachado: se pregunta** (0187), con la lista, y no se pierde de un toque.
  const sinTachar = page.getByRole('dialog', { name: 'La cocina no lo ha marcado como listo' });
  await expect(sinTachar).toBeVisible({ timeout: 15_000 });
  await expect(sinTachar).toContainText('Margarita');
  await expect(sinTachar).toContainText('Se quitará de la pantalla de cocina');
  await foto('05b-la-cocina-no-ha-acabado');
  await sinTachar.getByRole('button', { name: 'Sí, pedido listo' }).click();
  await expect(sinTachar).toBeHidden();
  await verLaColumna('Para repartir');
  await expect(ane.getByRole('button', { name: 'Cobrar', exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(ane).toContainText(/12,00\s€/);
  await expect(ane).toContainText('Con 50 €');
  expect(await loQueSeSale(ane)).toEqual([]);
  await expect(page).toHaveURL(/#\/llevar$/);
  await foto('06-para-repartir');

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
  await verLaColumna('Acabados|Para repartir');
  await expect(ane).toHaveCount(0, { timeout: 15_000 });
  await page.getByRole('button', { name: 'Entregados 1' }).click();
  await expect(page.getByRole('list', { name: 'Entregados' })).toContainText('Ane');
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
  // Just Eat, aquí sí: en «Próximamente» (Richi, 12-dic).
  await expect(
    page.getByRole('list', { name: 'Las plataformas' }).getByRole('listitem').filter({
      hasText: 'Just Eat',
    }),
  ).toContainText('Próximamente');
  await page.getByRole('button', { name: 'Tiempo de preparación: más minutos' }).click();
  await expect(page.getByText('20 min', { exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText(
    'Guardado. El tablero y la cocina lo cogen al momento.',
    { timeout: 15_000 },
  );
  await foto('09-integraciones');

  // ── Ajustes › Reparto: lo que se tarda en llegar, que se guarda solo (0253) ──
  await abrirSinQueSeCaiga(page, `${TPV}#/ajustes/reparto`);
  await expect(page.getByRole('heading', { name: 'Reparto' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Lo que se tarda en llegar: más minutos' }).click();
  await expect(page.getByText('15 min', { exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Guardado. Para llevar lo coge al momento.', {
    timeout: 15_000,
  });
  await foto('10-reparto');
});

/** Un pedido de Uber Eats que «entra»: el aviso, firmado como Uber, por la puerta de verdad. */
async function entraUnPedidoDeUber(request: APIRequestContext, localId: string): Promise<string> {
  // El Uber de mentira saca la tienda del local del id del pedido: así no hace falta saber cuál es,
  // y dos pruebas que conectan a la vez no se cruzan. Sin `meta.user_id`, se mira la del pedido.
  const pedido = `pedido-${localId}-${randomUUID()}`;
  const cuerpo = JSON.stringify({
    event_id: randomUUID(),
    event_type: 'orders.notification',
    event_time: Date.now(),
    meta: { resource_id: pedido, status: 'pos' },
  });
  const firma = createHmac('sha256', SECRETO_DE_UBER_DE_MENTIRA).update(cuerpo).digest('hex');
  const respuesta = await request.post(`${API}/uber/aviso`, {
    headers: { 'content-type': 'application/json', 'x-uber-signature': firma },
    data: cuerpo,
  });
  expect(respuesta.status()).toBe(200);
  // El código que se canta: lo saca el Uber de mentira de las cinco últimas letras del pedido.
  return pedido
    .replace(/[^0-9a-z]/gi, '')
    .slice(-5)
    .toUpperCase();
}

/**
 * **Uber Eats** (M29 · 1 · 2, decisión 0183; maqueta del 11-dic), con el Uber de mentira de la API de
 * pruebas: se conecta desde Ajustes › Integraciones en tres pasos; un pedido entra en Nuevos con su
 * cuenta atrás, **«Aceptar»** lo manda a cocina, «Listo» lo deja esperando al repartidor y
 * **«Recogido»** lo saca; otro se **rechaza** con su motivo, y la tienda se **pausa** y se vuelve
 * a abrir.
 */
test('uber eats: conectar, aceptar, listo, pedido recogido, rechazar y pausar', async ({
  page,
  request,
}, info) => {
  test.setTimeout(180_000);
  const foto = lasFotos(page, info);
  const { localId } = await unLocalConSuCaja(page, request, info);
  const enElMovil = (page.viewportSize()?.width ?? 1280) < 1024;
  const verLaColumna = async (nombre: string) => {
    if (!enElMovil) return;
    await page
      .getByRole('tablist', { name: 'Para llevar' })
      .getByRole('tab', { name: new RegExp(`^(${nombre})`) })
      .click();
  };

  // ── Conectar: el aviso, «Entrar en Uber Eats», elegir la tienda ──
  await abrirSinQueSeCaiga(page, `${TPV}#/ajustes/integraciones`);
  const plataformas = page.getByRole('list', { name: 'Las plataformas' });
  await expect(plataformas).toContainText('Sin conectar', { timeout: 15_000 });
  // Nada cortado con «…» en las tarjetas (12-dic: «Uber …» y «Sin co…», con «Conectar» al lado).
  expect(await loQueSeCorta(plataformas)).toEqual([]);
  await plataformas
    .getByRole('listitem')
    .filter({ hasText: 'Uber Eats' })
    .getByRole('button', { name: 'Conectar', exact: true })
    .click();
  const conectar = page.getByRole('dialog', { name: 'Conectar Uber Eats' });
  await expect(conectar.getByText('Solo un programa acepta tus pedidos')).toBeVisible();
  await foto('u1-conectar');
  await conectar.getByRole('button', { name: 'Entrar en Uber Eats' }).click();
  // El Uber de mentira vuelve al momento: la hoja sigue en «Elige tu tienda».
  await expect(conectar.getByText('Las tiendas de tu cuenta de Uber Eats:')).toBeVisible({
    timeout: 20_000,
  });
  await expect(page).toHaveURL(/#\/ajustes\/integraciones$/);
  await conectar.getByRole('radio', { name: /IKATZ Centro/ }).click();
  await foto('u2-elige-la-tienda');
  await conectar.getByRole('button', { name: 'Conectar esta tienda' }).click();
  await expect(conectar.getByText('Uber Eats conectado')).toBeVisible({ timeout: 15_000 });
  await conectar.getByRole('button', { name: 'Ir a Para llevar' }).click();
  await expect(page).toHaveURL(/#\/llevar$/, { timeout: 15_000 });

  // ── Entra un pedido: suena, con su cuenta atrás ──
  // La tienda, arriba; en el móvil, en «Nuevos», debajo de las pestañas.
  await verLaColumna('Nuevos');
  await expect(page.getByRole('button', { name: 'Uber Eats: Abierta' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/^Nada por aceptar/)).toBeVisible({ timeout: 15_000 });
  const codigo = await entraUnPedidoDeUber(request, localId);
  // Aquí no hay toque al segundo (la API de pruebas lo da de mentira): se recarga.
  await recargarSinQueSeCaiga(page);
  await verLaColumna('Nuevos');
  const laura = page.getByRole('article', { name: `Uber Eats: Laura G., #${codigo}` });
  await expect(laura).toBeVisible({ timeout: 20_000 });
  await expect(laura).toContainText('Alergia: Frutos secos');
  await expect(laura).toContainText(/Acepta en \d:\d{2} o\s?Uber llama al local/);
  await foto('u3-un-pedido-nuevo');
  if (enElMovil) {
    // Arriba, «+ Pedido» en el sitio del título (0253). Con «Abrir caja» al lado, cabe todo: ni se pisa
    // con el símbolo ni se sale quién está.
    await expect.poll(() => elTituloDelMovil(page)).toBe('fuera');
    expect(await loQueSePisaArriba(page)).toEqual([]);
  }

  // ── Aceptar: a cocina, en curso con su código ──
  await laura.getByRole('button', { name: /^Aceptar/ }).click();
  await expect(page.getByText(`#${codigo} aceptado: ya está en cocina.`)).toBeVisible({
    timeout: 15_000,
  });
  await verLaColumna('En curso');
  const enCurso = page.getByRole('article', { name: /, Uber Eats, Laura G\.$/ });
  await expect(enCurso).toContainText(codigo, { timeout: 15_000 });
  // La nota del cliente y la alergia para la cocina, sin comillas repetidas (no «««…»»»).
  await expect(enCurso).toContainText('Muy hechas');
  await expect(enCurso).not.toContainText('««');
  await expect(enCurso).toContainText('ALERGIA: Frutos secos');
  await foto('u4-en-curso');
  await darloPorListo(page, enCurso);

  // ── Listo: esperando al repartidor; «Recogido» lo saca ──
  await verLaColumna('Por recoger');
  await expect(enCurso).toContainText('Esperando al repartidor', { timeout: 15_000 });
  await foto('u5-espera-al-repartidor');
  await enCurso.getByRole('button', { name: 'Recogido', exact: true }).click();
  await expect(enCurso).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Entregados 1' })).toBeVisible();

  // ── Otro, que se rechaza con su motivo ──
  await verLaColumna('Nuevos');
  const otro = await entraUnPedidoDeUber(request, localId);
  await recargarSinQueSeCaiga(page);
  await verLaColumna('Nuevos');
  const elOtro = page.getByRole('article', { name: `Uber Eats: Laura G., #${otro}` });
  await expect(elOtro).toBeVisible({ timeout: 20_000 });
  await elOtro.getByRole('button', { name: 'Rechazar', exact: true }).click();
  const rechazar = page.getByRole('dialog', { name: 'Rechazar el pedido' });
  await rechazar.getByRole('button', { name: /cocina/i }).click();
  await foto('u6-rechazar');
  await rechazar.getByRole('button', { name: 'Rechazar el pedido' }).click();
  await expect(page.getByText(`#${otro} rechazado: Uber se lo dice al cliente.`)).toBeVisible({
    timeout: 15_000,
  });
  await expect(elOtro).toHaveCount(0);

  // ── La tienda: con retraso, pausada 30 min y abierta otra vez ──
  await page.getByRole('button', { name: /^Uber Eats: / }).click();
  await page
    .getByRole('menu', { name: 'La tienda en Uber Eats' })
    .getByRole('menuitem', { name: 'Retraso de 20 min' })
    .click();
  await expect(page.getByRole('button', { name: 'Uber Eats: Con retraso' })).toContainText(
    '+20 min',
    { timeout: 15_000 },
  );
  const tienda = page.getByRole('button', { name: /^Uber Eats: / });
  await tienda.click();
  const menu = page.getByRole('menu', { name: 'La tienda en Uber Eats' });
  await menu.getByRole('menuitem', { name: 'Pausar 30 min' }).click();
  await expect(page.getByRole('button', { name: 'Uber Eats: Pausada' })).toBeVisible({
    timeout: 15_000,
  });
  await foto('u7-pausada');
  await page.getByRole('button', { name: 'Uber Eats: Pausada' }).click();
  await menu.getByRole('menuitem', { name: /^Volver a abrir/ }).click();
  // Abierta otra vez, y el retraso sigue hasta su hora: quitarlo antes no se programa ([VERIFICAR]).
  await expect(page.getByRole('button', { name: 'Uber Eats: Con retraso' })).toBeVisible({
    timeout: 15_000,
  });
});

/** «2026-12-12 21:52:00»: la hora como la manda Glovo, en la del local (aquí, UTC+1), dentro de `min`. */
function laHoraDeGlovo(min: number): string {
  const local = new Date(Date.now() + (min + 60) * 60_000);
  return local.toISOString().slice(0, 19).replace('T', ' ');
}

/** Un pedido de Glovo que «entra»: el aviso, con la clave de Estook, por la puerta de verdad. */
async function entraUnPedidoDeGlovo(
  request: APIRequestContext,
  tienda: string,
  cambios: Record<string, unknown> = {},
): Promise<string> {
  // El número del pedido, único: dos pruebas a la vez no se cruzan.
  const id = String(Date.now()) + String(Math.floor(Math.random() * 1000)).padStart(3, '0');
  const respuesta = await request.post(`${API}/glovo/pedido`, {
    headers: { 'content-type': 'application/json', authorization: CLAVE_DE_GLOVO_DE_MENTIRA },
    data: JSON.stringify(
      unPedidoDeGlovo(id, tienda, {
        utc_offset_minutes: '60',
        estimated_pickup_time: laHoraDeGlovo(20),
        preparation_time_adjustments: {
          min_preparation_time: laHoraDeGlovo(10),
          max_preparation_time: laHoraDeGlovo(40),
        },
        ...cambios,
      }),
    ),
  });
  expect(respuesta.status()).toBe(200);
  return id;
}

/**
 * **Glovo** (M29 · Glovo · 1, decisión 0184; maqueta del 12-dic), con el Glovo de mentira de la API de
 * pruebas: se conecta en dos pasos con **el código del local** y queda «Esperando a Glovo» hasta el
 * primer pedido; un pedido entra en Nuevos con **su código de recogida y la alergia**, «Aceptar» lo
 * manda a cocina, **«+5»** pide más tiempo, «Listo» lo deja esperando al repartidor y **«Recogido»** lo saca; otro se **cancela** con su motivo y el aviso de los 5 € + IVA, y la tienda se
 * **cierra** un rato y se vuelve a abrir. Nada se corta.
 */
test('glovo: conectar, aceptar, +5, listo, pedido recogido, cancelar y cerrar', async ({
  page,
  request,
}, info) => {
  test.setTimeout(180_000);
  const foto = lasFotos(page, info);
  await unLocalConSuCaja(page, request, info);
  const enElMovil = (page.viewportSize()?.width ?? 1280) < 1024;
  const verLaColumna = async (nombre: string) => {
    if (!enElMovil) return;
    await page
      .getByRole('tablist', { name: 'Para llevar' })
      .getByRole('tab', { name: new RegExp(`^(${nombre})`) })
      .click();
  };

  // ── Conectar: el código del local, «Código enviado» y «Esperando a Glovo» ──
  await abrirSinQueSeCaiga(page, `${TPV}#/ajustes/integraciones`);
  const plataformas = page.getByRole('list', { name: 'Las plataformas' });
  const deGlovo = plataformas.getByRole('listitem').filter({ hasText: 'Glovo' });
  await expect(deGlovo).toContainText('Sin conectar', { timeout: 15_000 });
  await deGlovo.getByRole('button', { name: 'Conectar', exact: true }).click();
  const conectar = page.getByRole('dialog', { name: 'Conectar Glovo' });
  await expect(conectar.getByText('Pídeselo a tu gestor de Glovo')).toBeVisible();
  await expect(conectar).toContainText(/EST-[2-9A-HJ-NP-Z]{6}/, { timeout: 15_000 });
  const codigo = /EST-[2-9A-HJ-NP-Z]{6}/.exec((await conectar.textContent()) ?? '')?.[0] ?? '';
  await foto('g1-conectar');
  await conectar.getByRole('button', { name: 'Código enviado' }).click();
  await expect(conectar.getByText('Esperando a Glovo')).toBeVisible();
  await conectar.getByRole('button', { name: 'Entendido' }).click();
  await expect(deGlovo).toContainText('Esperando a Glovo', { timeout: 15_000 });
  const tarjeta = page.getByRole('region', { name: 'Glovo' });
  await expect(tarjeta).toContainText(`Tu código en Glovo: ${codigo}`);
  expect(await loQueSeCorta(plataformas)).toEqual([]);

  // ── Entra un pedido: con su código de recogida y la alergia ──
  const pedido = await entraUnPedidoDeGlovo(request, codigo);
  await abrirSinQueSeCaiga(page, `${TPV}#/llevar`);
  await verLaColumna('Nuevos');
  await expect(page.getByRole('button', { name: 'Glovo: Abierta' })).toBeVisible({
    timeout: 15_000,
  });
  const am = page.getByRole('article', { name: 'Glovo: A M, #BA7DWBUL' });
  await expect(am).toBeVisible({ timeout: 20_000 });
  await expect(am).toContainText('433');
  await expect(am).toContainText('Alergia: «Soy alérgica a los frutos secos»');
  await expect(am).toContainText('Con cubiertos');
  await expect(am).toContainText(/El repartidor llega a las \d{2}:\d{2}/);
  expect(await loQueSeSale(am)).toEqual([]);
  await foto('g2-un-pedido-nuevo');

  // ── Aceptar: a cocina, en curso con su código y «+5» ──
  await am.getByRole('button', { name: 'Aceptar', exact: true }).click();
  await expect(page.getByText('#BA7DWBUL aceptado: ya está en cocina.')).toBeVisible({
    timeout: 15_000,
  });
  await verLaColumna('En curso');
  const enCurso = page.getByRole('article', { name: /Glovo, A M$/ });
  // En el talón, el código que dice el repartidor.
  await expect(enCurso).toContainText('433', { timeout: 15_000 });
  await expect(enCurso).toContainText('ALERGIA: Soy alérgica a los frutos secos');
  await expect(enCurso).toContainText(/\d+ min/);
  await enCurso.getByRole('button', { name: 'Pedir 5 minutos más a Glovo' }).click();
  await expect(page.getByText('#BA7DWBUL: cinco minutos más.')).toBeVisible({ timeout: 15_000 });
  expect(await loQueSeSale(enCurso)).toEqual([]);
  await foto('g3-en-curso');
  await darloPorListo(page, enCurso);

  // ── Listo: esperando al repartidor; «Recogido» lo saca ──
  await verLaColumna('Por recoger');
  await expect(enCurso).toContainText('Esperando al repartidor', { timeout: 15_000 });
  expect(await loQueSeSale(enCurso)).toEqual([]);
  await foto('g4-por-recoger');
  await enCurso.getByRole('button', { name: 'Recogido', exact: true }).click();
  await expect(enCurso).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Entregados 1' })).toBeVisible();
  expect(pedido).not.toBe('');

  // ── Otro, que se cancela con su motivo y el aviso de los 5 € ──
  await entraUnPedidoDeGlovo(request, codigo, {
    order_code: 'C8Q2MZRT',
    customer: { name: 'K L' },
  });
  await recargarSinQueSeCaiga(page);
  await verLaColumna('Nuevos');
  const kl = page.getByRole('article', { name: 'Glovo: K L, #C8Q2MZRT' });
  await expect(kl).toBeVisible({ timeout: 20_000 });
  await kl.getByRole('button', { name: 'Cancelar', exact: true }).click();
  const cancelar = page.getByRole('dialog', { name: 'Cancelar el pedido' });
  await expect(cancelar).toContainText('5 € + IVA');
  await cancelar.getByRole('button', { name: /cocina/i }).click();
  await foto('g5-cancelar');
  await cancelar.getByRole('button', { name: 'Cancelar el pedido' }).click();
  await expect(page.getByText('#C8Q2MZRT cancelado: Glovo se lo dice al cliente.')).toBeVisible({
    timeout: 15_000,
  });
  await expect(kl).toHaveCount(0);

  // ── La tienda: cerrada 30 min y abierta otra vez ──
  await page.getByRole('button', { name: 'Glovo: Abierta' }).click();
  const menu = page.getByRole('menu', { name: 'La tienda en Glovo' });
  await menu.getByRole('menuitem', { name: 'Cerrar 30 min' }).click();
  await expect(page.getByRole('button', { name: 'Glovo: Cerrada' })).toBeVisible({
    timeout: 15_000,
  });
  await foto('g6-cerrada');
  await page.getByRole('button', { name: 'Glovo: Cerrada' }).click();
  await menu.getByRole('menuitem', { name: /^Volver a abrir/ }).click();
  await expect(page.getByRole('button', { name: 'Glovo: Abierta' })).toBeVisible({
    timeout: 15_000,
  });
});

/**
 * «Listo» con la cocina sin tachar (0187): pregunta, con la lista, y se confirma. Lo de Uber y
 * Glovo entra en la cocina al aceptarlo, así que aquí siempre pregunta.
 */
async function darloPorListo(page: Page, tarjeta: Locator) {
  await tarjeta.getByRole('button', { name: 'Listo', exact: true }).click();
  const pregunta = page.getByRole('dialog', { name: 'La cocina no lo ha marcado como listo' });
  await expect(pregunta).toBeVisible({ timeout: 15_000 });
  await pregunta.getByRole('button', { name: 'Sí, pedido listo' }).click();
  await expect(pregunta).toBeHidden();
}
