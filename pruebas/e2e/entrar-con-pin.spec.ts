import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { aceptarAlEntrar } from './al-unirse.ts';
import { cuentaNueva, unico } from './cuenta-nueva.ts';
import {
  API,
  APP,
  consultarEnLaApi,
  ejecutarEnLaApi,
  salirDeEsteAparato,
  tokenDe,
} from './en-la-app.ts';

/**
 * **Entrar en Estook con el PIN** (0200), como lo hace un camarero en su móvil: su correo, el
 * código la primera vez, su PIN, y la siguiente vez solo el PIN. Con los fallos, el bloqueo a
 * los diez, y sacar uno nuevo. Igual que la maqueta (`docs/maquetas/entrar-con-pin.html`).
 *
 * Y **quien lleva un local** (0228): también entra con su PIN, con un código cada vez.
 *
 * Lo del servidor —los topes, a quién se le pide siempre, lo que se guarda— está en
 * `base-de-datos/pruebas/entrar-con-pin.prueba.ts`.
 */
/** Elena lleva toda la empresa: puede dar cualquier puesto en cualquiera de sus locales. */
const ELENA = 'elena@ejemplo.estook.com';

interface Puesto {
  readonly rol: 'camarero' | 'jefe_de_sala' | 'gerente';
  /** En cuál de los locales de Elena, por orden. */
  readonly enElLocal: number;
}

async function darPuesto(
  peticion: APIRequestContext,
  correo: string,
  nombre: string,
  { rol, enElLocal }: Puesto,
): Promise<string> {
  const token = await tokenDe(peticion, ELENA);
  const yo = await consultarEnLaApi<{
    locales: { id: string; organizacionId: string }[];
  }>(peticion, token, 'quien_soy');
  const local = yo.locales[enElLocal];
  if (local === undefined) throw new Error('Elena tiene menos locales de los que se piden');
  const { pin } = await ejecutarEnLaApi<{ pin: string }>(peticion, token, 'invitar_persona', {
    correo,
    nombre,
    rol,
    organizacion_id: local.organizacionId,
    local_id: local.id,
  });
  return pin;
}

/** Alguien recién invitado, con sus puestos. El PIN es el del primero. */
async function alguienNuevo(
  peticion: APIRequestContext,
  nombre = 'Iris',
  puestos: readonly Puesto[] = [{ rol: 'camarero', enElLocal: 0 }],
) {
  const correo = `${nombre.toLowerCase()}-${String(Date.now())}-${String(Math.random()).slice(2, 8)}@ejemplo.estook.com`;
  const pines: string[] = [];
  for (const puesto of puestos) pines.push(await darPuesto(peticion, correo, nombre, puesto));
  return { correo, pin: pines[0] ?? '', pines };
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
async function estaDentro(page: Page, nombre = 'Iris') {
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole('heading', { level: 1 })).toContainText(nombre, { timeout: 15_000 });
}

async function salir(page: Page) {
  await abrirSinQueSeCaiga(page, `${APP}#/ajustes/cuenta`);
  await salirDeEsteAparato(page);
  await expect(page.locator('main.puerta')).toBeVisible();
}

/** Dentro otra vez, y donde lo dejó: en su cuenta, que es desde donde salió. */
async function haVuelto(page: Page) {
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole('button', { name: /^Salir/ })).toBeVisible({ timeout: 15_000 });
}

/** Escribe el código que le acaba de llegar, y lo devuelve. */
async function elCodigoDelCorreo(page: Page, peticion: APIRequestContext, correo: string) {
  await expect(page.getByRole('heading', { level: 1, name: 'Mira tu correo' })).toBeVisible();
  const codigo = /es: (\d{6})/.exec(await elUltimoCorreo(peticion, correo))?.[1] ?? '';
  expect(codigo).not.toBe('');
  await page.getByLabel('El código').fill(codigo);
  await expect(page.getByRole('heading', { level: 1, name: 'Teclea tu PIN' })).toBeVisible();
  return codigo;
}

/** La contraseña y Google, a la vista en cada pantalla del PIN: nadie se queda sin salida. */
async function hayOtraSalida(page: Page) {
  await expect(page.getByRole('button', { name: 'Entrar con contraseña' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar con Google' })).toBeVisible();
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
  await aceptarAlEntrar(page);

  // ── La siguiente vez, su nombre y el teclado: ni correo ni código ──
  await abrirSinQueSeCaiga(page, `${APP}#/ajustes/cuenta`);
  await salirDeEsteAparato(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Iris' })).toBeVisible();
  await cabeALoAncho(page);

  // ── Diez fallos: dice cuántos quedan, y se bloquea ──
  const otro = pin === '000000' ? '111111' : '000000';
  for (let quedan = 9; quedan > 0; quedan--) {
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
  await expect(page.getByRole('button', { name: 'He olvidado mi contraseña' })).toBeVisible();
  await hayOtraSalida(page);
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
  await salirDeEsteAparato(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Iris' })).toBeVisible();
  await page.keyboard.type(nuevo);
  // Sigue donde estaba, en su cuenta.
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole('button', { name: /^Salir/ })).toBeVisible({ timeout: 15_000 });
});

test('un gerente entra con el código de su correo y su PIN, y la siguiente vez también', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const { correo, pin } = await alguienNuevo(request, 'Greta', [{ rol: 'gerente', enElLocal: 0 }]);
  await desdeSuDireccion(page);
  await abrirSinQueSeCaiga(page, APP);
  await page.getByLabel('Tu correo').fill(correo);
  await page.getByRole('button', { name: 'PIN', exact: true }).click();
  await expect(page.getByText(/te pediremos un código cada vez que entres/)).toBeVisible();
  await hayOtraSalida(page);
  await cabeALoAncho(page);
  const primero = await elCodigoDelCorreo(page, request, correo);
  await hayOtraSalida(page);
  await cabeALoAncho(page);
  await teclear(page, pin);
  await estaDentro(page, 'Greta');
  await aceptarAlEntrar(page);

  // La siguiente vez, en el mismo aparato: su correo ya puesto, y otro código.
  await salir(page);
  await expect(page.getByLabel('Tu correo')).toHaveValue(correo);
  await page.getByRole('button', { name: 'PIN', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mira tu correo' })).toBeVisible();
  // El de antes ya no sirve: un código es para un solo inicio de sesión.
  await page.getByLabel('El código').fill(primero);
  await expect(page.getByLabel('El código')).toHaveValue('');
  await expect(page.getByRole('heading', { level: 1, name: 'Mira tu correo' })).toBeVisible();
  const segundo = await elCodigoDelCorreo(page, request, correo);
  expect(segundo).not.toBe(primero);
  await teclear(page, pin);
  await haVuelto(page);
});

test('gerente en un local y jefe de sala en otro: entra con su PIN (el fallo del 26-dic)', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const { correo, pines } = await alguienNuevo(request, 'Nora', [
    { rol: 'jefe_de_sala', enElLocal: 0 },
    { rol: 'gerente', enElLocal: 1 },
  ]);
  await desdeSuDireccion(page);
  await abrirSinQueSeCaiga(page, APP);
  await page.getByLabel('Tu correo').fill(correo);
  await page.getByRole('button', { name: 'PIN', exact: true }).click();
  await elCodigoDelCorreo(page, request, correo);
  await teclear(page, pines[1] ?? '');
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 15_000 });
  await aceptarAlEntrar(page);
  // Y no se queda guardado: al salir se le vuelve a pedir el código.
  await salir(page);
  await page.getByRole('button', { name: 'PIN', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mira tu correo' })).toBeVisible();
});

test('a quien ascienden hoy, hoy se le pide el código, aunque su móvil ya estuviera confirmado', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const { correo, pin } = await alguienNuevo(request, 'Vera');
  await desdeSuDireccion(page);
  await abrirSinQueSeCaiga(page, APP);
  await page.getByLabel('Tu correo').fill(correo);
  await page.getByRole('button', { name: 'PIN', exact: true }).click();
  await elCodigoDelCorreo(page, request, correo);
  await teclear(page, pin);
  await estaDentro(page, 'Vera');
  await aceptarAlEntrar(page);
  await salir(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Hola, Vera' })).toBeVisible();

  // La hacen gerente de otro local. Su aparato la recuerda, pero ya no basta.
  await darPuesto(request, correo, 'Vera', { rol: 'gerente', enElLocal: 1 });
  await teclear(page, pin);
  await elCodigoDelCorreo(page, request, correo);
  await teclear(page, pin);
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 15_000 });
});

test('quien no tiene PIN no se queda sin salida: la contraseña está a la vista', async ({
  page,
  request,
}, info) => {
  test.setTimeout(90_000);
  await desdeSuDireccion(page);
  // Quien acaba de crear su cuenta no tiene PIN en ningún local: se lo da al vincular la caja.
  const correo = `sin-pin-${unico(info)}@ejemplo.estook.com`;
  await cuentaNueva(page, request, correo, 'Bar Sin Pin');
  await page.evaluate(() => {
    window.localStorage.clear();
  });
  await abrirSinQueSeCaiga(page, 'about:blank');
  await abrirSinQueSeCaiga(page, APP);

  await page.getByLabel('Tu correo').fill(correo);
  await page.getByRole('button', { name: 'PIN', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mira tu correo' })).toBeVisible();
  const suyo = await elUltimoCorreo(request, correo);
  expect(suyo).toContain('PIN');
  expect(suyo).not.toMatch(/es: \d{6}/);
  await hayOtraSalida(page);
  await cabeALoAncho(page);
  await page.getByRole('button', { name: 'Entrar con contraseña' }).click();
  await expect(page.getByText(correo)).toBeVisible();
  await page.getByRole('textbox', { name: 'Tu contraseña' }).fill('Una frase que recuerdo, 1');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 15_000 });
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
