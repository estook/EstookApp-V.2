import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { API, APP, consultarEnLaApi, ejecutarEnLaApi, tokenDe } from './en-la-app.ts';

/**
 * **Entrar en Estook con el PIN** (0200), como lo hace un camarero en su móvil: su correo, el
 * código la primera vez, su PIN, y la siguiente vez solo el PIN. Con los fallos, el bloqueo a
 * los seis, y sacar uno nuevo. Igual que la maqueta (`docs/maquetas/entrar-con-pin.html`).
 *
 * Lo del servidor —los topes, quién no entra así, lo que se guarda— está en
 * `base-de-datos/pruebas/entrar-con-pin.prueba.ts`.
 */
const ROSA = 'rosa@ejemplo.estook.com';

async function alguienNuevo(peticion: APIRequestContext) {
  const token = await tokenDe(peticion, ROSA);
  const yo = await consultarEnLaApi<{ organizacion: { id: string }; local: { id: string } }>(
    peticion,
    token,
    'quien_soy',
  );
  const correo = `iris-${String(Date.now())}-${String(Math.random()).slice(2, 8)}@ejemplo.estook.com`;
  const { pin } = await ejecutarEnLaApi<{ pin: string }>(peticion, token, 'invitar_persona', {
    correo,
    nombre: 'Iris',
    rol: 'camarero',
    organizacion_id: yo.organizacion.id,
    local_id: yo.local.id,
  });
  return { correo, pin };
}

/**
 * Cada prueba, desde su dirección: si no, con los tres navegadores y las demás pruebas que
 * piden correos, se gastaría el tope por dirección, que es lo que no se mira aquí.
 */
async function desdeSuDireccion(page: Page) {
  const numero = () => String(Math.floor(Math.random() * 250) + 1);
  const suya = `10.${numero()}.${numero()}.${numero()}`;
  await page.route('**/v1/comandos/pedir_*', (ruta) =>
    ruta.continue({ headers: { ...ruta.request().headers(), 'x-forwarded-for': suya } }),
  );
}

async function elUltimoCorreo(peticion: APIRequestContext, para: string): Promise<string> {
  const respuesta = await peticion.get(
    `${API}/pruebas/ultimo-correo?para=${encodeURIComponent(para)}`,
  );
  return ((await respuesta.json()) as { texto: string }).texto;
}

async function teclear(page: Page, cifras: string) {
  for (const cifra of cifras) {
    await page.getByRole('button', { name: cifra, exact: true }).click();
  }
}

/** En el Panel: ya no hay puerta, y saluda por su nombre. */
async function estaDentro(page: Page) {
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Iris/, { timeout: 15_000 });
}

/** Nada se sale por los lados. */
async function cabeALoAncho(page: Page) {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);
}

test('un camarero entra en su móvil con su PIN, y si lo olvida saca otro', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const { correo, pin } = await alguienNuevo(request);
  await desdeSuDireccion(page);
  await abrirSinQueSeCaiga(page, APP);

  // ── Sin correo no se sigue: se dice, y el cursor va a su casilla ──
  await page.getByRole('button', { name: 'PIN', exact: true }).click();
  await expect(page.getByText('Escribe primero tu correo.')).toBeVisible();
  await expect(page.getByLabel('Tu correo')).toBeFocused();
  await page.keyboard.type(correo);
  await cabeALoAncho(page);

  // ── La primera vez en este móvil: el código del correo ──
  await page.getByRole('button', { name: 'PIN', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mira tu correo' })).toBeVisible();
  await cabeALoAncho(page);
  const codigo = /es: (\d{6})/.exec(await elUltimoCorreo(request, correo))?.[1] ?? '';
  expect(codigo).not.toBe('');
  await page.getByLabel('El código').fill(codigo === '111111' ? '222222' : '111111');
  await expect(
    page
      .getByRole('alert')
      .or(page.getByText(/código/i))
      .first(),
  ).toBeVisible();
  await expect(page.getByLabel('El código')).toHaveValue('');
  // A la sexta cifra se manda solo.
  await page.getByLabel('El código').fill(codigo);

  // ── Y su PIN, con el teclado de la pantalla ──
  await expect(page.getByRole('heading', { level: 1, name: 'Teclea tu PIN' })).toBeVisible();
  await expect(page.getByText(correo)).toBeVisible();
  await cabeALoAncho(page);
  await teclear(page, pin);
  await estaDentro(page);

  // ── La siguiente vez, su nombre y el teclado: ni correo ni código ──
  await abrirSinQueSeCaiga(page, `${APP}#/ajustes/cuenta`);
  await page.getByRole('button', { name: /^Salir/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Iris' })).toBeVisible();
  await cabeALoAncho(page);

  // ── Seis fallos: dice cuántos quedan, y se bloquea ──
  const otro = pin === '000000' ? '111111' : '000000';
  for (let quedan = 5; quedan > 0; quedan--) {
    await teclear(page, otro);
    await expect(
      page.getByText(
        quedan === 1 ? 'Te queda 1 intento.' : `Te quedan ${String(quedan)} intentos.`,
      ),
    ).toBeVisible();
    await expect(page.getByText(/^PIN incorrecto\./)).toBeVisible();
  }
  await teclear(page, otro);
  await expect(page.getByRole('heading', { level: 1, name: 'PIN bloqueado' })).toBeVisible();
  await cabeALoAncho(page);

  // ── Uno nuevo, con el correo, y de ahí se entra sin escribir nada más ──
  await page.getByRole('button', { name: 'Sacar un PIN nuevo' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mira tu correo' })).toBeVisible();
  const enlace = /#\/correo\?pin=\S+/.exec(await elUltimoCorreo(request, correo))?.[0] ?? '';
  expect(enlace).not.toBe('');
  await abrirSinQueSeCaiga(page, 'about:blank');
  await abrirSinQueSeCaiga(page, `${APP}${enlace}`);
  await page.getByRole('button', { name: 'Ver mi PIN nuevo' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Tu PIN nuevo', exact: true }),
  ).toBeVisible();
  await cabeALoAncho(page);
  const nuevo = (await page.getByRole('status').textContent()) ?? '';
  expect(nuevo).toMatch(/^\d{6}$/);
  expect(nuevo).not.toBe(pin);
  await page.getByRole('button', { name: 'Entrar ya' }).click();
  await estaDentro(page);

  // ── Y el nuevo, con el teclado del ordenador ──
  await abrirSinQueSeCaiga(page, `${APP}#/ajustes/cuenta`);
  await page.getByRole('button', { name: /^Salir/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Iris' })).toBeVisible();
  await page.keyboard.type(nuevo);
  // Sigue donde estaba, en su cuenta.
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole('button', { name: /^Salir/ })).toBeVisible({ timeout: 15_000 });
});

test('quien lleva el local no entra con PIN: la pantalla dice lo mismo, y su correo se lo cuenta', async ({
  page,
  request,
}) => {
  await desdeSuDireccion(page);
  await abrirSinQueSeCaiga(page, APP);
  await page.getByLabel('Tu correo').fill(ROSA);
  await page.getByRole('button', { name: 'PIN', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mira tu correo' })).toBeVisible();
  const suyo = await elUltimoCorreo(request, ROSA);
  expect(suyo).toContain('contraseña');
  expect(suyo).not.toMatch(/\b\d{6}\b/);

  // Y vuelve atrás con su correo puesto, para entrar con la contraseña.
  await page.getByRole('button', { name: 'Atrás' }).click();
  await expect(page.getByLabel('Tu correo')).toHaveValue(ROSA);
});

test('quien entró con contraseña vuelve a su contraseña, o entra de otra forma', async ({
  page,
}) => {
  await abrirSinQueSeCaiga(page, APP);
  await page.evaluate(() => {
    window.localStorage.setItem(
      'estook.entrada',
      JSON.stringify({
        ultima: { como: 'contrasena', correo: 'rosa@ejemplo.estook.com', nombre: 'Rosa' },
        llaves: {},
      }),
    );
  });
  await abrirSinQueSeCaiga(page, APP);
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Rosa' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Tu contraseña' })).toBeVisible();
  await cabeALoAncho(page);
  await page.getByRole('button', { name: 'Entrar de otra forma' }).click();
  await expect(page.getByLabel('Tu correo')).toHaveValue('rosa@ejemplo.estook.com');
  await expect(page.getByRole('button', { name: 'Continuar con Google' })).toBeVisible();
});
