import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { unico } from './cuenta-nueva.ts';
import {
  API,
  APP,
  CLAVE_PROPIA,
  abrirElAjuste,
  consultarEnLaApi,
  ejecutarEnLaApi,
  entrarEnLaApp,
  escribirLaContrasena,
  tokenDe,
  tokenDeAlguienNuevo,
} from './en-la-app.ts';
import { yaHaAceptado } from './al-unirse.ts';

/**
 * **Invitar por correo a quien lleva la empresa** (0284), de la pantalla de quien invita a la de quien llega: el
 * correo, la contraseña dos veces, el PIN con un botón y su Centro de control con lo suyo y nada más.
 */
async function elEnlaceDe(peticion: APIRequestContext, para: string): Promise<string> {
  const { texto } = (await (
    await peticion.get(`${API}/pruebas/ultimo-correo?para=${encodeURIComponent(para)}`)
  ).json()) as { texto: string };
  const encontrado = /#\/correo\?invitacion=\S+/.exec(texto)?.[0];
  if (encontrado === undefined) throw new Error(`A ${para} no le ha llegado la invitación`);
  return encontrado;
}

/** Nada se sale por los lados. */
async function cabeEnLaPantalla(page: Page) {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);
}

/** Elena lleva Grupo Costa entero. */
async function laDireccion(peticion: APIRequestContext) {
  const token = await tokenDe(peticion, 'elena@ejemplo.estook.com');
  await yaHaAceptado(peticion, token);
  const ella = await consultarEnLaApi<{
    locales: { id: string; nombre: string }[];
  }>(peticion, token, 'quien_soy');
  return { token, local: (nombre: string) => ella.locales.find((l) => l.nombre === nombre)?.id };
}

test('un manager de dos restaurantes: se le invita, entra, saca su PIN y ve los suyos', async ({
  page,
  request,
  browser,
}, info) => {
  test.setTimeout(120_000);
  // La base es la misma para todas las pruebas: cada vez, otra persona.
  const apellido = `Soler ${unico(info)}`;
  const suyo = `manager-${unico(info)}@correo-de-prueba.com`;
  await laDireccion(request);
  await entrarEnLaApp(page, 'elena@ejemplo.estook.com');
  const lista = await abrirElAjuste(
    page,
    'ajustes/organizacion#propietarios-y-managers',
    'Propietarios y managers',
  );
  await expect(lista.getByRole('list', { name: 'Quién lleva la empresa' })).toContainText('Elena');
  await cabeEnLaPantalla(page);

  await lista.getByRole('button', { name: 'Invitar por correo' }).click();
  const hoja = page.getByRole('dialog', { name: 'Invitar por correo' });
  await hoja.getByLabel('Su correo').fill(suyo);
  await hoja.getByLabel('Nombre').fill('Marta');
  await hoja.getByLabel('Apellidos').fill(apellido);
  // Sin decir el puesto no se manda nada.
  const enviar = hoja.getByRole('button', { name: 'Enviar la invitación' });
  await expect(enviar).toBeDisabled();
  await hoja.getByRole('radio', { name: /Área manager/ }).click();
  // Ninguno puesto de antemano: sin elegir restaurante tampoco sale.
  await expect(enviar).toBeDisabled();
  for (const nombre of ['Bar Puerto', 'Bar Playa']) {
    // Lo que se ve es el interruptor: la casilla de verdad va oculta, y en Safari un toque forzado se pierde.
    const interruptor = page.getByRole('switch', { name: nombre });
    await hoja.locator('label', { has: interruptor }).click();
    await expect(interruptor).toBeChecked();
  }
  await cabeEnLaPantalla(page);
  await enviar.click();
  await expect(lista.getByText('Invitación enviada')).toBeVisible();
  await expect(lista.getByRole('list', { name: 'Esperando a que acepte' })).toContainText(suyo);

  // ── Quien la recibe ──
  const otro = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const suya = await otro.newPage();
  await abrirSinQueSeCaiga(suya, `${APP}${await elEnlaceDe(request, suyo)}`);
  await expect(suya.getByRole('heading', { level: 1, name: 'Hola, Marta' })).toBeVisible();
  await expect(suya.getByText('Área manager · Bar Playa y Bar Puerto')).toBeVisible();
  await expect(suya.getByText(suyo)).toBeVisible();
  await cabeEnLaPantalla(suya);
  await suya.getByLabel('Tu contraseña').fill(CLAVE_PROPIA);
  await suya.getByLabel('Repítela').fill('otra cosa');
  await expect(suya.getByText('No es igual que la de arriba.')).toBeVisible();
  await suya.getByLabel('Repítela').fill(CLAVE_PROPIA);
  await suya.getByRole('button', { name: /^Unirme/ }).click();

  await expect(suya.getByRole('heading', { level: 1, name: 'Crea tu PIN' })).toBeVisible();
  // Recargar no se lo salta.
  await recargarSinQueSeCaiga(suya);
  await suya.getByRole('button', { name: /^Crear mi PIN/ }).click();
  await expect(suya.getByRole('heading', { level: 1, name: 'Este es tu PIN' })).toBeVisible();
  await expect(suya.getByRole('status', { name: /^Tu PIN es( \d){6}$/ })).toBeVisible();
  await cabeEnLaPantalla(suya);
  await suya.getByRole('button', { name: /^Ya lo tengo apuntado/ }).click();

  await expect(suya.getByRole('heading', { level: 1, name: 'Centro de control' })).toBeVisible();
  await expect(suya.getByRole('columnheader', { name: 'Bar Puerto' })).toBeVisible();
  await expect(suya.getByRole('columnheader', { name: 'Bar Playa' })).toBeVisible();
  await expect(suya.getByText('Bar Ribera')).toHaveCount(0);
  await cabeEnLaPantalla(suya);

  // ── Y Elena se lo quita: fuera en ese momento ──
  await recargarSinQueSeCaiga(page);
  const ella = lista.getByRole('listitem').filter({ hasText: apellido });
  await ella.getByRole('button', { name: 'Cambiar el acceso de Marta' }).click();
  const acceso = page.getByRole('dialog', { name: `Marta ${apellido}` });
  await expect(acceso.getByRole('switch', { name: 'Bar Puerto' })).toBeChecked();
  await expect(acceso.getByRole('switch', { name: 'Bar Ribera' })).not.toBeChecked();
  await acceso.getByRole('button', { name: 'Quitar el acceso' }).click();
  await acceso.getByRole('button', { name: 'Quitar el acceso' }).click();
  await expect(lista).toBeVisible();
  await expect(lista.getByText(apellido)).toHaveCount(0);
  await recargarSinQueSeCaiga(suya);
  await expect(suya.getByRole('button', { name: 'He olvidado mi contraseña' })).toBeVisible();
  await otro.close();
});

test('quien ya tenía cuenta acepta y entra con la suya; el enlace no sirve dos veces', async ({
  page,
  request,
}, info) => {
  const direccion = await laDireccion(request);
  const suyo = `rrhh-${unico(info)}@correo-de-prueba.com`;
  const ella = await consultarEnLaApi<{ organizacion: { id: string } }>(
    request,
    direccion.token,
    'quien_soy',
  );
  await ejecutarEnLaApi(request, direccion.token, 'invitar_persona', {
    correo: suyo,
    nombre: 'Teo',
    rol: 'rrhh',
    organizacion_id: ella.organizacion.id,
  });
  await tokenDeAlguienNuevo(request, suyo);
  await ejecutarEnLaApi(request, direccion.token, 'invitar_por_correo', {
    correo: suyo,
    nombre: 'Teo',
    rol: 'administrador_de_cuenta',
  });
  const enlace = await elEnlaceDe(request, suyo);

  await abrirSinQueSeCaiga(page, `${APP}${enlace}`);
  await expect(page.getByText('Ya tienes cuenta en Estook con este correo.')).toBeVisible();
  await expect(page.getByLabel('Tu contraseña')).toHaveCount(0);
  await page.getByRole('button', { name: /^Aceptar y entrar/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Ya llevas / })).toBeVisible();
  await page.getByRole('button', { name: /^Entrar en Estook/ }).click();
  await escribirLaContrasena(page, suyo, CLAVE_PROPIA);
  // «Ahora no»: el PIN se queda para Ajustes, y no se vuelve a ofrecer.
  await page.getByRole('button', { name: 'Ahora no' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Hola, Teo/ })).toBeVisible();
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('heading', { level: 1, name: /^Hola, Teo/ })).toBeVisible();

  await abrirSinQueSeCaiga(page, 'about:blank');
  await abrirSinQueSeCaiga(page, `${APP}${enlace}`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'No se puede abrir la invitación' }),
  ).toBeVisible();
  await expect(page.getByText(/Pide que te manden otra/)).toBeVisible();
});
