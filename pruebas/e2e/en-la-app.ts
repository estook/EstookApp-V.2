import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';

/**
 * Entrar en la aplicación y hablar con la API de pruebas, para las pruebas de la
 * entrega V (los vacíos, las fotos, el oscuro y las capturas).
 *
 * Las pruebas de antes llevan cada una su `entrar`; estas cuatro comparten uno, y
 * además saben **con qué tema** entrar: el tema es del aparato (0024), vive en el
 * navegador, y se pone antes de cargar para que la primera pintura ya salga en él.
 */
export const APP = 'http://localhost:5174/';
export const API = 'http://localhost:5177/api';
export const CLAVE = 'estook en desarrollo';
/** La que se pone una persona nueva: la de los ejemplos es de antes de la regla (0227). */
export const CLAVE_PROPIA = 'Una frase que recuerdo, 1';

export type TemaDePrueba = 'claro' | 'oscuro';

/** Abre la aplicación con el aparato limpio y el tema elegido ya puesto. */
export async function abrirConTema(page: Page, tema: TemaDePrueba): Promise<void> {
  await abrirSinQueSeCaiga(page, APP);
  await page.evaluate((elTema) => {
    try {
      window.localStorage.clear();
      window.localStorage.setItem('estook.tema', elTema);
    } catch {
      /* en navegación privada no se puede, y no pasa nada */
    }
  }, tema);
  await abrirSinQueSeCaiga(page, APP);
  await expect(page.locator('html')).toHaveAttribute('data-tema', tema);
}

/**
 * Espera a que una hoja acabe de entrar. Sube en un cuarto de segundo, y quien la toca a mitad de camino puede bajar
 * el dedo en un botón y levantarlo fuera: el toque se pierde sin decir nada. Lo que late sin fin no se espera.
 */
export async function enSuSitio(hoja: Locator): Promise<void> {
  await hoja.evaluate((su) =>
    Promise.all(
      su
        .getAnimations({ subtree: true })
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
}

/**
 * La puerta, con contraseña (0200): el correo, «Contraseña», la contraseña y «Entrar». Si el
 * aparato recuerda a otra persona, antes «No soy…».
 *
 * **No espera a estar dentro.** Para eso, `main.puerta` deja de estar: mirar que ya no se lee
 * «Entra en Estook» no vale, porque la pantalla de la contraseña tiene otro título.
 */
export async function escribirLaContrasena(
  page: Page,
  correo: string,
  clave: string,
): Promise<void> {
  const suCorreo = page.getByLabel('Tu correo');
  const noSoy = page.getByRole('button', { name: /^No soy / });
  await expect(suCorreo.or(noSoy).first()).toBeVisible({ timeout: 15_000 });
  if (await noSoy.isVisible()) await noSoy.click();
  await suCorreo.fill(correo);
  await page.getByRole('button', { name: 'Contraseña', exact: true }).click();
  await page.getByRole('textbox', { name: 'Tu contraseña' }).fill(clave);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

export async function entrarEnLaApp(
  page: Page,
  correo: string,
  tema: TemaDePrueba = 'claro',
): Promise<void> {
  await abrirConTema(page, tema);
  await escribirLaContrasena(page, correo, CLAVE);
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15_000 });
}

/**
 * Desde el Centro de control (0230), entrar en uno de sus restaurantes: por su fila o por su botón, los de la
 * página y no los del menú.
 */
export async function entrarEnElRestaurante(page: Page, nombre: string): Promise<void> {
  await page
    .getByRole('main')
    .getByRole('button', { name: new RegExp(nombre) })
    .first()
    .click();
  await expect(
    page.getByRole('heading', { level: 1 }).filter({ hasText: nombre }).first(),
  ).toBeVisible({ timeout: 15_000 });
}

/** Volver al Centro de control, con el botón que está siempre en el mismo sitio. */
export function elBotonDeVolver(page: Page) {
  return page.getByRole('button', { name: /^Volver a / }).filter({ visible: true });
}

/**
 * **Que la app pida cada consulta suelta** (0085), para las pruebas que contestan una
 * consulta por su cuenta (`page.route` de `/consultas/lo_de_hoy`…): desde la 0085 lo que
 * se pide a la vez viaja junto, en `POST /consultas/varias`, y esas rutas no lo verían.
 * Es el mismo camino que con una API de antes del lote: contesta 404 y la app pregunta
 * suelto, así que lo que la prueba mira sigue siendo lo de siempre.
 */
export async function consultasSueltas(page: Page): Promise<void> {
  await page.route('**/v1/consultas/varias', (ruta) =>
    ruta.fulfill({ status: 404, body: '404 Not Found' }),
  );
}

export async function irA(page: Page, direccion: string): Promise<void> {
  await abrirSinQueSeCaiga(page, `${APP}#/${direccion}`);
  // El de la pantalla, que es el primero: Carta online enseña dentro la carta, con el suyo.
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 15_000 });
}

/**
 * Un ajuste, por su dirección (`ajustes/cuenta#pin`): se abre su sección con su hoja encima (0272).
 * Devuelve la hoja.
 */
export async function abrirElAjuste(
  page: Page,
  direccion: string,
  nombre: string | RegExp,
): Promise<Locator> {
  await irA(page, direccion);
  const hoja = page.getByRole('dialog', { name: nombre });
  await expect(hoja).toBeVisible({ timeout: 15_000 });
  return hoja;
}

/** Ajustes › Tu cuenta › «Salir de este aparato»: la fila, y el botón de su hoja. Ya en esa pantalla. */
export async function salirDeEsteAparato(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Salir de este aparato/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Salir', exact: true }).click();
}

export async function tokenDe(
  peticion: APIRequestContext,
  correo: string,
  contrasena = CLAVE,
): Promise<string> {
  const respuesta = await peticion.post(`${API}/v1/comandos/entrar`, {
    headers: { 'x-idempotencia': `v-${correo}-${Date.now()}-${Math.random()}` },
    data: { correo, contrasena },
  });
  const cuerpo = (await respuesta.json()) as { datos: { token: string } };
  return cuerpo.datos.token;
}

/** Una consulta a pelo. Devuelve los datos, o falla la prueba diciendo qué contestó. */
export async function consultarEnLaApi<T>(
  peticion: APIRequestContext,
  token: string,
  nombre: string,
  parametros: Record<string, string> = {},
): Promise<T> {
  const consulta = new URLSearchParams(parametros).toString();
  const respuesta = await peticion.get(`${API}/v1/consultas/${nombre}?${consulta}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const cuerpo = (await respuesta.json()) as { datos?: T; error?: unknown };
  expect(respuesta.status(), `${nombre}: ${JSON.stringify(cuerpo.error)}`).toBe(200);
  return cuerpo.datos as T;
}

/** Un comando a pelo. Devuelve los datos, o falla la prueba diciendo qué contestó. */
export async function ejecutarEnLaApi<T>(
  peticion: APIRequestContext,
  token: string,
  nombre: string,
  entrada: unknown,
): Promise<T> {
  const respuesta = await peticion.post(`${API}/v1/comandos/${nombre}`, {
    headers: {
      authorization: `Bearer ${token}`,
      'x-idempotencia': `${nombre}-${Date.now()}-${Math.random()}`,
    },
    data: entrada,
  });
  const cuerpo = (await respuesta.json()) as { datos?: T; error?: unknown };
  expect(respuesta.status(), `${nombre}: ${JSON.stringify(cuerpo.error)}`).toBe(200);
  return cuerpo.datos as T;
}

/**
 * Cierra la caja de un día **aunque ya esté cerrado** (M16a, 0105).
 *
 * Desde M16a un día cerrado no se vuelve a cerrar: se reabre con un motivo. Las pruebas
 * que preparan sus cifras cerrando un día concreto lo hacen en cada navegador contra la
 * misma base, y la segunda vez se encontraba el día cerrado. Así lo reabre y lo cierra
 * con lo suyo, que es lo que hacía antes volver a cerrar.
 */
export async function cerrarLaCajaDe(
  peticion: APIRequestContext,
  token: string,
  entrada: { readonly fecha: string } & Record<string, unknown>,
): Promise<void> {
  const cabeceras = (nombre: string) => ({
    authorization: `Bearer ${token}`,
    'x-idempotencia': `${nombre}-${Date.now()}-${Math.random()}`,
  });
  const cerrar = () =>
    peticion.post(`${API}/v1/comandos/cerrar_la_caja`, {
      headers: cabeceras('cerrar_la_caja'),
      data: entrada,
    });
  let respuesta = await cerrar();
  if (respuesta.status() === 409) {
    await ejecutarEnLaApi(peticion, token, 'reabrir_la_jornada', {
      fecha: entrada.fecha,
      motivo: 'La prueba lo vuelve a cerrar con sus cifras',
    });
    respuesta = await cerrar();
  }
  expect(respuesta.status(), `cerrar_la_caja: ${await respuesta.text()}`).toBe(200);
}

/**
 * **Una caja de Estook TPV**, vinculada como en la vida (T1, 0107): quien lleva el local entra
 * con su correo y la vincula, con su cajón. Desde la 0115 **se ficha en ella**, con el botón
 * naranja. Devuelve su llave, que Estook TPV guarda en `estook.tpv.llave`.
 */
export async function vincularUnaCaja(
  peticion: APIRequestContext,
  correo: string,
  nombre: string,
): Promise<string> {
  const token = await tokenDe(peticion, correo);
  const respuesta = await peticion.get(`${API}/v1/consultas/quien_soy`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const quien = (await respuesta.json()) as { datos: { local: { id: string } } };
  const vinculado = await ejecutarEnLaApi<{ llave: string }>(
    peticion,
    token,
    'vincular_el_primer_aparato',
    { local_id: quien.datos.local.id, funcion: 'caja', nombre, cajon_nuevo: nombre },
  );
  return vinculado.llave;
}

/** Una dirección inventada, con su forma: para lo que tiene un tope por hora desde un mismo sitio. */
export function desdeOtroSitio(): string {
  const parte = () => String(Math.trunc(Math.random() * 250));
  return `10.${parte()}.${parte()}.${parte()}`;
}

/**
 * El token de **alguien recién invitado**, que solo tiene su PIN de los aparatos del
 * local: como en la vida (0109), se pone su contraseña con el enlace que le llega al
 * correo y entra con ella. Hasta la 0109 se entraba con el PIN.
 *
 * **Cada una desde su dirección** (`x-forwarded-for`), como hacen las de crear cuenta:
 * pedir el enlace tiene un tope de diez por hora desde una dirección, y todas las
 * pruebas salen del mismo ordenador.
 */
export async function tokenDeAlguienNuevo(
  peticion: APIRequestContext,
  correo: string,
): Promise<string> {
  const desde = desdeOtroSitio();
  const pedido = await peticion.post(`${API}/v1/comandos/pedir_enlace_de_contrasena`, {
    headers: {
      'x-idempotencia': `enlace-${correo}-${Date.now()}-${Math.random()}`,
      'x-forwarded-for': desde,
    },
    data: { correo },
  });
  expect(pedido.status(), await pedido.text()).toBe(200);
  const mandado = (await (
    await peticion.get(`${API}/pruebas/ultimo-correo?para=${encodeURIComponent(correo)}`)
  ).json()) as { texto: string };
  const enlace = decodeURIComponent(/#\/correo\?contrasena=(\S+)/.exec(mandado.texto)?.[1] ?? '');
  const puesta = await peticion.post(`${API}/v1/comandos/poner_contrasena_con_enlace`, {
    headers: { 'x-idempotencia': `poner-${correo}-${Date.now()}-${Math.random()}` },
    data: { enlace, contrasena: CLAVE_PROPIA },
  });
  expect(puesta.status(), await puesta.text()).toBe(200);
  const token = await tokenDe(peticion, correo, CLAVE_PROPIA);
  // Como si ya hubiera entrado una vez (0278): la primera tiene su prueba, en `lo-que-se-informa`.
  await ejecutarEnLaApi(peticion, token, 'aceptar_las_condiciones', { por: 'mi' });
  return token;
}
