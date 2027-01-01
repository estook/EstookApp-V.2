import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import {
  APP,
  abrirElAjuste,
  consultarEnLaApi,
  ejecutarEnLaApi,
  entrarEnLaApp,
  tokenDe,
} from './en-la-app.ts';
import { entrarEnElAdmin, irALaSeccion } from './entrar-en-el-admin.ts';

/**
 * **T6 · 1 · El alta de facturación**, desde la pantalla (decisión 0126; maquetas de T6,
 * secciones 1, 2 y 7). La API de pruebas lleva **un Verifacti de mentira**: Hacienda conoce
 * unos pocos NIF, nada sale a internet, y un PDF que empieza como un PDF se da por firmado.
 *
 *   · la gerente a quien se la han dado hace los cinco pasos, y el NIF se mira al escribirlo
 *   · la dirección se la da y se la quita a la gestoría, en «Quién la lleva» (0128)
 *   · la empresa de pruebas se pone y se quita desde el admin, y el local también la quita (0129)
 *   · «Pide tu factura» se apaga y se enciende
 *   · la declaración responsable se lee y se baja en PDF, y dice que es un borrador
 *   · un camarero no ve la sección
 *   · el admin prueba la conexión con Verifacti y ve las once condiciones
 *
 * Varias máquinas de las pruebas corren a la vez contra la misma API: la que llega después
 * encuentra los pasos ya dados, y por eso cada paso se da solo si sigue por dar.
 */

async function abrirLaFacturacion(page: Page) {
  await entrarEnLaApp(page, 'rosa@ejemplo.estook.com');
  await abrirSinQueSeCaiga(page, `${APP}#/ajustes/facturacion`);
  await expect(page.getByRole('heading', { level: 2, name: 'Facturación' }).first()).toBeVisible();
}

const MODELO_FIRMADO = Buffer.from(
  `%PDF-1.7\n% modelo firmado de prueba\n${'0'.repeat(200)}\n%%EOF`,
);

test('el gerente hace el alta en cinco pasos, con el NIF comprobado al escribirlo', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await abrirLaFacturacion(page);
  await expect(page.getByText(/^Estás en pruebas: nada llega a Hacienda/)).toBeVisible();

  // Cada paso es una fila con su hoja, y dice si falta (0272).
  const paso = (nombre: string) => page.getByRole('button', { name: new RegExp(`^${nombre}`) });
  const falta = (nombre: string) => paso(nombre).getByText('Falta', { exact: true });
  const hoja = page.getByRole('dialog');
  const empresa = page.getByText('IKATZ RESTAURACION SL · B12345674');
  const lista = page.getByText(/El alta está terminada/);
  await expect(empresa.or(falta('Tu empresa')).first()).toBeVisible();

  // ── 1 · La empresa ──
  if (!(await empresa.isVisible())) {
    await paso('Tu empresa').click();
    await page.getByLabel('NIF de la empresa').fill('b12345674');
    // **Al escribirlo**, sin tocar nada más: Hacienda dice de quién es.
    await expect(page.getByText('✓ En Hacienda: IKATZ RESTAURACION SL')).toBeVisible();
    await expect(page.getByLabel('Razón social')).toHaveValue('IKATZ RESTAURACION SL');
    await page.getByLabel('Calle').fill('Calle Mayor');
    await page.getByLabel('Número').fill('1');
    await page.getByLabel('Código postal').fill('28013');
    // La provincia sale sola del código postal.
    await expect(page.getByText('Madrid', { exact: true })).toBeVisible();
    await page.getByLabel('Municipio').fill('Madrid');
    await page.getByRole('button', { name: 'Guardar la empresa' }).click();
  }
  await expect(empresa).toBeVisible();

  // ── 2, 3 y 4 · lo que siga por dar ──
  const laFirma = falta('Autorización ante Hacienda');
  for (const nombre of ['Dónde tributa', 'Las series', 'Alta para enviar a Hacienda']) {
    await expect(falta(nombre).or(laFirma).or(lista).first()).toBeVisible();
    if (!(await falta(nombre).isVisible())) {
      if (await laFirma.or(lista).first().isVisible()) break;
      continue;
    }
    await paso(nombre).click();
    if (nombre === 'Dónde tributa') {
      await expect(hoja.getByText('Península y Baleares · IVA')).toBeVisible();
      await hoja.getByRole('button', { name: 'Guardar', exact: true }).click();
    } else if (nombre === 'Las series') {
      await hoja.getByRole('button', { name: 'No', exact: true }).click();
      await hoja.getByRole('button', { name: 'Guardar las series' }).click();
    } else {
      await hoja.getByRole('button', { name: 'Darla de alta' }).click();
    }
    await expect(hoja).toHaveCount(0);
  }

  // ── 5 · La autorización: una sociedad, con el modelo y el certificado de su representante ──
  await expect(laFirma.or(lista).first()).toBeVisible();
  if (!(await lista.isVisible())) {
    await paso('Autorización ante Hacienda').click();
    await page.getByLabel('Nombre y apellidos').fill('Rosa Iglesias');
    await page.getByLabel('Su DNI o NIE').fill('12345678A');
    await expect(page.getByText(/La letra no cuadra/)).toBeVisible();
    await page.getByLabel('Su DNI o NIE').fill('12345678Z');
    await page.getByLabel('Calle donde vive').fill('Calle Mayor');
    await page.getByLabel('Número').fill('1');
    await page.getByLabel('Municipio').fill('Madrid');
    const bajada = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Descargar el modelo relleno' }).click();
    expect((await bajada).suggestedFilename()).toBe('modelo-de-representacion-B12345674.pdf');

    await page.getByLabel('El modelo firmado, en PDF').setInputFiles({
      name: 'modelo-firmado.pdf',
      mimeType: 'application/pdf',
      buffer: MODELO_FIRMADO,
    });
    await expect(page.getByText('Firmada y aceptada')).toBeVisible();
    // Una hoja se cierra con «Esc» en las pruebas (lección 245).
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await expect(lista).toBeVisible();
  await expect(page.getByText('Firmada por Rosa Iglesias')).toBeVisible();
});

test('«Pide tu factura» se apaga y se vuelve a encender', async ({ page }) => {
  await abrirLaFacturacion(page);
  const interruptor = page.getByRole('switch', { name: '«Pide tu factura» en el ticket' });
  // Se pulsa el rótulo: la casilla de verdad está escondida a propósito (como en Fogón).
  const antes = await interruptor.isChecked();
  await interruptor.locator('xpath=..').click();
  await expect(interruptor).toBeChecked({ checked: !antes });
  await interruptor.locator('xpath=..').click();
  await expect(interruptor).toBeChecked({ checked: antes });
});

test('la declaración responsable se lee y se baja en PDF, y dice que es un borrador', async ({
  page,
}) => {
  await abrirLaFacturacion(page);
  await page.getByRole('button', { name: /^Declaración responsable/ }).click();
  // La de la ley (Orden HAC/1177/2024, art. 15; 0173): su título, y sin firmar hasta que la firma
  // quien hace Estook en el admin.
  await expect(
    page.getByRole('heading', {
      name: 'DECLARACIÓN RESPONSABLE DEL SISTEMA INFORMÁTICO DE FACTURACIÓN',
    }),
  ).toBeVisible();
  await expect(page.getByText('Sin firmar', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Componente de otro productor (art. 15.4 de la orden)'),
  ).toBeVisible();
  await expect(page.getByText(/^Verifacti \(Bilbabit SL\)/)).toBeVisible();
  const bajada = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargarla en PDF' }).click();
  expect((await bajada).suggestedFilename()).toMatch(/^declaracion-responsable-estook-.*\.pdf$/);
});

test('la dirección se la da a la gestoría y se la quita, en «Quién la lleva» (0128)', async ({
  page,
}) => {
  // Bar Muelle: ni Rosa ni Vera (la de las capturas) están en él, y la gestoría sí.
  await entrarEnLaApp(page, 'elena@ejemplo.estook.com');
  // En Bar Muelle por la API, con la sesión de la página: mirar si sale el selector de local era
  // una carrera, y con Elena entrando a la vez en dos navegadores a veces no salía (6-nov, 0136).
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const yo = await consultarEnLaApi<{ locales: { id: string; nombre: string }[] }>(
    page.request,
    token,
    'quien_soy',
  );
  const muelle = yo.locales.find((l) => l.nombre === 'Bar Muelle');
  expect(muelle, 'Elena no está en Bar Muelle').toBeDefined();
  await ejecutarEnLaApi(page.request, token, 'cambiar_de_contexto', { local_id: muelle?.id });
  await abrirElAjuste(page, 'ajustes/facturacion#quien-la-lleva', 'Quién la lleva');
  await expect(page.getByText('Siempre', { exact: true })).toBeVisible();
  const gestoria = page.getByRole('switch', {
    name: 'Asesoria Cuenta Clara lleva la facturación',
  });
  // Se pulsa el interruptor pintado: la casilla de verdad está escondida.
  const antes = await gestoria.isChecked();
  await gestoria.locator('xpath=..').click();
  await expect(gestoria).toBeChecked({ checked: !antes });
  await gestoria.locator('xpath=..').click();
  await expect(gestoria).toBeChecked({ checked: antes });
});

test('la empresa de pruebas se pone y se quita desde el admin, y el local también la quita (0129)', async ({
  page,
  request,
}, info) => {
  // Bar Darsena es uno y ninguna otra prueba lo usa: en un solo navegador, para no pisarse.
  test.skip(info.project.name !== 'escritorio', 'Bar Darsena es uno: se prueba en el escritorio');
  await entrarEnElAdmin(page);
  await irALaSeccion(page, 'Facturación');
  const enQueLocal = page.getByLabel('En qué local');
  const darsena = await enQueLocal
    .locator('option', { hasText: 'Bar Darsena' })
    .getAttribute('value');
  expect(darsena).not.toBeNull();
  await enQueLocal.selectOption(darsena ?? '');
  const poner = page.getByRole('button', { name: 'Ponerla en ese local' });
  const quitar = page.getByRole('button', { name: 'Quitarla de ese local' });
  // Puesta por una vuelta anterior que se cortó: se quita primero.
  if (await quitar.isVisible()) await quitar.click();
  await expect(quitar).toHaveCount(0);
  await poner.click();
  await expect(quitar).toBeVisible();
  // Mientras se quita, no se puede poner: con la red lenta, las dos órdenes se cruzaban y quedaba sin ella.
  await page.route('**/admin_quitar_la_empresa_de_pruebas', async (ruta) => {
    await new Promise((sigue) => setTimeout(sigue, 800));
    await ruta.continue();
  });
  await quitar.click();
  await expect(poner).toBeDisabled({ timeout: 600 });
  await expect(poner).toBeEnabled();
  await expect(quitar).toHaveCount(0);

  // Puesta otra vez, la quita la dirección desde el local.
  await poner.click();
  await expect(quitar).toBeVisible();
  const deElena = await tokenDe(request, 'elena@ejemplo.estook.com');
  await ejecutarEnLaApi(request, deElena, 'cambiar_de_contexto', { local_id: darsena });
  expect(
    (
      await consultarEnLaApi<{ empresa: { nif: string } | null }>(
        request,
        deElena,
        'mi_facturacion',
      )
    ).empresa?.nif,
  ).toBe('B75777847');
  await ejecutarEnLaApi(request, deElena, 'quitar_la_empresa', {});
  expect(
    (await consultarEnLaApi<{ empresa: unknown }>(request, deElena, 'mi_facturacion')).empresa,
  ).toBeNull();
});

test('un camarero no ve la facturación en Ajustes', async ({ page }) => {
  await entrarEnLaApp(page, 'sara@ejemplo.estook.com');
  await abrirSinQueSeCaiga(page, `${APP}#/ajustes`);
  const secciones = page.getByRole('navigation', { name: 'Secciones de Ajustes' });
  await expect(secciones).toBeVisible();
  await expect(secciones.getByText('Facturación')).toHaveCount(0);
});

test('el admin prueba la conexión con Verifacti y ve las once condiciones', async ({ page }) => {
  await entrarEnElAdmin(page);
  await irALaSeccion(page, 'Facturación');
  await page.getByRole('button', { name: 'Probar la conexión' }).click();
  await expect(page.getByText(/Verifacti va por la versión 1\.0\.0/)).toBeVisible();
  await expect(page.getByText(/^\d+ de 11$/)).toBeVisible();
  await expect(page.getByRole('heading', { name: /Quién produce Estook/ })).toBeVisible();
});
