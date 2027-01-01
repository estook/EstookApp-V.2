import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { recargarSinQueSeCaiga } from './abrir.ts';
import { entrarEnLaApp, irA } from './en-la-app.ts';
import { entrarEnElAdmin } from './entrar-en-el-admin.ts';
import {
  cuentaNueva,
  pagarEsencial,
  pagarPro,
  sinElAlta,
  unico,
  verElPlan,
} from './cuenta-nueva.ts';

/**
 * El pago con Stripe (entrega E2 · decisión 0048), desde la pantalla.
 *
 * Con el Stripe de mentira de la API de pruebas: su página de pago es una dirección
 * de la propia API, abrirla es pagar, y vuelve a la app como vuelve Stripe, con
 * `?pago=hecho&sesion=…`. Su aviso entra firmado por la misma puerta que el de verdad.
 *
 *   · sin pago no hay app: se elige plan, se paga y se entra al alta
 *   · Ajustes › Plan y locales: el plan, la renovación, cancelar y seguir, y la Pausa (0135)
 *   · subir se cobra hoy; bajar espera a que acabe lo pagado, se ve y se puede quitar (0227)
 *   · un cobro que falla: el aviso de arriba con los días que quedan
 *   · las cuentas de la casa lo dicen, y el admin ve quién ha pagado (en Clientes, desde A2)
 */
const API = 'http://localhost:5177/api';
/** La foto de la pantalla, para enseñarla: solo con `CON_FOTOS_DEL_PAGO=<carpeta>`. */
async function fotoSiSePide(page: Page, info: TestInfo, nombre: string) {
  const carpeta = process.env['CON_FOTOS_DEL_PAGO'];
  if (carpeta === undefined) return;
  await page.screenshot({ path: `${carpeta}/${nombre}-${info.project.name}.png` });
}

/** La tarjeta de arriba de Ajustes › Plan y locales: el plan, lo que se paga y cuándo se renueva. */
const elPlan = (page: Page) => page.getByRole('region', { name: 'Tu plan' });
const laFila = (page: Page, nombre: string) =>
  page.getByRole('button', { name: new RegExp(`^${nombre}`) });

/** La hoja de una de sus filas, abierta al tocarla. */
async function laHojaDe(page: Page, nombre: string): Promise<Locator> {
  await laFila(page, nombre).click();
  const hoja = page.getByRole('dialog', { name: nombre });
  await expect(hoja).toBeVisible();
  return hoja;
}

async function cambiarDePlan(page: Page): Promise<Locator> {
  await elPlan(page).getByRole('button', { name: 'Cambiar de plan' }).click();
  const hoja = page.getByRole('dialog', { name: 'Tu plan' });
  await expect(hoja).toBeVisible();
  return hoja;
}

const ELENA = 'elena@ejemplo.estook.com';

test('sin pago no hay app: se elige plan, se paga y se entra al alta', async ({
  page,
  request,
}, info) => {
  await cuentaNueva(page, request, `paga-${unico(info)}@correo-de-prueba.com`, 'Bar Que Paga');

  // Lo legal está, plegado: la renovación y cómo cancelar.
  await page.getByText('Cómo funciona el pago').click();
  await expect(page.getByText(/se renueva\s+sola/)).toBeVisible();

  // Los cuatro, iguales y a la vista (0235). Se contratan Gestión y Pro; los otros dicen «Próximamente».
  await expect(page.getByRole('table', { name: 'Qué cambia de un plan a otro' })).toBeVisible();
  for (const [plan, abierto] of [
    ['Gestión', true],
    ['Esencial', false],
    ['Pay', false],
    ['Pro', true],
  ] as const) {
    await verElPlan(page, plan);
    const suyo = page
      .getByRole('list', { name: 'Los planes' })
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: new RegExp(`^${plan}`) }) });
    await expect(suyo).toBeVisible();
    await expect(suyo.getByRole('button')).toHaveCount(abierto ? 1 : 0);
    await expect(suyo.getByText('Próximamente', { exact: true }).first()).toBeVisible({
      visible: !abierto || plan === 'Pro',
    });
  }

  // En Pro, el NIF es obligatorio, y se dice antes de ir a Stripe.
  await page.getByRole('button', { name: /^(Elegir|Probar) Pro/ }).click();
  await page.getByRole('button', { name: /^(Pagar \d|Poner la tarjeta)/ }).click();
  await expect(page.getByText('Escribe el NIF o CIF.')).toBeVisible();
  await page.getByRole('button', { name: 'Volver a los planes' }).click();
  await pagarPro(page);
});

test('Ajustes › Plan y locales: el plan, la renovación, cancelar y seguir', async ({
  page,
  request,
}, info) => {
  const correo = `ajustes-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar De Ajustes');
  await pagarEsencial(page);
  await sinElAlta(page);
  // Cobrada ya, sin prueba: la Pausa no se ofrece en la prueba (0135).
  const cobrar = async () => {
    const cobro = await request.post(
      `${API}/pruebas/stripe/cobrar?correo=${encodeURIComponent(correo)}`,
    );
    expect(cobro.ok()).toBe(true);
  };
  await cobrar();

  await irA(page, 'ajustes/suscripcion');
  const suPlan = elPlan(page);
  await expect(suPlan).toContainText('Estook Esencial');
  await expect(suPlan).toContainText('39,00 € + IVA al mes · 1 restaurante');
  await expect(suPlan).toContainText(/Se renueva el|Tu prueba acaba el/);
  await expect(laFila(page, 'Tarjeta y facturas')).toContainText('Visa ···· 4242');

  const cancelar = await laHojaDe(page, 'Cancelar la suscripción');
  await cancelar.getByRole('button', { name: 'Sí, cancelar' }).click();
  await expect(cancelar).toBeHidden();
  await expect(suPlan.getByText('Cancelada')).toBeVisible();
  await expect(suPlan).toContainText(/Se cancela el|no se cobrará nada/);
  await expect(laFila(page, 'Cancelar la suscripción')).toHaveCount(0);

  await suPlan.getByRole('button', { name: 'Seguir con la suscripción' }).click();
  await expect(laFila(page, 'Cancelar la suscripción')).toBeVisible();

  // La tarjeta y las facturas, en el portal de Stripe; vuelve aquí.
  // Se espera a que el portal conteste y la app vuelva a cargar: la dirección de vuelta
  // es la misma que la de ahora, así que mirar la dirección no espera a nada.
  const delPortal = page.waitForResponse((r) => r.url().includes('/pruebas/stripe/portal'));
  const portal = await laHojaDe(page, 'Tarjeta y facturas');
  await portal.getByRole('button', { name: 'Abrirla' }).click();
  await delPortal;
  await page.waitForLoadState('load');
  await expect(page).toHaveURL(/#\/ajustes\/suscripcion$/);
  await expect(suPlan).toBeVisible();

  // Y cambiar de plan: a Pro, que con un local es Pro.
  const planes = await cambiarDePlan(page);
  await planes.getByRole('button', { name: /^Pro/ }).click();
  // Subir entra hoy, también pagando al mes: 69 € menos 39 €, con el IVA (0227).
  await expect(planes.getByText('¿Cambiar a Pro, cada mes?')).toBeVisible();
  await expect(planes).toContainText('Hoy se cobran 36,30 €, IVA incluido');
  await expect(planes).toContainText('83,49 € al mes, IVA incluido');
  await planes.getByRole('button', { name: 'Sí, cambiar' }).click();
  await expect(planes).toBeHidden();
  await expect(suPlan).toContainText('Estook Pro');
  await expect(suPlan).toContainText('69,00 € + IVA al mes · 1 restaurante');

  // La Pausa (0135) baja, así que espera a que acabe lo pagado (0227): se ve, y se puede quitar.
  const pedirLaPausa = async () => {
    const pausar = await laHojaDe(page, 'Pausar por temporada');
    await expect(pausar.getByText('¿Pausar tu cuenta?')).toBeVisible();
    await expect(pausar).toContainText('9,00 € + IVA al mes');
    await expect(pausar).toContainText('Hoy no se cobra nada. Sigues con todo lo de ahora hasta');
    await pausar.getByRole('button', { name: 'Sí, pausar' }).click();
    await expect(pausar).toBeHidden();
    await expect(page.getByText(/^El .* empieza tu Pausa$/)).toBeVisible();
    await expect(suPlan).toContainText('Estook Pro');
  };
  await pedirLaPausa();
  await page.getByRole('button', { name: 'Quitar la Pausa' }).click();
  await expect(page.getByText(/empieza tu Pausa$/)).toHaveCount(0);
  await expect(suPlan).toContainText('Se renueva el');

  // Y el día que acaba lo pagado, entra sola. Se vuelve cuando se quiere.
  await pedirLaPausa();
  await cobrar();
  await recargarSinQueSeCaiga(page);
  await expect(page.getByText(/^En Pausa desde el/)).toBeVisible();
  await expect(suPlan).toContainText('Pausa');
  await expect(suPlan).toContainText('1 restaurante');
  await expect(page.getByRole('button', { name: 'Pagar ahora' })).toHaveCount(0);

  await suPlan.getByRole('button', { name: 'Volver a Pro' }).click();
  const volver = page.getByRole('dialog');
  await expect(volver.getByText('¿Volver a Pro?')).toBeVisible();
  await expect(volver).toContainText('Hoy se cobran 72,60 €, IVA incluido');
  await volver.getByRole('button', { name: 'Sí, volver' }).click();
  await expect(volver).toBeHidden();
  await expect(suPlan).toContainText('Estook Pro');
  await expect(page.getByText(/^En Pausa desde el/)).toHaveCount(0);

  // Una al año: la segunda, con la fecha y sin botón.
  const otraPausa = await laHojaDe(page, 'Pausar por temporada');
  await expect(otraPausa).toContainText('La Pausa se puede una vez al año');
  await expect(otraPausa.getByRole('button', { name: 'Sí, pausar' })).toHaveCount(0);
});

test('a anual: dice cuánto se cobra hoy, y si el banco no lo aprueba no cambia nada (0223)', async ({
  page,
  request,
}, info) => {
  const correo = `anual-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar Que Paga Por Años');
  await pagarPro(page);
  await sinElAlta(page);
  const laTarjeta = async (pasa: 'si' | 'no') => {
    const r = await request.post(
      `${API}/pruebas/stripe/tarjeta?pasa=${pasa}&correo=${encodeURIComponent(correo)}`,
    );
    expect(r.ok()).toBe(true);
  };
  await irA(page, 'ajustes/suscripcion');
  const suPlan = elPlan(page);

  await laTarjeta('no');
  const planes = await cambiarDePlan(page);
  await planes.getByRole('radio', { name: /Cada año/ }).click();
  await planes.getByRole('button', { name: /^Pro/ }).click();
  await expect(planes.getByText('¿Pagar cada año? Un mes gratis')).toBeVisible();
  // 759 € menos los 69 € del mes que acaba de pagar, con el IVA.
  await expect(planes).toContainText('Hoy se cobran 834,90 €, IVA incluido');
  await planes.getByRole('button', { name: 'Sí, cambiar' }).click();
  await expect(planes).toContainText('El banco no ha aprobado el pago');
  await expect(suPlan).toContainText('69,00 € + IVA al mes');

  await laTarjeta('si');
  await planes.getByRole('button', { name: 'Sí, cambiar' }).click();
  await expect(planes).toBeHidden();
  await expect(suPlan).toContainText('Estook Pro');
  await expect(suPlan).toContainText('759,00 € + IVA al año');
  await expect(page.getByText('El banco no ha aprobado el pago')).toHaveCount(0);

  // Y de vuelta a pagar al mes: hoy nada, y entra cuando acaba el año (0227).
  await cambiarDePlan(page);
  await planes.getByRole('radio', { name: 'Cada mes' }).click();
  await planes.getByRole('button', { name: /^Pro/ }).click();
  await expect(planes).toContainText('Ese día entra el cambio y pagas 83,49 € al mes');
  await planes.getByRole('button', { name: 'Sí, cambiar' }).click();
  await expect(page.getByText(/^El .* pasas a pagar al mes$/)).toBeVisible();
  await expect(suPlan).toContainText('759,00 € + IVA al año');
  await expect(page.getByText('Después, 69,00 € + IVA al mes.')).toBeVisible();
  await fotoSiSePide(page, info, 'lo-pedido');

  // Cancelar vale por lo último: la bajada se queda sin efecto, y se dice.
  const cancelar = await laHojaDe(page, 'Cancelar la suscripción');
  await expect(cancelar).toContainText('El cambio que tenías pedido se queda sin efecto.');
  await cancelar.getByRole('button', { name: 'Sí, cancelar' }).click();
  await expect(suPlan).toContainText(/Se cancela el/);
  await expect(page.getByText(/pasas a pagar al mes$/)).toHaveCount(0);
});

test('quien paga al año y quiere un plan mayor al mes: espera, o sube hoy dentro de su año (0227)', async ({
  page,
  request,
}, info) => {
  const correo = `sube-en-su-ano-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar Que Sube En Su Año');
  await pagarEsencial(page, 'ano');
  await sinElAlta(page);
  await irA(page, 'ajustes/suscripcion');
  await expect(elPlan(page)).toContainText('Estook Esencial');
  const planes = await cambiarDePlan(page);
  await planes.getByRole('radio', { name: 'Cada mes' }).click();
  await planes.getByRole('button', { name: /^Pro/ }).click();
  await expect(planes).toContainText('Hoy no se cobra nada.');
  await fotoSiSePide(page, info, 'dos-maneras');
  await planes.getByRole('button', { name: 'Subir hoy, pagando al año' }).click();
  // 759 € menos 429 €, con el IVA.
  await expect(planes).toContainText('Hoy se cobran 399,30 €, IVA incluido');
  await fotoSiSePide(page, info, 'subir-hoy');
  await planes.getByRole('button', { name: 'Sí, cambiar' }).click();
  await expect(planes).toBeHidden();
  await expect(elPlan(page)).toContainText('Estook Pro');
});

test('un cobro que falla: arriba, los días que quedan y que no se pierde nada', async ({
  page,
  request,
}, info) => {
  const correo = `impago-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar Del Impago');
  await pagarEsencial(page);
  await sinElAlta(page);

  const fallo = await request.post(
    `${API}/pruebas/stripe/fallar?correo=${encodeURIComponent(correo)}`,
  );
  expect(fallo.ok()).toBe(true);
  await recargarSinQueSeCaiga(page);

  const aviso = page.getByText(/No hemos podido cobrar la suscripción · quedan 7 días/);
  await expect(aviso).toBeVisible();
  await expect(page.getByText(/No se pierde nada/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Pagar ahora' }).first().click();
  await expect(page).toHaveURL(/#\/ajustes\/suscripcion/);

  // Y cobrar lo arregla: el aviso se va.
  const cobro = await request.post(
    `${API}/pruebas/stripe/cobrar?correo=${encodeURIComponent(correo)}`,
  );
  expect(cobro.ok()).toBe(true);
  await irA(page, '');
  await expect(aviso).toHaveCount(0);
});

test('una cuenta de la casa lo dice en Ajustes, y no se cobra', async ({ page }) => {
  await entrarEnLaApp(page, ELENA);
  await irA(page, 'ajustes/suscripcion');
  await expect(
    page.getByText('Esta cuenta es de la casa: no se cobra, y tiene todo abierto.'),
  ).toBeVisible();
});

test('el admin ve quién ha pagado, arriba de Clientes', async ({ page }) => {
  await entrarEnElAdmin(page);
  // Lo que era la pestaña Cuentas vive ahora encima de la lista de clientes (A2).
  await expect(page.getByText(/pagan? · .* al mes/)).toBeVisible();
  await expect(
    page
      .getByText(/Al día|Prueba|Sin pagar|Cobro fallido/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
});
