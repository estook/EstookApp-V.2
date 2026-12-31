import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { API, APP, ejecutarEnLaApi, entrarEnLaApp, tokenDe } from './en-la-app.ts';

/**
 * **La carta online** (M12; la 0185, apartado 6; la 0194): Carta › Carta online, como la maqueta
 * aprobada (`docs/maquetas/la-carta-online.html`).
 *
 *   · **En los tres tamaños**: el enlace y el QR arriba, y la carta tal cual la verá el cliente: en el
 *     ordenador, en el teléfono de la derecha; en el móvil, con «Ver tu carta», a pantalla completa.
 *     Lo que se enseña, en una línea, y con «Cambiar» se elige (0265). Nada se sale de la pantalla.
 *   · **Solo en el escritorio**, porque cambia la carta de Bar Centro y los tres proyectos van a la
 *     vez contra la misma API: Para llevar con su envío y su mínimo, y el diseño, se guardan al
 *     momento, salen en la carta del QR, y se deja todo como estaba.
 *
 * La semilla no trae platos: si la carta de Bar Centro está vacía (la API recién levantada), la prueba
 * le pone una sección con un plato, por la API, como haría la gerente en Carta.
 */
const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro

interface LaCartaOnlineDelQr {
  online: {
    diseno: string;
    secciones: unknown[];
    paraLlevar: { envioCentimos: number | null; pedidoMinimoCentimos: number | null } | null;
  } | null;
}

/** La carta del QR de Bar Centro, sin sesión: lo que ve el cliente. */
async function laDelQr(peticion: APIRequestContext): Promise<LaCartaOnlineDelQr['online']> {
  const respuesta = await peticion.get(`${API}/v1/consultas/la_carta?direccion=bar-centro`);
  const cuerpo = (await respuesta.json()) as { datos: LaCartaOnlineDelQr };
  return cuerpo.datos.online;
}

/** Que la carta tenga algo que enseñar: sin platos, la vista dice «Tu carta, todavía sin platos». */
async function conAlgunPlato(peticion: APIRequestContext): Promise<void> {
  if (((await laDelQr(peticion))?.secciones.length ?? 0) > 0) return;
  const token = await tokenDe(peticion, ROSA);
  const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
    peticion,
    token,
    'crear_seccion',
    { nombre: 'Quesos de la casa' },
  );
  await ejecutarEnLaApi(peticion, token, 'crear_platos', {
    seccion_id: seccionId,
    platos: [{ nombre: 'Tabla de quesos curados', precio_centimos: 1450 }],
  });
}

async function abrirLaCartaOnline(page: Page): Promise<void> {
  await conAlgunPlato(page.request);
  await entrarEnLaApp(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/carta/carta-online`);
  await expect(page.getByRole('region', { name: 'Tu enlace y tu QR' })).toBeVisible({
    timeout: 15_000,
  });
}

/** Que nada se salga de lado: la página no se desliza en horizontal. */
async function nadaSeSale(page: Page): Promise<void> {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);
}

test('la carta online enseña el enlace, el QR y la carta tal cual la verá el cliente', async ({
  page,
}, info) => {
  await abrirLaCartaOnline(page);
  const enlace = page.getByRole('region', { name: 'Tu enlace y tu QR' });
  await expect(enlace).toContainText('estook.com/carta/bar-centro');
  await expect(enlace.getByRole('button', { name: 'Copiar' })).toBeVisible();
  await nadaSeSale(page);

  // Las tarjetas de la maqueta, en los tres tamaños; las secciones y los idiomas, detrás de «Cambiar».
  await expect(page.getByRole('region', { name: 'Los botones' })).toBeVisible();
  const queSeEnsena = page.getByRole('region', { name: 'Qué se enseña' });
  if (await queSeEnsena.getByRole('radio', { name: 'La carta de Estook' }).isChecked()) {
    await expect(queSeEnsena).toContainText('en castellano');
    await queSeEnsena.getByRole('button', { name: 'Cambiar' }).click();
    const hoja = page.getByRole('dialog', { name: 'Qué se enseña en el QR' });
    await expect(hoja.getByRole('switch', { name: 'Menú del día' })).toBeVisible();
    await expect(hoja.getByRole('region', { name: 'Los idiomas de tu carta' })).toContainText(
      'Siempre',
    );
    await nadaSeSale(page);
    await hoja.getByRole('button', { name: 'Cerrar' }).last().click();
    await expect(hoja).toHaveCount(0);
  }

  if (info.project.name === 'escritorio') {
    // En el ordenador, el teléfono a la derecha.
    const telefono = page.getByRole('complementary', { name: 'Así la ve tu cliente' });
    await expect(telefono.getByRole('heading', { level: 1, name: 'Bar Centro' })).toBeVisible();
    return;
  }

  // En el móvil, «Ver tu carta» la abre a pantalla completa.
  await page.getByRole('button', { name: 'Ver tu carta' }).click();
  const enGrande = page.getByRole('dialog', { name: 'Tu carta, como la ve tu cliente' });
  await expect(enGrande.getByRole('heading', { level: 1, name: 'Bar Centro' })).toBeVisible();
  await nadaSeSale(page);
  await enGrande.getByRole('button', { name: 'Cerrar' }).click();
  await expect(enGrande).toHaveCount(0);
});

test('«Cambiar el enlace» escribe el enlace al momento y dice si está libre (0196)', async ({
  page,
}) => {
  await abrirLaCartaOnline(page);
  const enlace = page.getByRole('region', { name: 'Tu enlace y tu QR' });
  await enlace.getByRole('button', { name: 'QR', exact: true }).click();
  await enlace.getByRole('button', { name: 'Cambiar el enlace' }).click();
  const hoja = page.getByRole('dialog', { name: 'Cambiar el enlace' });
  await hoja.getByLabel('Tu enlace').fill('Bar Centro Ñandú');
  await expect(hoja).toContainText('estook.com/carta/bar-centro-nandu');
  await expect(hoja).toContainText('Libre: puedes quedártelo.', { timeout: 10_000 });
  await expect(hoja.getByRole('button', { name: 'Guardar' })).toBeEnabled();
  await hoja.getByLabel('Tu enlace').fill('estook');
  await expect(hoja).toContainText('Ese enlace no se puede usar.', { timeout: 10_000 });
  await expect(hoja.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  await nadaSeSale(page);
  // Sin guardar: los tres tamaños van a la vez contra la misma API.
  await hoja.getByRole('button', { name: 'Cancelar' }).click();
  await expect(hoja).toHaveCount(0);
});

test('Para llevar y el diseño se guardan al momento y salen en la carta del QR', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'escritorio', 'Cambia la carta de Bar Centro: una sola vez');
  await abrirLaCartaOnline(page);
  const antes = await laDelQr(page.request);
  expect(antes).not.toBeNull();
  const telefono = page.getByRole('complementary', { name: 'Así la ve tu cliente' });
  // La carta de Estook (la prueba de la carta subida puede ir a la vez y elegir la otra).
  const abre = page.getByRole('radiogroup', { name: 'El QR abre' });
  await abre.getByRole('radio', { name: 'La carta de Estook' }).click();
  await expect(abre.getByRole('radio', { name: 'La carta de Estook' })).toBeChecked();

  // ── Para llevar: se enciende, con 2 € de envío y 20 € de pedido mínimo ──
  const botones = page.getByRole('region', { name: 'Los botones' });
  const llevar = botones.getByRole('switch', { name: 'Para llevar' });
  if (await llevar.isChecked()) {
    await llevar.click();
    await expect.poll(async () => (await laDelQr(page.request))?.paraLlevar).toBeNull();
  }
  // La respuesta del interruptor llega **después** de poner el envío y antes del mínimo: así se
  // perdía el envío (lección 345), y sin esto solo pasaba una vez de muchas.
  const GUARDAR = '**/comandos/guardar_la_carta_online';
  await page.route(
    GUARDAR,
    async (ruta) => {
      const respuesta = await ruta.fetch();
      await new Promise((listo) => setTimeout(listo, 700));
      await ruta.fulfill({ response: respuesta });
    },
    { times: 1 },
  );
  const laPrimera = page.waitForRequest(GUARDAR);
  await llevar.click();
  await botones.getByLabel('Envío').fill('2');
  await botones.getByLabel('Envío').press('Tab');
  await (await (await laPrimera).response())?.finished();
  await botones.getByLabel('Mínimo').fill('20');
  await botones.getByLabel('Mínimo').press('Tab');
  await expect(botones.getByLabel('Mínimo')).toHaveValue('20,00 €');
  await expect
    .poll(async () => (await laDelQr(page.request))?.paraLlevar)
    .toEqual({ envioCentimos: 200, pedidoMinimoCentimos: 2000 });
  // En pequeño, al final de la carta.
  await expect(telefono).toContainText('Pedido mínimo 20 €');

  // Y se apaga: la carta del QR ya no lo dice.
  await llevar.click();
  await expect.poll(async () => (await laDelQr(page.request))?.paraLlevar).toBeNull();
  await expect(telefono).not.toContainText('Pedido mínimo');

  // ── El diseño: De noche, y se vuelve al que tenía ──
  const disenos = page.getByRole('radiogroup', { name: 'Diseño' });
  await disenos.getByRole('radio', { name: 'De noche' }).click();
  await expect(disenos.getByRole('radio', { name: 'De noche' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect.poll(async () => (await laDelQr(page.request))?.diseno).toBe('de_noche');

  const NOMBRES: Record<string, string> = {
    desenfadada: 'Desenfadada',
    con_fotos: 'Con fotos',
    clasica: 'Clásica',
    de_noche: 'De noche',
  };
  const elDeAntes = antes?.diseno ?? 'con_fotos';
  if (elDeAntes !== 'de_noche') {
    await disenos.getByRole('radio', { name: NOMBRES[elDeAntes] ?? 'Con fotos' }).click();
    await expect.poll(async () => (await laDelQr(page.request))?.diseno).toBe(elDeAntes);
  }
});
