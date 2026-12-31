import { expect, test, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, APP, consultarEnLaApi, ejecutarEnLaApi, escribirLaContrasena } from './en-la-app.ts';
import { codigoAhora } from './entrar-en-el-admin.ts';
import { LA_PUERTA } from './la-puerta-del-tpv.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
} from '../../base-de-datos/semillas/claves-de-ejemplo.ts';

/**
 * **La carta en Uber Eats** (M29 · 2, la 0192; maquetas `la-carta-en-su-sitio-y-a-domicilio.html` y
 * `m29-2-el-horario-en-uber.html`), desde la pantalla, con la tienda de Uber de mentira:
 *
 *   · **Estook TPV › Integraciones**: «Horario en Uber», plegado. Sin ficha de Google no se puede
 *     usar el de Google, y el horario es tuyo: se abre el martes y «Guardar» (0199, parte 2)
 *   · **Carta › Carta online › Uber Eats**: la primera vez, «Trae tu carta de Uber Eats», con los
 *     tres platos de la tienda (nuevos en Estook) y «Traer 3 platos»
 *   · la lista: lo de Uber con su precio fijo, la comisión y lo que te queda; lo de Estook que no
 *     estaba no sale, y se marca en «Elegir platos» (0265)
 *   · **«Subir a Uber Eats»**, con sus cambios: «Subir ahora» deja la carta «Subida hoy»
 *   · de vuelta en la caja: «Guardar» otro horario lo deja «Guardado y en Uber»
 *
 * Que el precio, el IVA, lo agotado y el horario lleguen bien a Uber lo mira
 * `la-carta-en-uber.prueba.ts`; aquí, que el camino se hace de verdad en la pantalla.
 */
const TPV = 'http://localhost:5178/';

/** Con CAPTURAS_DE_UBER=1 deja una foto de cada pantalla. */
function lasFotos(page: Page, info: TestInfo) {
  return async (paso: string) => {
    if (process.env['CAPTURAS_DE_UBER'] === undefined) return;
    await page.screenshot({ path: info.outputPath(`${paso}.png`), fullPage: true });
  };
}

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

/** Un local nuevo con su carta, su caja y su tienda de Uber de mentira conectada; dentro de la caja. */
async function unLocalConUber(page: Page, request: APIRequestContext, info: TestInfo) {
  const correo = `uber-carta-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar Uber');
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  // De la casa, como la de Para llevar: sin pagar el plan, y con la empresa de pruebas de Hacienda.
  const { organizacion } = await consultarEnLaApi<{ organizacion: { id: string } }>(
    request,
    token,
    'quien_soy',
  );
  const admin = await comoAdmin(request);
  await ejecutarEnLaApi(request, admin, 'admin_de_la_casa', {
    organizacion_id: organizacion.id,
    de_la_casa: true,
    motivo: 'La prueba de la carta en Uber',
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
    ticket: 'T-UC',
    factura: 'F-UC',
    rectificativa: 'R-UC',
    otro_programa: false,
  });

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

  // La tienda de mentira: «entrar en Uber» vuelve al momento con sus dos tiendas.
  const { direccion } = await ejecutarEnLaApi<{ direccion: string }>(
    request,
    token,
    'empezar_a_conectar_uber',
    { volver_a: `${APP}#/ajustes` },
  );
  await request.get(direccion);
  const { uber } = await consultarEnLaApi<{
    uber: { conexion: { tiendas: { id: string; nombre: string }[] } | null };
  }>(request, token, 'uber_eats_del_local');
  const centro = uber.conexion?.tiendas.find((t) => t.nombre === 'IKATZ Centro');
  await ejecutarEnLaApi(request, token, 'conectar_la_tienda_de_uber', { tienda_id: centro?.id });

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
  await page.getByRole('button', { name: /^Venta rápida/ }).click();
  await expect(page.getByText('Teclea tu PIN')).toBeVisible();
  await page.keyboard.type(pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click();
  await expect(page).toHaveURL(/#\/rapida$/, { timeout: 15_000 });
  return { correo };
}

test('la carta en uber: el horario en la caja, traer la carta, la lista y subirla', async ({
  page,
  request,
}, info) => {
  test.setTimeout(180_000);
  const foto = lasFotos(page, info);
  const { correo } = await unLocalConUber(page, request, info);

  // ── Estook TPV › Integraciones › Horario en Uber ──
  await abrirSinQueSeCaiga(page, `${TPV}#/ajustes/integraciones`);
  const tarjeta = page.getByRole('region', { name: 'Uber Eats' });
  await expect(tarjeta).toContainText('Tu tienda: IKATZ Centro', { timeout: 15_000 });
  const horario = tarjeta.getByRole('button', { name: /Horario en Uber/ });
  await expect(horario).toContainText('El tuyo · sube con la carta');
  await expect(horario).toHaveAttribute('aria-expanded', 'false');
  await foto('h1-plegado');
  await horario.click();
  // Sin ficha de Google, el interruptor no se enciende y lo dice.
  await expect(tarjeta.getByRole('switch', { name: 'Usar el horario de Google' })).toBeDisabled();
  await expect(tarjeta).toContainText('Tu local no está en Google');
  const dias = tarjeta.getByRole('list', { name: 'El horario de cada día' });
  const martes = dias.getByRole('listitem').filter({ hasText: 'Martes' });
  await martes.getByRole('button', { name: 'Abrir', exact: true }).click();
  await expect(martes.getByRole('button', { name: /Martes: abierto/ })).toBeVisible({
    timeout: 15_000,
  });
  await expect(martes.getByLabel('Martes, turno 1: abre')).toHaveValue('13:00');
  // Nada se guarda hasta «Guardar»; sin la carta subida todavía, va con la primera.
  await expect(horario).toContainText('sin guardar');
  await foto('h2-el-tuyo');
  await tarjeta.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(tarjeta).toContainText('Guardado. Subirá a Uber con la carta', { timeout: 15_000 });
  await expect(tarjeta).toContainText('Carta › Carta online › Uber Eats › Subir a Uber Eats');
  await foto('h3-guardado');

  // ── Carta › Carta online › Uber Eats: la primera vez, traer la carta ──
  // La sesión de la app no sigue tras la caja: se entra con la contraseña de la cuenta nueva.
  await abrirSinQueSeCaiga(page, APP);
  await escribirLaContrasena(page, correo, 'Una frase que recuerdo, 1');
  await expect(page.locator('main.puerta')).toHaveCount(0, {
    timeout: 15_000,
  });
  await abrirSinQueSeCaiga(page, `${APP}#/carta/carta-online?en=uber`);
  const traer = page.getByRole('dialog', { name: 'Trae tu carta de Uber Eats' });
  await expect(traer).toContainText('Ya tienes 3 platos en Uber', { timeout: 20_000 });
  await expect(traer).toContainText('3 nuevos en Estook');
  await foto('c1-traer');
  await traer.getByRole('button', { name: 'Traer 3 platos' }).click();
  await expect(traer).toHaveCount(0, { timeout: 15_000 });

  // ── La lista: lo de Uber con su precio fijo; lo de Estook que no estaba, en «Elegir platos» ──
  const lista = page.getByRole('region', { name: 'Tu carta en Uber Eats' });
  await expect(lista).toContainText('Croquetas de jamón', { timeout: 15_000 });
  await expect(lista).toContainText('10,90');
  await expect(lista).toContainText('te quedan');
  // Lo traído, en la sección que tenía en Uber.
  await expect(lista.getByRole('group', { name: 'Postres' })).toContainText('Tarta de la abuela');
  // En el ordenador la lista va en columnas, como la maqueta; en el móvil, cada plato en su fila.
  const columnas = lista.getByText('En sala', { exact: true });
  if ((page.viewportSize()?.width ?? 1280) >= 1024) await expect(columnas).toBeVisible();
  else await expect(columnas).toBeHidden();
  await expect(lista.getByRole('group', { name: 'Pizzas' })).toHaveCount(0);
  await expect(lista).toContainText('2 de tu carta no se venden aquí');
  if ((page.viewportSize()?.width ?? 1280) < 1024) {
    await page.getByRole('radio', { name: 'Precio y horario' }).click();
  }
  await expect(page.getByRole('region', { name: 'Precio en Uber' })).toContainText(
    'se cambia en Estook TPV',
  );
  await expect(page.getByRole('region', { name: 'Horario en Uber' })).toContainText('Martes');
  await foto('c2-la-lista');
  await page.getByRole('button', { name: 'Elegir platos' }).first().click();
  const margarita = page.getByRole('checkbox', { name: 'Margarita en Uber Eats' });
  await expect(margarita).not.toBeChecked();
  await margarita.click();
  await expect(margarita).toBeChecked();
  await foto('c2-elegir');
  await page.getByRole('button', { name: 'Volver a Uber Eats' }).click();
  await expect(lista.getByRole('group', { name: 'Pizzas' })).toContainText('Margarita');

  // ── Subir a Uber Eats ──
  await page.getByRole('button', { name: /^Subir a Uber Eats/ }).click();
  const subir = page.getByRole('dialog', { name: 'Subir a Uber Eats' });
  await expect(subir.getByRole('list', { name: 'Lo que cambia' })).toContainText(
    'Croquetas de jamón',
  );
  await foto('c3-subir');
  await subir.getByRole('button', { name: 'Subir ahora' }).click();
  await expect(subir).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByRole('region', { name: 'La subida a Uber Eats' })).toContainText(
    /Subida hoy a las \d{2}:\d{2}/,
  );
  await expect(lista).toContainText('Subido');
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('tab', { name: /Uber Eats/ })).toHaveAttribute(
    'aria-selected',
    'true',
    { timeout: 15_000 },
  );
  await foto('c4-subida');

  // ── De vuelta en la caja: «Guardar» otro horario sube solo a Uber (0199, parte 2) ──
  await abrirSinQueSeCaiga(page, `${TPV}#/ajustes/integraciones`);
  await expect(horario).toContainText('El tuyo · en Uber', { timeout: 15_000 });
  await horario.click();
  await expect(tarjeta).toContainText('Guardado y en Uber');
  const jueves = dias.getByRole('listitem').filter({ hasText: 'Jueves' });
  await jueves.getByRole('button', { name: 'Abrir', exact: true }).click();
  await expect(tarjeta).not.toContainText('Guardado y en Uber');
  await tarjeta.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(tarjeta).toContainText('Guardado y en Uber', { timeout: 15_000 });
  await expect(jueves.getByRole('button', { name: /Jueves: abierto/ })).toBeVisible();
  await foto('h4-en-uber');
});
