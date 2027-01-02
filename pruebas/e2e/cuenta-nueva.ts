import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';

/**
 * Una cuenta nueva de verdad, de principio a fin: crearla con su código por correo,
 * pagar con el Stripe de mentira y saltarse el alta. La usan la prueba del pago y la
 * del recorrido de la primera vez (0084), que necesita a alguien que no lo haya visto.
 */
const APP = 'http://localhost:5174/';
const API = 'http://localhost:5177/api';

export function unico(info: { project: { name: string } }): string {
  return `${info.project.name}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

/** Lo primero es el código de su vendedor (0247): se sigue sin él. */
export async function sinCodigoDeVendedor(page: Page) {
  await page.getByRole('button', { name: 'Continuar sin código' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Crea tu cuenta' })).toBeVisible();
}

/** Una cuenta nueva de verdad, con su código por correo. Acaba en Elegir plan. */
export async function cuentaNueva(
  page: Page,
  request: APIRequestContext,
  correo: string,
  negocio: string,
) {
  await abrirSinQueSeCaiga(page, APP);
  await page.evaluate(() => {
    try {
      window.localStorage.clear();
    } catch {
      /* en navegación privada no se puede, y no pasa nada */
    }
  });
  await abrirSinQueSeCaiga(page, `${APP}#/crear-cuenta`);
  await sinCodigoDeVendedor(page);
  await page.getByLabel('Tu nombre').fill('Lucía');
  await page.getByLabel('El nombre de tu negocio').fill(negocio);
  await page.getByRole('textbox', { name: /Tu correo/ }).fill(correo);
  await page.getByLabel('Una contraseña').fill('Una frase que recuerdo, 1');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mira tu correo' })).toBeVisible();

  const mandado = await request.get(
    `${API}/pruebas/ultimo-correo?para=${encodeURIComponent(correo)}`,
  );
  const { asunto } = (await mandado.json()) as { asunto: string };
  await page.getByLabel('El código').fill(/\b(\d{6})\b/.exec(asunto)?.[1] ?? '');
  await page.getByRole('button', { name: 'Crear mi cuenta' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /Elige tu plan|Empieza tus \d+ días gratis/,
    // Crear la cuenta es lo que más tarda de todo: con la máquina cargada, más de 5 s.
    { timeout: 20_000 },
  );
}

/**
 * **Una cuenta Esencial, de las de antes** (0160): Esencial está «próximamente» y no se contrata,
 * así que se paga Pro y Stripe le pasa al precio de Esencial, como a un cliente que ya lo tenía.
 * Lo que se prueba con ella es lo de Esencial (sin Estook TPV), no la pantalla de elegir plan.
 */
export async function pagarEsencial(page: Page, intervalo: 'mes' | 'ano' = 'mes') {
  await pagarElPlan(page, 'Pro');
  const token = await page.evaluate(() => window.localStorage.getItem('estook.sesion'));
  const quienSoy = async () => {
    const yo = await page.request.get(`${API}/v1/consultas/quien_soy`, {
      headers: { authorization: `Bearer ${token ?? ''}` },
    });
    return (
      (await yo.json()) as {
        datos?: { correo?: string; cuenta?: { conEstookTpv?: boolean } | null };
      }
    ).datos;
  };
  const correo = (await quienSoy())?.correo ?? '';
  const r = await page.request.get(
    `${API}/pruebas/stripe/plan?plan=esencial&intervalo=${intervalo}&correo=${encodeURIComponent(correo)}`,
  );
  expect(r.ok(), await r.text()).toBe(true);
  // El aviso de Stripe llega un instante después, como el de verdad: se espera a que la
  // cuenta ya sea Esencial (sin Estook TPV) antes de seguir.
  await expect
    .poll(async () => (await quienSoy())?.cuenta?.conEstookTpv, { timeout: 10_000 })
    .toBe(false);
}

/** Pro, que es el que lleva Estook TPV (0120): sin él, el local no vincula ni un aparato. */
export async function pagarPro(page: Page, nif?: string) {
  await pagarElPlan(page, 'Pro', nif);
}

/** Gestión, sin factura: el NIF es opcional (0232). */
export async function pagarGestion(page: Page) {
  await pagarElPlan(page, 'Gestión');
}

/** En el móvil se ve un plan cada vez: se toca su nombre arriba (0235). En ancho ya están los cuatro. */
export async function verElPlan(page: Page, plan: 'Gestión' | 'Esencial' | 'Pro' | 'Pay') {
  await expect(page.getByRole('list', { name: 'Los planes' })).toHaveAttribute(
    'aria-busy',
    'false',
  );
  const suyo = page
    .getByRole('group', { name: 'Qué plan ver' })
    .getByRole('button', { name: new RegExp(`^${plan}`) });
  if (await suyo.isVisible()) await suyo.click();
}

/** Un DNI que no lleva nadie más: el de mentira de Hacienda conoce los que empiezan por 00. */
export function unDni(): string {
  const numero = Math.floor(Math.random() * 1_000_000);
  return `00${String(numero).padStart(6, '0')}${'TRWAGMYFPDXBNJZSQVHLCKE'.charAt(numero % 23)}`;
}

/** Los datos de la factura, cada uno en su casilla (0281). */
export async function escribirLaFactura(
  page: Page,
  { nif = '12345678Z', codigoPostal = '28013', municipio = 'Madrid' } = {},
) {
  await page.getByLabel('NIF o CIF').fill(nif);
  await page.getByLabel('Nombre o razón social').fill('Lucía Pérez');
  await page.getByLabel('Calle del domicilio fiscal').fill('Calle Mayor');
  await page.getByLabel('Número', { exact: true }).fill('1');
  await page.getByLabel('Código postal').fill(codigoPostal);
  await page.getByLabel('Municipio').fill(municipio);
}

async function pagarElPlan(page: Page, plan: 'Gestión' | 'Pro', nif?: string) {
  await verElPlan(page, plan);
  await page.getByRole('button', { name: new RegExp(`^(Elegir|Probar) ${plan}`) }).click();
  // Antes de ir a Stripe, lo que se paga y los datos de la factura (0232). En Pro, el NIF es obligatorio.
  if (plan === 'Pro') await escribirLaFactura(page, nif === undefined ? {} : { nif });
  await page.getByRole('button', { name: /^(Pagar \d|Poner la tarjeta)/ }).click();
  // De vuelta en la app, con el pago confirmado: al alta, y la dirección limpia.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /¿Cómo te llamas\?|¿Qué tipo de local tienes\?|¿Dónde está tu local\?/,
    { timeout: 20_000 },
  );
  await expect(page).not.toHaveURL(/pago=/);
}

/** El alta, terminada de golpe: lo que se prueba aquí es el pago, no las ocho preguntas. */
export async function sinElAlta(page: Page) {
  const token = await page.evaluate(() => window.localStorage.getItem('estook.sesion'));
  const respuesta = await page.request.post(`${API}/v1/comandos/terminar_el_alta`, {
    headers: {
      authorization: `Bearer ${token ?? ''}`,
      'x-idempotencia': `alta-${String(Date.now())}-${String(Math.random())}`,
    },
    data: {},
  });
  expect(respuesta.ok(), await respuesta.text()).toBe(true);
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    // El primer día en Gestión saluda con «Hola», en cuanto sabe que no hay nada hecho.
    /Hola|Buen(?:os|as) (?:días|tardes|noches)/,
  );
}
