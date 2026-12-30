import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, sinElAlta, unico } from './cuenta-nueva.ts';
import {
  API,
  APP,
  consultarEnLaApi,
  consultasSueltas,
  ejecutarEnLaApi,
  escribirLaContrasena,
} from './en-la-app.ts';
import { codigoAhora } from './entrar-en-el-admin.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
} from '../../base-de-datos/semillas/claves-de-ejemplo.ts';
import { LA_PUERTA, tocarEnElTpv, verLasMesas } from './la-puerta-del-tpv.ts';
import { comoPaga, conCuantoPaga, pagaEnEfectivo, tecleaSuPin } from './cobrar-en-el-tpv.ts';
import { laMesaHaComido, liberarAlCobrar } from './la-mesa-ha-comido.ts';

/**
 * **R3 · 1 · La caja** (decisión 0144; maqueta del 9-nov), desde la pantalla y con una cuenta nueva
 * de la casa, con la empresa de pruebas de Hacienda (el Verifacti de mentira de la API de pruebas):
 *
 *   · **abrir caja** desde el botón de al lado de Fichar: el primer día se cuenta el cajón
 *   · **cobrar** una mesa en efectivo (un billete de un toque y su cambio) y otra **dividida** en
 *     efectivo y tarjeta: un ticket cada una, y la mesa queda libre
 *   · **abrir el cajón** para sacar dinero, con su para qué, y **«Cómo va»** con lo que debería haber
 *   · **Tickets** con las ventas de hoy (M20C · 1, 0156): el total y lo de cada forma de pago, y
 *     «Cambiar la forma de pago» en el «⋯» de un ticket
 *   · **cerrar caja** en sus tres pasos: contar, lo de mañana y el resultado (sin el datáfono)
 *   · en Estook, **Cierres de caja**, solo para ver: el día con su total y, dentro, su caja; y ni un
 *     botón de cerrar el día a mano
 *
 * Que los importes, los permisos y lo que no se toca sean los de verdad lo mira
 * `base-de-datos/pruebas/la-caja.prueba.ts`; aquí, que una persona lo ve y lo hace.
 */
const TPV = 'http://localhost:5178/';
const CLAVE = 'Una frase que recuerdo, 1';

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

async function entrarEnEstook(page: Page, correo: string): Promise<void> {
  await abrirSinQueSeCaiga(page, APP);
  await page.evaluate(() => {
    try {
      window.localStorage.clear();
    } catch {
      /* en navegación privada no se puede, y no pasa nada */
    }
  });
  await abrirSinQueSeCaiga(page, APP);
  await escribirLaContrasena(page, correo, CLAVE);
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15_000 });
}

/** Vuelve a la sala de la caja con su PIN: lo que ha cambiado por la API se lee al entrar. */
async function entrarEnLaCajaOtraVez(page: Page, pin: string): Promise<void> {
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await page.keyboard.type(pin);
  await verLasMesas(page);
}

test('la caja: abrirla, cobrar en efectivo y dividido, el cajón, «Cómo va», cerrarla y verla en Estook', async ({
  page,
  request,
}, info) => {
  test.setTimeout(180_000);
  // Con CAPTURAS_DE_LA_CAJA=1 deja una foto de cada pantalla.
  const foto = async (paso: string) => {
    if (process.env['CAPTURAS_DE_LA_CAJA'] === undefined) return;
    await page.screenshot({ path: info.outputPath(`${paso}.png`), fullPage: true });
  };

  // ── La cuenta: nueva y de la casa, que es quien puede llevar la empresa de pruebas ──
  const correo = `caja-r3-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar Caja');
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
    motivo: 'La prueba de la caja',
  });
  // De la casa no paga: al recargar ya no se le pide el plan, y cae en el alta, dentro de su local.
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /¿Cómo te llamas\?|¿Qué tipo de local tienes\?|¿Dónde está tu local\?/,
    { timeout: 20_000 },
  );
  await sinElAlta(page);
  // El local nace al terminar el alta.
  const yo = await consultarEnLaApi<{ local: { id: string } }>(request, token, 'quien_soy');
  await ejecutarEnLaApi(request, admin, 'admin_poner_la_empresa_de_pruebas', {
    local_id: yo.local.id,
  });
  await ejecutarEnLaApi(request, token, 'poner_las_series', {
    ticket: 'T-CJ',
    factura: 'F-CJ',
    rectificativa: 'R-CJ',
    otro_programa: false,
  });

  // ── La carta, la caja con su cajón y dos mesas pedidas, por la API ──
  const plato: Record<string, string> = {};
  for (const [seccion, nombre, precio] of [
    ['Entrantes', 'Croquetas', 900],
    ['Principales', 'Entrecot', 2200],
  ] as const) {
    const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
      request,
      token,
      'crear_seccion',
      { nombre: seccion },
    );
    const hechos = await ejecutarEnLaApi<{ creados: { platoId: string }[] }>(
      request,
      token,
      'crear_platos',
      { seccion_id: seccionId, platos: [{ nombre, precio_centimos: precio }] },
    );
    plato[nombre] = hechos.creados[0]?.platoId ?? '';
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
  const { zonaId } = await ejecutarEnLaApi<{ zonaId: string }>(
    request,
    enLaCaja,
    'crear_zona_de_sala',
    { nombre: 'Salón' },
  );
  for (const x of [60, 300]) {
    const { mesaId } = await ejecutarEnLaApi<{ mesaId: string }>(request, enLaCaja, 'crear_mesa', {
      zona_id: zonaId,
      x,
      y: 60,
    });
    const cuenta = crypto.randomUUID();
    await ejecutarEnLaApi(request, enLaCaja, 'abrir_mesa', {
      cuenta_id: cuenta,
      mesa_id: mesaId,
      personas: 2,
    });
    // Dos croquetas y un entrecot: 40,00 €.
    await ejecutarEnLaApi(request, enLaCaja, 'pedir', {
      cuenta_id: cuenta,
      platos: [
        { id: crypto.randomUUID(), plato_id: plato['Croquetas'], pase: 1, cantidad: 2 },
        { id: crypto.randomUUID(), plato_id: plato['Entrecot'], pase: 2 },
      ],
    });
    // En sala se cobra lo mandado (0167): como en el TPV, se manda.
    await ejecutarEnLaApi(request, enLaCaja, 'mandar_a_cocina', { cuenta_id: cuenta });
    // Y ya han comido (0170): con algo por servir, la mesa no se libera al cobrarla.
    await laMesaHaComido(request, enLaCaja, cuenta, [2]);
  }
  // El local libera la mesa al cobrar (0170: desmarcado de fábrica).
  await liberarAlCobrar(request, enLaCaja);

  // ── Abrir caja, desde el botón de al lado de Fichar ──
  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, llave);
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Abrir caja', exact: true }).click();
  await expect(page.getByText('Teclea tu PIN')).toBeVisible();
  await foto('01-el-pin');
  await page.keyboard.type(pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click();

  // El primer día se cuenta: tres billetes de 50.
  await expect(page.getByRole('heading', { name: '¿Con cuánto empiezas?' })).toBeVisible({
    timeout: 15_000,
  });
  for (let i = 0; i < 3; i += 1) {
    await page.getByRole('button', { name: 'Uno más de 50 €', exact: true }).click();
  }
  await foto('02-abrir-contando');
  await page.getByRole('button', { name: /^Abrir caja con 150,00/ }).click();
  await expect(page.getByRole('heading', { name: /^Caja abierta con 150,00/ })).toBeVisible({
    timeout: 15_000,
  });
  await foto('03-caja-abierta');
  await page.getByRole('button', { name: 'Seguir', exact: true }).click();

  // ── Cobrar la mesa 1 en efectivo: le dan 50 y el cambio son 10 ──
  await verLasMesas(page);
  await page.getByRole('button', { name: /^Mesa 1: / }).click({ timeout: 15_000 });
  await page
    .getByRole('dialog', { name: 'Mesa 1' })
    .getByRole('button', { name: 'Cobrar', exact: true })
    .click();
  const cobrar = page.getByRole('region', { name: 'Cobrar' });
  await expect(cobrar.getByText('¿Cómo paga?')).toBeVisible({ timeout: 15_000 });
  await expect(cobrar).toContainText('40,00');
  await foto('04-como-paga');
  await comoPaga(page, 'Efectivo');
  // Sin decir con cuánto paga no se cobra: el cambio saldría mal (0260).
  await expect(cobrar.getByRole('button', { name: /^Cobrar 40,00/ })).toBeDisabled();
  await conCuantoPaga(page, '50 €');
  await expect(cobrar.getByText('Cambio', { exact: true })).toBeVisible();
  await expect(cobrar).toContainText('10,00');
  await foto('04-cobrar-en-efectivo');
  await page.getByRole('button', { name: /^Cobrar y dar 10,00/ }).click();
  // **El PIN de quien cobra, siempre** (Richi, 30-dic), y uno que no es no abre nada.
  await tecleaSuPin(page, pin === '000000' ? '111111' : '000000');
  await expect(page.getByRole('region', { name: 'Quién cobra' }).getByRole('alert')).toBeVisible({
    timeout: 15_000,
  });
  await tecleaSuPin(page, pin, foto);
  await expect(page.getByText(/T-CJ-\d{4}-000001/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Mesa 1 · cobrada' })).toBeVisible();
  await expect(page.getByText('Cambio', { exact: true })).toBeVisible();
  await foto('05-cobrado');
  await page.getByRole('button', { name: 'Listo · la mesa queda libre' }).click();
  await expect(page.getByRole('button', { name: /^Mesa 1: Libre/ })).toBeVisible({
    timeout: 15_000,
  });

  // ── La mesa 2, dividida: 20 en efectivo y el resto con tarjeta, en un ticket ──
  await page.getByRole('button', { name: /^Mesa 2: / }).click();
  await page
    .getByRole('dialog', { name: 'Mesa 2' })
    .getByRole('button', { name: 'Cobrar', exact: true })
    .click();
  await comoPaga(page, 'Dividir');
  await page.getByRole('button', { name: 'Efectivo y tarjeta', exact: true }).click();
  await expect(page.getByText('Con tarjeta, el resto')).toBeVisible();
  await foto('06-cobrar-dividido');
  await page.getByRole('button', { name: /^Tarjeta cobrada · faltan 20,00/ }).click();
  await expect(page.getByText(/^Y 20,00\s€ con tarjeta, en el mismo ticket$/)).toBeVisible();
  await pagaEnEfectivo(page, { con: 'Justo', boton: /^Cobrar 20,00/, pin });
  await expect(page.getByText(/T-CJ-\d{4}-000002/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Listo · la mesa queda libre' }).click();
  await expect(page.getByRole('button', { name: /^Mesa 2: Libre/ })).toBeVisible({
    timeout: 15_000,
  });

  // ── Abrir el cajón: sacar 15 € para una compra ──
  // «Caja abierta» en el PC, «Caja» en la tablet de pie (0162).
  const laCaja = page.getByRole('button', { name: /^Caja( abierta)?$/ });
  await laCaja.click();
  await foto('07-el-menu-de-la-caja');
  await page.getByRole('menuitem', { name: 'Abrir el cajón' }).click();
  await page
    .getByRole('group', { name: 'Para qué se abre' })
    .getByRole('button', { name: 'Sacar', exact: true })
    .click();
  await page.getByLabel('Cuánto').fill('15');
  await page.getByRole('button', { name: 'Compras', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Compras', pressed: true })).toBeVisible();
  await foto('08-abrir-el-cajon');
  await page.getByRole('button', { name: /^Sacar 15,00/ }).click();
  // Siempre con el PIN (0179): así se sabe quién lo abrió.
  await expect(page.getByText('Teclea tu PIN')).toBeVisible();
  await page.keyboard.type(pin);
  await expect(page.getByText(/^A nombre de .+, a las/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Listo', exact: true }).click();

  // ── Tickets, las ventas de hoy (M20C · 1, 0156): 80,00 € con IVA, 60 en efectivo y 20 con tarjeta ──
  await page.getByRole('button', { name: 'Tickets y facturas' }).click();
  const lasVentas = page.getByRole('main');
  await expect(lasVentas.getByText('Hoy · con IVA')).toBeVisible({ timeout: 15_000 });
  await expect(lasVentas).toContainText('80,00');
  await expect(lasVentas).toContainText('60,00');
  await expect(lasVentas).toContainText('2 tickets');
  await foto('09a-las-ventas-de-hoy');
  // El de la mesa 1, en efectivo: «⋯», «Cambiar la forma de pago» y cómo quedaría la caja. Sin
  // cambiarlo: lo que sigue cuenta el cajón (cambiarla lo prueba `las-ventas-de-hoy.prueba.ts`).
  // En el escritorio es una fila de la tabla; en el móvil, una tarjeta con su botón «Abrir …».
  await page
    .getByRole('row')
    .filter({ hasText: /T-CJ-\d{4}-000001/ })
    .or(page.getByRole('button', { name: /^Abrir T-CJ-\d{4}-000001$/ }))
    .click();
  await page.getByRole('button', { name: 'Más' }).click();
  await page.getByRole('button', { name: 'Cambiar la forma de pago' }).click();
  const cambiar = page.getByRole('dialog', { name: 'Cambiar la forma de pago' });
  await expect(cambiar).toContainText('Así queda la caja de hoy');
  await expect(cambiar.getByRole('button', { name: 'Cambiar a tarjeta' })).toBeVisible();
  await foto('09b-cambiar-la-forma-de-pago');
  await page.keyboard.press('Escape');
  await expect(cambiar).toHaveCount(0);
  await page.getByRole('button', { name: 'Sala', exact: true }).click();

  // ── «Cómo va»: 150 de fondo + 40 + 20 en efectivo − 15 sacados ──
  // Y con algo devuelto con tarjeta, lo que pone el datáfono, también en negativo (0226). La cuenta la
  // prueba `el-datafono-al-cerrar.prueba.ts`; aquí, que se lee y cabe.
  // Suelta: si coincide con otra lectura viajan juntas, y esta ruta no la vería.
  await consultasSueltas(page);
  await page.route('**/consultas/como_va_la_caja**', async (ruta) => {
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.json()) as { datos: Record<string, unknown> };
    cuerpo.datos['tarjetaDevuelta'] = 123_456;
    await ruta.fulfill({ response: respuesta, json: cuerpo });
  });
  await laCaja.click();
  await page.getByRole('menuitem', { name: 'Cómo va' }).click();
  await expect(page.getByRole('heading', { name: 'Cajón 1 · cómo va' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('Debería haber en el cajón')).toBeVisible();
  await expect(page.getByRole('main')).toContainText('195,00');
  await expect(page.getByText('Devuelto con tarjeta')).toBeVisible();
  await expect(page.getByText('En el datáfono')).toBeVisible();
  await expect(page.getByRole('main')).toContainText(/[-−]1\.?214,56/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await foto('09-como-va');
  await page.unroute('**/consultas/como_va_la_caja**');

  // ── Cerrar caja: contar (195 €), lo de mañana y el resultado. La tarjeta no se cuenta (11-nov) ──
  await laCaja.click();
  await page.getByRole('menuitem', { name: 'Cerrar caja' }).click();
  await expect(page.getByText('Lo que debería haber sale al final.')).toBeVisible({
    timeout: 15_000,
  });
  for (const [billete, cuantos] of [
    ['50 €', 3],
    ['20 €', 2],
    ['5 €', 1],
  ] as const) {
    for (let i = 0; i < cuantos; i += 1) {
      await page.getByRole('button', { name: `Uno más de ${billete}`, exact: true }).click();
    }
  }
  await foto('10-cerrar-contar');
  await page.getByRole('button', { name: 'Seguir', exact: true }).click();
  await expect(page.getByText(/datáfono/i)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Fondo para mañana' })).toBeVisible();
  await expect(page.getByLabel('Se queda en el cajón')).toHaveValue('150,00');
  await foto('12-cerrar-para-manana');
  await page.getByRole('button', { name: 'Cerrar caja y ver el resultado' }).click();
  await expect(page.getByRole('heading', { name: 'Caja cerrada' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('Efectivo · cuadra')).toBeVisible();
  await expect(page.getByText(/datáfono/i)).toHaveCount(0);
  await expect(page.getByText(/Era la última caja abierta: el día queda cerrado/)).toBeVisible();
  await foto('13-caja-cerrada');
  await page.getByRole('button', { name: 'Listo', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Abrir caja', exact: true })).toBeVisible({
    timeout: 15_000,
  });

  // ── En Estook: Cierres de caja, solo para ver (vincular cerró la sesión: se vuelve a entrar) ──
  await entrarEnEstook(page, correo);
  await abrirSinQueSeCaiga(page, `${APP}#/servicio/cierres`);
  await expect(page.getByRole('heading', { level: 1, name: 'Cierres de caja' })).toBeVisible({
    timeout: 15_000,
  });
  // El calendario del mes (0240): hoy cuadra, y a su lado lo que entró. Dentro, el día entero.
  await expect(page.getByRole('button', { name: /, cuadra$/i })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Sala y barra')).toBeVisible();
  await expect(page.getByText('80,00 €').first()).toBeVisible();
  const elDia = page.getByRole('button', { name: /^Ver el \S+ entero$/ });
  await expect(page.getByLabel('Total facturado')).toHaveCount(0);
  await foto('14-cierres-de-caja');
  await elDia.click();
  await expect(page).toHaveURL(/dia=\d{4}-\d{2}-\d{2}/);
  const elDiaAbierto = /dia=(\d{4}-\d{2}-\d{2})/.exec(page.url())?.[1] ?? '';
  // El día, como la maqueta de la 0193: lo vendido arriba y el cuadre de cada caja, con su cajón.
  await abrirElCuadre(page);
  await expect(page.getByText('Sacado')).toBeVisible();
  await expect(page.getByText('Se quedó para mañana')).toBeVisible();
  await foto('15-un-dia-de-caja');

  // Su Z en PDF, y sus tickets: los cobros de esa caja, con lo entregado y el cambio (0145).
  await expect(page.getByRole('button', { name: /^Descargar (el|su) Z$/ })).toBeVisible();
  await page.getByRole('button', { name: 'Sus tickets' }).click();
  await expect(page).toHaveURL(/#\/negocio\/dinero\/cobros\?caja=/);
  const losCobros = page.getByRole('list', { name: 'Los cobros' });
  await expect(losCobros.getByRole('listitem')).toHaveCount(2, { timeout: 15_000 });
  await expect(losCobros).toContainText('entregó 50,00 €, cambio 10,00 €');
  await foto('17-sus-tickets');

  // Negocio › Dinero › Cobros: lo de hoy, con lo de cada forma arriba (0242), y sus cinco vistas.
  await abrirSinQueSeCaiga(page, `${APP}#/negocio/dinero/cobros?periodo=dia`);
  const deCadaForma = page.getByRole('region', { name: 'Cobrado de cada forma' });
  await expect(deCadaForma).toContainText(/Tarjeta\s*20\s€/, { timeout: 15_000 });
  await expect(deCadaForma).toContainText(/Efectivo\s*60\s€/);
  for (const pestana of ['Lo que queda', 'Ventas', 'Cobros', 'Tickets y facturas', 'Gestoría']) {
    await expect(page.getByRole('tab', { name: pestana, exact: true })).toBeVisible();
  }
  await foto('18-los-cobros');

  // Y el día, cerrado por la caja: en Jornadas no se ofrece cerrarlo a mano.
  await abrirSinQueSeCaiga(page, `${APP}#/servicio/jornada`);
  await expect(page.getByText('Ventas, sin IVA')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Cerrar el día' })).toHaveCount(0);
  await foto('16-jornadas');
  // La dirección de antes, que llevan los avisos guardados, abre el mismo día.
  await abrirSinQueSeCaiga(page, `${APP}#/servicio/jornada/cierre?dia=${elDiaAbierto}`);
  await expect(page).toHaveURL(/#\/servicio\/cierres\?dia=\d{4}-\d{2}-\d{2}/);
  await abrirElCuadre(page);
});

/**
 * **El cuadre de la caja** del día (0193): en el ordenador, a la vista con su cajón; en el móvil,
 * plegado, y se abre (con su Z y sus tickets dentro).
 */
async function abrirElCuadre(page: Page): Promise<void> {
  const titulo = page.getByRole('heading', { name: /El cuadre de la caja · Cajón 1/ });
  const plegado = page.locator('summary', { hasText: 'El cuadre de la caja' });
  await expect(titulo.or(plegado)).toBeVisible({ timeout: 15_000 });
  if (await plegado.isVisible()) await plegado.click();
}

/** Entrar en Estook por la API, con la contraseña de la cuenta nueva: vincular cierra la sesión. */
async function otraSesion(request: APIRequestContext, correo: string): Promise<string> {
  const r = await request.post(`${API}/v1/comandos/entrar`, {
    headers: { 'x-idempotencia': `entrar-${String(Date.now())}-${String(Math.random())}` },
    data: { correo, contrasena: CLAVE },
  });
  return ((await r.json()) as { datos: { token: string } }).datos.token;
}

/** Entrar con el PIN en un aparato, por la API: su token del TPV. */
async function enElAparato(
  request: APIRequestContext,
  llave: string,
  pin: string,
): Promise<string> {
  const dentro = (await (
    await request.post(`${API}/v1/comandos/entrar_con_pin`, {
      headers: { 'x-idempotencia': `pin-${String(Date.now())}-${String(Math.random())}` },
      data: { llave, pin },
    })
  ).json()) as { datos: { turno: string } };
  return `tpv.${dentro.datos.turno}.${llave}`;
}

test('cobrar en la mesa: el comandero cobra con tarjeta y deja el efectivo, y la caja lo cobra con un PIN', async ({
  browser,
  page,
  request,
}, info) => {
  test.setTimeout(180_000);
  const foto = async (donde: Page, paso: string) => {
    if (process.env['CAPTURAS_DE_LA_CAJA'] === undefined) return;
    await donde.screenshot({ path: info.outputPath(`${paso}.png`), fullPage: true });
  };

  // ── Una cuenta de la casa, con la empresa de pruebas, su carta y tres mesas pedidas ──
  const correo = `mesa-r3-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar Mesa');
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
    motivo: 'La prueba de cobrar en la mesa',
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
    ticket: 'T-MS',
    factura: 'F-MS',
    rectificativa: 'R-MS',
    otro_programa: false,
  });
  const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
    request,
    token,
    'crear_seccion',
    { nombre: 'Principales' },
  );
  const hechos = await ejecutarEnLaApi<{ creados: { platoId: string }[] }>(
    request,
    token,
    'crear_platos',
    { seccion_id: seccionId, platos: [{ nombre: 'Entrecot', precio_centimos: 2000 }] },
  );
  const entrecot = hechos.creados[0]?.platoId ?? '';
  const caja = await ejecutarEnLaApi<{ llave: string; tuPinNuevo: string }>(
    request,
    token,
    'vincular_el_primer_aparato',
    { local_id: yo.local.id, funcion: 'caja', nombre: 'Caja 1', cajon_nuevo: 'Cajón 1' },
  );
  const pin = caja.tuPinNuevo;
  const enLaCaja = await enElAparato(request, caja.llave, pin);
  const elTurno = crypto.randomUUID();
  await ejecutarEnLaApi(request, enLaCaja, 'abrir_caja', {
    turno_id: elTurno,
    contado: { '5000': 2 },
  });
  const { zonaId } = await ejecutarEnLaApi<{ zonaId: string }>(
    request,
    enLaCaja,
    'crear_zona_de_sala',
    { nombre: 'Salón' },
  );
  const cuentas: string[] = [];
  const mesas: string[] = [];
  for (const x of [60, 300, 540]) {
    const { mesaId } = await ejecutarEnLaApi<{ mesaId: string }>(request, enLaCaja, 'crear_mesa', {
      zona_id: zonaId,
      x,
      y: 60,
    });
    const cuenta = crypto.randomUUID();
    await ejecutarEnLaApi(request, enLaCaja, 'abrir_mesa', {
      cuenta_id: cuenta,
      mesa_id: mesaId,
      personas: 2,
    });
    // Dos entrecots: 40,00 €.
    await ejecutarEnLaApi(request, enLaCaja, 'pedir', {
      cuenta_id: cuenta,
      platos: [{ id: crypto.randomUUID(), plato_id: entrecot, pase: 1, cantidad: 2 }],
    });
    // En sala se cobra lo mandado (0167): como en el TPV, se manda.
    await ejecutarEnLaApi(request, enLaCaja, 'mandar_a_cocina', { cuenta_id: cuenta });
    // Y ya han comido (0170): con algo por servir, la mesa no se libera al cobrarla.
    await laMesaHaComido(request, enLaCaja, cuenta);
    cuentas.push(cuenta);
    mesas.push(mesaId);
  }
  // El local libera la mesa al cobrar (0170: desmarcado de fábrica).
  await liberarAlCobrar(request, enLaCaja);
  const comandero = await ejecutarEnLaApi<{ llave: string }>(
    request,
    await otraSesion(request, correo),
    'vincular_el_primer_aparato',
    { local_id: yo.local.id, funcion: 'comandero', nombre: 'Móvil de Lucía' },
  );

  // El comandero es para quien ha fichado (0115): Lucía ficha la entrada en la caja.
  await request.post(`${API}/v1/comandos/fichar_en_la_caja`, {
    headers: { 'x-idempotencia': `fichar-${unico(info)}` },
    data: { llave: caja.llave, pin, que: 'entrada' },
  });

  // ── El comandero, en su propio navegador ──
  const otro = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const movil = await otro.newPage();
  await abrirSinQueSeCaiga(movil, TPV);
  await movil.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, comandero.llave);
  await abrirSinQueSeCaiga(movil, TPV);
  await expect(movil.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await movil.keyboard.type(pin);
  const sinFichar = movil.getByRole('button', { name: 'Entrar sin fichar' });
  if (await sinFichar.isVisible({ timeout: 3_000 }).catch(() => false)) await sinFichar.click();

  // La mesa 1, con tarjeta, en la mesa: el datáfono de siempre, y «Cobrado con tarjeta».
  await verLasMesas(movil);
  await movil.getByRole('button', { name: /^Mesa 1: / }).click({ timeout: 15_000 });
  await movil
    .getByRole('dialog', { name: 'Mesa 1' })
    .getByRole('button', { name: 'Cobrar', exact: true })
    .click();
  await comoPaga(movil, 'Tarjeta');
  await foto(movil, '20-comandero-tarjeta');
  await movil.getByRole('button', { name: 'Cobrado con tarjeta' }).click();
  await expect(movil.getByText(/T-MS-\d{4}-000001/)).toBeVisible({ timeout: 15_000 });
  await movil.getByRole('button', { name: 'Listo · la mesa queda libre' }).click();

  // La mesa 2, en efectivo: con cuánto paga y a la caja, a su nombre (0260).
  await movil.getByRole('button', { name: /^Mesa 2: / }).click({ timeout: 15_000 });
  await movil
    .getByRole('dialog', { name: 'Mesa 2' })
    .getByRole('button', { name: 'Cobrar', exact: true })
    .click();
  await comoPaga(movil, 'Efectivo');
  await conCuantoPaga(movil, '50 €');
  await foto(movil, '21-comandero-efectivo');
  await movil.getByRole('button', { name: 'Llevar a la caja', exact: true }).click();
  await expect(movil.getByRole('heading', { name: 'Lleva 50 € a la caja' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(movil.getByText('Cambio', { exact: true })).toBeVisible();
  await foto(movil, '22-comandero-dejado');
  await movil.getByRole('button', { name: 'Listo', exact: true }).click();
  await expect(
    movil.getByRole('button', { name: /^Mesa 2: .*cobro pendiente en la caja/ }),
  ).toBeVisible({
    timeout: 15_000,
  });
  // Y en su «Ahora», lo primero: que lo lleve.
  await movil.getByRole('tab', { name: /^Ahora/ }).click();
  await expect(movil.getByText('Lleva 50 € a la caja')).toBeVisible({ timeout: 15_000 });
  await foto(movil, '22b-comandero-ahora');
  await otro.close();

  // ── La caja, abierta: lo que trae Lucía y su cambio ya puestos, y el PIN de quien cobra ──
  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, caja.llave);
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await page.keyboard.type(pin);
  await verLasMesas(page);
  await page
    .getByRole('button', { name: /^Mesa 2: .*cobro pendiente en la caja/ })
    .click({ timeout: 15_000 });
  await page
    .getByRole('dialog', { name: 'Mesa 2' })
    .getByRole('button', { name: /^Cobrar 40,00\s€ en efectivo.*Lucía trae 50 €/ })
    .click();
  // Ni «¿Cómo paga?» otra vez, ni con cuánto: ya lo dijo Lucía en su móvil (Richi, 30-dic).
  await expect(page.getByText('Lucía trae 50 €')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('¿Cómo paga?')).toHaveCount(0);
  await expect(page.getByText('Cambio', { exact: true })).toBeVisible();
  await foto(page, '23-caja-lo-que-trae');
  await page.getByRole('button', { name: /^Cobrar y dar 10,00/ }).click();
  await tecleaSuPin(page, pin);
  await expect(page.getByText(/T-MS-\d{4}-000002/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Mesa 2 · cobrada' })).toBeVisible();
  await foto(page, '25-caja-cobrado');
  await page.getByRole('button', { name: 'Listo · la mesa queda libre' }).click();
  await expect(page.getByRole('button', { name: /^Mesa 2: Libre/ })).toBeVisible({
    timeout: 15_000,
  });

  // ── Y desde la pantalla del PIN, **con la caja cerrada**: la mesa 3, que deja el comandero ──
  // Lo que vio Richi el 14-nov: salía «Falta algo por rellenar» al cobrar. Ahora la caja se abre
  // ahí mismo, antes de pedir nada, como al cobrar una mesa.
  await ejecutarEnLaApi(request, await enElAparato(request, caja.llave, pin), 'cerrar_caja', {
    turno_id: elTurno,
    contado: { '5000': 2, '2000': 2 },
    datafono: null,
    para_manana: 10000,
  });
  await ejecutarEnLaApi(
    request,
    await enElAparato(request, comandero.llave, pin),
    'dejar_el_cobro_en_la_caja',
    {
      pendiente_id: crypto.randomUUID(),
      cuenta_id: cuentas[2],
      que: 'toda',
      importe: 4000,
      ya_pagado: [{ forma: 'tarjeta', importe: 1000 }],
    },
  );
  await tocarEnElTpv(page, /: bloquear$/);
  const elPendiente = page.getByRole('button', { name: /^Mesa 3.*30,00/ });
  await expect(elPendiente).toBeVisible({ timeout: 90_000 });
  await foto(page, '26-la-puerta-con-pendientes');
  await elPendiente.click();
  await expect(page.getByText('Cobrar Mesa 3', { exact: true })).toBeVisible();
  await page.keyboard.type(pin);
  const entrar = page.getByRole('button', { name: 'Entrar sin fichar' });
  if (await entrar.isVisible({ timeout: 3_000 }).catch(() => false)) await entrar.click();
  await expect(page.getByText('Abre la caja para cobrar')).toBeVisible({ timeout: 15_000 });
  await foto(page, '27-el-pendiente-con-la-caja-cerrada');
  await page.getByRole('button', { name: 'Abrir caja', exact: true }).click();
  // **Contando los billetes, nada se monta encima de nada** (0220; lo que vio Richi el 25-dic): la lista
  // de billetes se metía debajo del recuadro «Al cerrar se quedó en el cajón». En todos los anchos.
  await page.getByRole('button', { name: 'Contar', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Billetes' })).toBeVisible();
  const elTamano = page.viewportSize();
  for (const width of [1920, 1366, 1180, 1024, 820, 768, 640, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => loQueSeMonta(page), { message: `a ${String(width)} px` })
      .toEqual({ encima: [], fuera: [] });
    if (width === 1366) await foto(page, '27b-abrir-la-caja-contando');
    if (width === 390) await foto(page, '27c-abrir-la-caja-contando-movil');
  }
  if (elTamano !== null) await page.setViewportSize(elTamano);
  for (let i = 0; i < 2; i += 1) {
    await page.getByRole('button', { name: 'Uno más de 50 €' }).click();
  }
  await page.getByRole('button', { name: /^Abrir caja con 100,00/ }).click();
  await expect(page.getByRole('heading', { name: /^Caja abierta con/ })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole('button', { name: 'Seguir' }).click();
  await expect(page.getByText('¿Con cuánto paga?')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Ya cobrado en la mesa: Tarjeta 10,00/)).toBeVisible();
  // Aquí el PIN ya se ha tecleado para esto: no se pide dos veces.
  await conCuantoPaga(page, 'Justo');
  await page.getByRole('button', { name: /^Cobrar 30,00/ }).click();
  await expect(page.getByText(/T-MS-\d{4}-000003/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Listo · la mesa queda libre' }).click();
  await expect(page.getByRole('button', { name: /^Mesa 3: Libre/ })).toBeVisible({
    timeout: 15_000,
  });

  // ── **El ticket, a mano desde la mesa** (0214): pagada y sin liberar, el botón de imprimir lo saca ──
  const otraVez = await enElAparato(request, caja.llave, pin);
  await ejecutarEnLaApi(request, otraVez, 'guardar_impresora', {
    nombre: 'Caja',
    modelo: 'Epson TM-T20III',
    direccion: '192.168.77.31:9100',
    imprime: ['caja'],
    tiene_cajon: true,
  });
  const pagada = crypto.randomUUID();
  await ejecutarEnLaApi(request, otraVez, 'abrir_mesa', {
    cuenta_id: pagada,
    mesa_id: mesas[2],
    personas: 2,
  });
  await ejecutarEnLaApi(request, otraVez, 'mandar_a_cocina', {
    cuenta_id: pagada,
    platos: [{ id: crypto.randomUUID(), plato_id: entrecot, pase: 1, cantidad: 2 }],
  });
  await ejecutarEnLaApi(request, otraVez, 'cobrar', {
    cobro_id: crypto.randomUUID(),
    cuenta_id: pagada,
    que: 'toda',
    importe: 4000,
    liberar: false,
    pagos: [{ forma: 'tarjeta', importe: 4000 }],
  });
  await entrarEnLaCajaOtraVez(page, pin);
  await page.getByRole('button', { name: /^Mesa 3: (?!Libre)/ }).click({ timeout: 15_000 });
  const laMesa = page.getByRole('dialog', { name: 'Mesa 3' });
  await laMesa.getByRole('button', { name: 'Imprimir el ticket' }).click({ timeout: 15_000 });
  await expect(laMesa.getByRole('status')).toHaveText(
    'El ticket sale por la impresora, marcado «COPIA».',
    { timeout: 15_000 },
  );
  await foto(page, '28-el-ticket-desde-la-mesa');
  // Y dentro de la comanda, el mismo botón en el mismo sitio.
  await laMesa.getByRole('button', { name: 'Pedir' }).click();
  // Al cerrarse, su botón «Ticket» sigue un instante en la pantalla: se espera a que se vaya.
  await expect(laMesa).toHaveCount(0, { timeout: 15_000 });
  const verLaCuenta = page.getByRole('button', { name: /^Ver el pedido/ });
  const elTicket = page.getByRole('button', { name: 'Imprimir el ticket' });
  await expect(elTicket.or(verLaCuenta).first()).toBeVisible({ timeout: 15_000 });
  if (await verLaCuenta.isVisible()) await verLaCuenta.click();
  await elTicket.click();
  await expect(page.getByText('El ticket sale por la impresora, marcado «COPIA».')).toBeVisible({
    timeout: 15_000,
  });
  await foto(page, '29-el-ticket-desde-la-comanda');
});

/**
 * Al abrir la caja contando: qué hay de cada lista debajo del recuadro del total, y qué se sale de su
 * lista. Se mira **cada botón, casilla e importe**, no la lista: ella cabía, y lo de dentro no.
 */
async function loQueSeMonta(page: Page): Promise<{ encima: string[]; fuera: string[] }> {
  return page.getByRole('dialog').evaluate((ventana) => {
    const recuadro = ventana.querySelector('aside')?.getBoundingClientRect();
    const listas = Array.from(ventana.querySelectorAll('section[aria-label]'));
    if (recuadro === undefined || listas.length < 2) return { encima: ['no está'], fuera: [] };
    const encima = new Set<string>();
    const fuera = new Set<string>();
    const deLaVentana = ventana.getBoundingClientRect();
    if (recuadro.left < deLaVentana.left || recuadro.right > deLaVentana.right) {
      fuera.add('el recuadro');
    }
    for (const lista of listas) {
      const nombre = lista.getAttribute('aria-label') ?? '';
      const suya = lista.getBoundingClientRect();
      for (const cosa of Array.from(lista.querySelectorAll('button, input, label, li > span'))) {
        const c = cosa.getBoundingClientRect();
        if (c.left < suya.left - 1 || c.right > suya.right + 1) fuera.add(nombre);
        if (
          c.left < recuadro.right - 1 &&
          c.right > recuadro.left + 1 &&
          c.top < recuadro.bottom - 1 &&
          c.bottom > recuadro.top + 1
        ) {
          encima.add(nombre);
        }
      }
    }
    return { encima: [...encima], fuera: [...fuera] };
  });
}
