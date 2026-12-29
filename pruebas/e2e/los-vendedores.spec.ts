import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, sinCodigoDeVendedor } from './cuenta-nueva.ts';
import { entrarEnElAdmin, irALaSeccion } from './entrar-en-el-admin.ts';

/**
 * Los vendedores y sus códigos, desde la pantalla (A3 · 0076; con las ofertas, 0247).
 *
 * Lo que hace Richi: dar de alta a un vendedor, que empieza sin ningún código (0252), y hacerle uno
 * con lo que quiera dar. Lo que ve quien llega por el QR: «Crea tu cuenta» con el código puesto y, al
 * elegir plan, los precios ya rebajados. Y lo que ve Richi después: con quién vino ese cliente.
 *
 * Las reglas —quién lo lee, que el código no se cambia, qué se le pide a Stripe— están probadas contra la
 * base en `los-vendedores.prueba.ts` y `las-ofertas*.prueba.ts`.
 *
 * Cada navegador hace **su** vendedor y **su** código: corren a la vez. Por eso el descuento para todos,
 * que es uno solo, aquí se enseña con una respuesta puesta y no se enciende de verdad.
 */
const WEB = 'http://localhost:5173/';
const APP = 'http://localhost:5174/';
const API_DE_PRUEBAS = 'http://localhost:5177/api/pruebas';

function unico(): string {
  return `${String(Date.now()).slice(-6)}${String(Math.floor(Math.random() * 1e4))}`;
}

const aVendedores = (page: Page) => irALaSeccion(page, 'Vendedores');

/** Da de alta a un vendedor y le hace un código con un 20 % menos durante los meses que se digan. */
async function unVendedorConCodigo(page: Page, nombre: string, codigo: string, meses = 5) {
  await entrarEnElAdmin(page);
  await aVendedores(page);
  await page.getByRole('button', { name: 'Nuevo vendedor' }).click();
  await page.getByLabel('Nombre').fill(nombre);
  await page.getByLabel('Teléfono').fill('+34 600 123 456');
  await page.getByRole('button', { name: 'Siguiente' }).click();
  // Aquí se pacta cómo cobra; los códigos se hacen después, a mano (0252).
  await expect(page.getByRole('switch')).toHaveCount(0);
  await page.getByRole('button', { name: /^Cuota lineal/ }).click();
  await page.getByRole('button', { name: 'Crear el vendedor' }).click();

  // Su ficha, a pantalla entera, sin ningún código todavía.
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generar su primer código' })).toBeVisible();

  await page.getByRole('button', { name: 'Generar su primer código' }).click();
  // Desde su ficha no se pregunta de quién es.
  await expect(page.getByText('De quién es')).toHaveCount(0);
  await page.getByRole('button', { name: /^Descuento fijo/ }).click();
  await page.getByRole('textbox', { name: 'Cuántos meses' }).fill(String(meses));
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.getByText(new RegExp(`Es de ${nombre}`))).toBeVisible();
  await page.getByLabel('Cómo se llama').fill(codigo.toLowerCase());
  await page.getByRole('button', { name: 'Generar el código' }).click();

  const hoja = page.getByRole('dialog', { name: codigo });
  await expect(hoja.getByText(`20 % menos los ${String(meses)} primeros meses`)).toBeVisible();
  return hoja;
}

const cerrar = (page: Page, nombre: string) =>
  page
    .getByRole('dialog', { name: nombre })
    .getByRole('button', { name: 'Cerrar', exact: true })
    .first()
    .click();

test('un vendedor, su código con descuento y su QR', async ({ page }) => {
  const codigo = `JUAN${unico()}`;
  const hoja = await unVendedorConCodigo(page, `Juan ${unico()}`, codigo);

  await expect(hoja.getByRole('img', { name: `QR de ${codigo}` })).toBeVisible();
  // Lo que paga el restaurante, mes a mes.
  await expect(hoja.getByRole('row', { name: /^Meses 1 a 5/ })).toContainText('55,20 €');
  await expect(hoja.getByRole('row', { name: /^Desde el mes 6/ })).toContainText('69 €');
  const descarga = page.waitForEvent('download');
  await hoja.getByRole('button', { name: 'Imagen (PNG)' }).click();
  expect((await descarga).suggestedFilename()).toBe(`estook-${codigo.toLowerCase()}.png`);
});

test('desde todos los códigos se elige de quién es, y el escalonado se escribe', async ({
  page,
}) => {
  const nombre = `Eva${unico()} Rey`;
  await unVendedorConCodigo(page, nombre, `EVA${unico()}`);
  await page.keyboard.press('Escape');
  await aVendedores(page);
  await page.getByRole('tab', { name: 'Todos los códigos' }).click();
  await page.getByRole('button', { name: 'Generar un código' }).click();
  await page.getByRole('button', { name: nombre }).click();
  await page.getByRole('button', { name: /^Descuento escalonado/ }).click();

  // Uno más sigue la bajada, y uno menos la deja como estaba.
  await expect(page.getByText('Desde el mes 37')).toBeVisible();
  await page.getByRole('button', { name: 'Añadir un escalón' }).click();
  await expect(page.getByText('Desde el mes 49')).toBeVisible();
  await page.getByRole('button', { name: 'Quitar: Meses 37 a 48' }).click();
  await page.getByRole('textbox', { name: 'Cuántos meses dura el escalón 1' }).fill('6');
  await expect(page.getByText('Meses 7 a 18')).toBeVisible();
  // Distinto en cada plan: la casilla de Pro cambia solo Pro.
  await page.getByRole('switch', { name: 'Distinto en cada plan' }).click();
  await page.getByRole('textbox', { name: 'Descuento, meses 1 a 6, Pro' }).fill('50');
  await expect(page.getByText('34,50 €')).toBeVisible();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('button', { name: 'Generar el código' }).click();
  await expect(
    page.getByRole('dialog').getByText('Un descuento que va bajando, según el plan'),
  ).toBeVisible();
});

test('quien llega por el QR crea su cuenta con el código, paga menos, y el admin sabe con quién vino', async ({
  page,
  request,
}, info) => {
  const codigo = `ANA${unico()}`;
  const vendedor = `Ana ${unico()}`;
  await unVendedorConCodigo(page, vendedor, codigo);
  await cerrar(page, codigo);

  // La portada, con el enlace a la web del vendedor.
  const web = await page.context().newPage();
  await abrirSinQueSeCaiga(web, `${WEB}?ref=${codigo}`);
  await expect(web.getByText(`Con ${codigo}: 20 % menos los 5 primeros meses`)).toBeVisible();
  // El código viaja, y la visita ya contada no se cuenta otra vez al llegar a la app.
  await expect(
    web
      .getByRole('main')
      .getByRole('link', { name: /Crear cuenta|Empezar la prueba/ })
      .first(),
  ).toHaveAttribute('href', `/app/?ref=${codigo}&v=1#/crear-cuenta`);
  await web.close();

  // El QR: directo a crear la cuenta, con el código puesto y lo que da.
  const app = await page.context().newPage();
  await abrirSinQueSeCaiga(app, `${APP}?ref=${codigo}#/crear-cuenta`);
  await expect(app.getByRole('heading', { level: 1, name: 'Crea tu cuenta' })).toBeVisible();
  await expect(app.getByRole('status').filter({ hasText: codigo })).toContainText(
    '20 % menos los 5 primeros meses',
  );

  const negocio = `Bar de ${vendedor}`;
  const correo = `bar-${unico()}-${info.project.name}@correo-de-prueba.com`;
  await app.getByLabel('El nombre de tu negocio').fill(negocio);
  await app.getByRole('checkbox').check();
  await app.getByLabel('Tu nombre').fill('Marta');
  await app.getByRole('textbox', { name: /Tu correo/ }).fill(correo);
  await app.getByLabel('Una contraseña').fill('Una frase que recuerdo, 1');
  await app.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(app.getByRole('heading', { level: 1, name: 'Mira tu correo' })).toBeVisible();
  const { asunto } = (await (
    await request.get(`${API_DE_PRUEBAS}/ultimo-correo?para=${encodeURIComponent(correo)}`)
  ).json()) as { asunto: string };
  await app.getByLabel('El código').fill(/\b(\d{6})\b/.exec(asunto)?.[1] ?? '');
  await app.getByRole('button', { name: 'Crear mi cuenta' }).click();

  // Al elegir plan, los precios ya rebajados, y al año el normal.
  await expect(app.getByText(`Con ${codigo}: 20 % menos los 5 primeros meses`)).toBeVisible();
  const pro = app.getByRole('list', { name: 'Los planes' }).locator('.plan.pro');
  await expect(pro).toContainText('55,20');
  await expect(pro).toContainText('Los 5 primeros meses. Después, 69 €');
  await app.getByRole('radio', { name: /Al año/ }).check();
  await expect(app.getByText(/es para el pago al mes/)).toBeVisible();
  await expect(pro).toContainText('759');
  await app.getByRole('radio', { name: /Al mes/ }).check();
  await app.getByRole('button', { name: /^(Elegir|Probar) Pro/ }).click();
  await expect(app.getByText(`Con ${codigo}, los 5 primeros meses`)).toBeVisible();
  await expect(app.getByText('66,79 €').first()).toBeVisible();
  await app.close();

  // Y en el admin: en Clientes, entre los de vendedores y con quién vino; y en su ficha.
  await irALaSeccion(page, 'Clientes');
  await page.getByLabel('Buscar').fill(codigo);
  await expect(page.getByRole('heading', { name: '1 cliente', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^De la web/ }).click();
  await expect(page.getByRole('heading', { name: '0 clientes', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^De vendedores/ }).click();
  await page
    .getByRole('button', { name: `Abrir ${negocio}` })
    .filter({ visible: true })
    .first()
    .click();
  const ficha = page.getByRole('dialog', { name: negocio });
  await expect(ficha.getByText(`Con ${vendedor} · ${codigo}`)).toBeVisible();
  await ficha.getByRole('button', { name: 'Cerrar', exact: true }).first().click();

  await aVendedores(page);
  const fila = page.getByRole('button', { name: `Abrir ${vendedor}` });
  await expect(fila).toContainText('0 de 1');
  await fila.click();
  await expect(page.getByText('0 de sus 1 cliente ya pagan')).toBeVisible();
  await expect(page.getByText(negocio)).toBeVisible();
});

test('se edita, se le pone a un cliente que se olvidó del código, se cierra el código y se da de baja', async ({
  page,
  request,
}, info) => {
  // Un cliente sin código, por la API.
  const negocio = `Bar olvidadizo ${unico()}`;
  const correo = `olvido-${unico()}-${info.project.name}@correo-de-prueba.com`;
  const desde = `10.${String(Math.floor(Math.random() * 250))}.${String(Math.floor(Math.random() * 250))}.${String(Math.floor(Math.random() * 250) + 1)}`;
  const pedir = await request.post(
    'http://localhost:5177/api/v1/comandos/pedir_codigo_de_registro',
    {
      headers: { 'x-idempotencia': `registro-${correo}`, 'x-forwarded-for': desde },
      data: {
        nombre: 'Luis',
        negocio,
        correo,
        contrasena: 'Una frase que recuerdo, 1',
        aceptaCondiciones: true,
      },
    },
  );
  expect(pedir.status(), await pedir.text()).toBe(200);
  const { asunto } = (await (
    await request.get(`${API_DE_PRUEBAS}/ultimo-correo?para=${encodeURIComponent(correo)}`)
  ).json()) as { asunto: string };
  const confirmar = await request.post('http://localhost:5177/api/v1/comandos/confirmar_registro', {
    headers: { 'x-idempotencia': `confirmar-${correo}`, 'x-forwarded-for': desde },
    data: { correo, codigo: /\b(\d{6})\b/.exec(asunto)?.[1] ?? '' },
  });
  expect(confirmar.status(), await confirmar.text()).toBe(200);

  const codigo = `PEPE${unico()}`;
  const vendedor = `Pepe ${unico()}`;
  await unVendedorConCodigo(page, vendedor, codigo);
  await cerrar(page, codigo);

  // Sus datos.
  await page.getByRole('button', { name: 'Sus datos' }).click();
  const datos = page.getByRole('dialog', { name: 'Sus datos' });
  await datos.getByLabel('Notas').fill('Lleva la zona del puerto');
  await datos.getByRole('button', { name: 'Guardar' }).click();
  await expect(datos).toHaveCount(0);
  await page.getByRole('button', { name: 'Sus datos' }).click();
  await expect(datos.getByLabel('Notas')).toHaveValue('Lleva la zona del puerto');
  await cerrar(page, 'Sus datos');

  // Ponérselo a un cliente que se olvidó del código.
  await irALaSeccion(page, 'Clientes');
  await page.getByLabel('Buscar').fill(negocio);
  await expect(page.getByRole('heading', { name: '1 cliente', exact: true })).toBeVisible();
  await page
    .getByRole('button', { name: `Abrir ${negocio}` })
    .filter({ visible: true })
    .first()
    .click();
  const cliente = page.getByRole('dialog', { name: negocio });
  await cliente.getByRole('tab', { name: 'Datos' }).click();
  await expect(cliente.getByText('Directo', { exact: true })).toBeVisible();
  await cliente.getByRole('button', { name: 'Poner el vendedor' }).click();
  const poner = page.getByRole('dialog', { name: 'Con qué vendedor vino' });
  await poner.getByLabel('El código del vendedor').fill(codigo.toLowerCase());
  await poner.getByLabel('Por qué').fill('Se le olvidó el código al registrarse');
  await poner.getByRole('button', { name: 'Guardar' }).click();
  await expect(poner).toHaveCount(0);
  await expect(cliente.getByText(`${vendedor} · ${codigo}`)).toBeVisible();
  await expect(cliente.getByText('Lo que da su código')).toBeVisible();
  await cliente.getByRole('tab', { name: 'Actividad' }).click();
  await expect(cliente.getByText('Cambió con qué vendedor vino')).toBeVisible();
  await cliente.getByRole('button', { name: 'Cerrar', exact: true }).first().click();

  // Cerrar el código, y dar de baja al vendedor.
  await aVendedores(page);
  await page.getByRole('button', { name: `Abrir ${vendedor}` }).click();
  await page.getByRole('tab', { name: 'Códigos' }).click();
  await page.getByRole('button', { name: `Abrir ${codigo}` }).click();
  const hoja = page.getByRole('dialog', { name: codigo });
  await expect(hoja.getByText(negocio)).toBeVisible();
  await hoja.getByRole('button', { name: 'Cerrar el código' }).click();
  await hoja.getByLabel('Por qué').fill('Fin de la campaña');
  await hoja.getByRole('button', { name: `Cerrar ${codigo}` }).click();
  await expect(hoja.getByText(/Cerrado el/)).toBeVisible();
  await cerrar(page, codigo);

  await page.getByRole('button', { name: 'Sus datos' }).click();
  await datos.getByRole('button', { name: 'Dar de baja' }).click();
  const baja = page.getByRole('dialog', { name: `Dar de baja a ${vendedor}` });
  await expect(baja.getByRole('radio', { name: /^Ha fallado a su contrato/ })).toBeChecked();
  await baja.getByLabel('Qué ha pasado').fill('Ofrecía otro programa a la vez');
  await baja.getByRole('button', { name: /^Dar de baja a/ }).click();
  await expect(baja).toHaveCount(0);
  await expect(page.getByText(/de baja desde el/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generar un código' })).toHaveCount(0);
  // Su cliente sigue siendo suyo.
  await page.getByRole('tab', { name: 'Clientes' }).click();
  await expect(page.getByText(negocio)).toBeVisible();
});

test('sin enlace se pregunta primero, y un código que no vale se avisa sin frenar', async ({
  page,
}) => {
  await abrirSinQueSeCaiga(page, `${APP}#/crear-cuenta`);
  await expect(
    page.getByRole('heading', { level: 1, name: '¿Tienes un código de vendedor?' }),
  ).toBeVisible();
  const con = page.getByRole('button', { name: 'Continuar con el código' });
  await expect(con).toBeDisabled();
  await page.getByLabel('Tu código').fill('NOEXISTE');
  await expect(
    page.getByText('Ese código no existe o ya no vale. Puedes seguir sin él.'),
  ).toBeVisible();
  await expect(con).toBeDisabled();
  await sinCodigoDeVendedor(page);
  await expect(page.getByRole('button', { name: 'Crear cuenta', exact: true })).toBeEnabled();
  await expect(page.getByText('NOEXISTE')).toHaveCount(0);
  // Y se puede volver atrás, a ponerlo.
  await page.getByRole('button', { name: 'Atrás' }).click();
  await expect(page.getByLabel('Tu código')).toBeVisible();
});

test('quien no puso el código al registrarse lo pone al elegir plan, y los precios bajan', async ({
  page,
  request,
}, info) => {
  const codigo = `LEO${unico()}`;
  await unVendedorConCodigo(page, `Leo ${unico()}`, codigo);

  const app = await page.context().newPage();
  const correo = `tarde-${unico()}-${info.project.name}@correo-de-prueba.com`;
  await cuentaNueva(app, request, correo, 'Bar que llega tarde');
  const pro = app.getByRole('list', { name: 'Los planes' }).locator('.plan.pro');
  await expect(pro).not.toContainText('55,20');
  await app.getByRole('button', { name: '¿Tienes un código de vendedor?' }).click();
  await app.getByLabel('Tu código').fill(codigo.toLowerCase());
  await app.getByRole('button', { name: 'Aplicar' }).click();
  await expect(app.getByText(`Con ${codigo}: 20 % menos los 5 primeros meses`)).toBeVisible();
  await expect(pro).toContainText('55,20');
});

test('el descuento para todos sale igual en los precios de la web', async ({ page }) => {
  await page.route('**/v1/consultas/como_se_entra**', async (ruta) => {
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.json()) as { datos: Record<string, unknown> };
    cuerpo.datos['descuentoGeneral'] = {
      porcentaje: 25,
      meses: 6,
      planes: ['gestion', 'pro'],
      hasta: '2030-01-31',
    };
    await ruta.fulfill({ response: respuesta, json: cuerpo });
  });
  await abrirSinQueSeCaiga(page, `${WEB}precios/`);
  await expect(
    page.getByText('25 % menos los 6 primeros meses, en Gestión y Pro · hasta el 31 de enero'),
  ).toBeVisible();
  const deLa = (plan: string) => page.locator(`.tarjeta-plan[data-plan="${plan}"]`);
  await expect(deLa('pro').locator('strong')).toHaveText('51,75');
  await expect(deLa('pro').locator('s')).toHaveText('69 €');
  await expect(deLa('pro')).toContainText('Los 6 primeros meses. Después, 69 €');
  // El que no entra en la oferta, y el año, con su precio de siempre.
  await expect(deLa('pay').locator('strong')).toHaveText('79');
  const fila = page.getByRole('row', { name: /^Al mes, por local/ });
  await expect(fila).toContainText('51,75 €');
  await expect(fila).toContainText('11,24 €');
  await page.getByRole('button', { name: /^Al año/ }).click();
  await expect(deLa('pro').locator('strong')).toHaveText('759');
  await expect(deLa('pro').locator('s')).toBeEmpty();
});

test('el descuento para todos se prepara en el admin y no se ve hasta guardarlo', async ({
  page,
}) => {
  let mandado: unknown;
  await page.route('**/v1/comandos/admin_cambiar_el_descuento_general', async (ruta) => {
    mandado = ruta.request().postDataJSON();
    await ruta.fulfill({ json: { datos: {} } });
  });
  await entrarEnElAdmin(page);
  await irALaSeccion(page, 'Oferta general');
  await page.getByRole('switch', { name: 'Descuento para todos' }).click();
  await page.getByRole('textbox', { name: 'Cuánto menos pagan, en tanto por ciento' }).fill('25');
  await page.getByRole('textbox', { name: 'Cuántos meses' }).fill('6');
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await expect(page.getByText('Sin guardar: todavía no lo ve nadie')).toBeVisible();
  await expect(
    page.getByText('25 % menos los 6 primeros meses').filter({ visible: true }),
  ).toBeVisible();
  await expect(page.getByText('51,75 €')).toBeVisible();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect
    .poll(() => mandado)
    .toEqual({
      activo: true,
      porcentaje: 25,
      meses: 6,
      planes: ['gestion', 'esencial', 'pro'],
      hasta: null,
    });
});

// ── La comisión y los pagos (0248) ───────────────────────────────────────────

test('la comisión se pacta por pasos, se lee en su ficha y se cambia', async ({ page }) => {
  const nombre = `Lola${unico()} Mar`;
  await entrarEnElAdmin(page);
  await aVendedores(page);
  await page.getByRole('button', { name: 'Nuevo vendedor' }).click();
  await page.getByLabel('Nombre').fill(nombre);
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('button', { name: /^Pago escalonado/ }).click();
  await page.getByRole('switch', { name: 'Añadir un pago inicial' }).click();
  await page.getByRole('textbox', { name: 'Pago inicial con Pro, en euros' }).fill('30');
  // Lo que se le pagaría, y lo que queda, también de Gestión (0251).
  await expect(page.getByText(/El pago inicial se recupera en el mes 2/)).toBeVisible();
  await page.getByRole('combobox', { name: 'Con qué plan' }).selectOption('gestion');
  await expect(page.getByText(/El pago inicial se recupera en el mes 2/)).toBeVisible();
  await page.getByRole('button', { name: 'Crear el vendedor' }).click();

  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
  await page.getByRole('tab', { name: 'Comisión' }).click();
  await expect(page.getByRole('row', { name: /^Al pagar su mes 2, una vez/ })).toContainText(
    '30 €',
  );
  await expect(page.getByRole('row', { name: /^Meses 1 a 12 · 20 %/ })).toContainText('13,80 €');
  await page.getByRole('tab', { name: 'Pagos' }).click();
  await expect(page.getByText('Todavía no hay ningún mes cerrado')).toBeVisible();

  // Cambiarla parte de la suya, y vale para los que traiga desde hoy.
  await page.getByRole('tab', { name: 'Comisión' }).click();
  await page.getByRole('button', { name: 'Cambiar su comisión' }).click();
  await expect(page.getByText(/Los de antes siguen igual/)).toBeVisible();
  await page.getByRole('button', { name: /^Cuota lineal/ }).click();
  await expect(page.getByRole('switch', { name: 'Añadir un pago inicial' })).toBeChecked();
  await page.getByRole('switch', { name: 'Añadir un pago inicial' }).click();
  await page.getByRole('textbox', { name: 'Su parte, en tanto por ciento' }).fill('0');
  await expect(page.getByRole('button', { name: 'Guardar su comisión' })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Su parte, en tanto por ciento' }).fill('12,5');
  await page.getByRole('button', { name: 'Guardar su comisión' }).click();
  await expect(page.getByRole('row', { name: /^Siempre · 12,5 %/ })).toBeVisible();

  // En la lista se lee, y en la Auditoría queda dicho lo de antes y lo de ahora.
  await aVendedores(page);
  await expect(page.getByRole('button', { name: `Abrir ${nombre}` })).toContainText(
    /Cuota lineal · 12,5\s%/,
  );
  await irALaSeccion(page, 'Auditoría');
  await expect(
    page.getByText(
      new RegExp(
        `cambió la comisión de ${nombre}: cuota lineal · 12,5 % siempre\\. Antes, pago escalonado`,
      ),
    ),
  ).toBeVisible();
});

test('el contrato se sube con la comisión o después, y cada uno se queda con la suya', async ({
  page,
}) => {
  const nombre = `Nora${unico()} Paz`;
  const unPdf = (name: string) => ({
    name,
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n%%EOF'),
  });
  const elFichero = page.getByLabel('El contrato, en PDF').first();
  await entrarEnElAdmin(page);
  await aVendedores(page);
  await page.getByRole('button', { name: 'Nuevo vendedor' }).click();
  await page.getByLabel('Nombre').fill(nombre);
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('button', { name: /^Cuota lineal/ }).click();
  // Lo que no es un PDF se dice y no se queda puesto.
  await elFichero.setInputFiles({
    name: 'foto.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('una foto'),
  });
  await expect(page.getByText('Ese fichero no es un PDF.')).toBeVisible();
  await elFichero.setInputFiles(unPdf('El primero.pdf'));
  await expect(page.getByText('Se guarda junto a esta comisión.')).toBeVisible();
  await expect(page.getByText('Ese fichero no es un PDF.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Crear el vendedor' }).click();
  await page.getByRole('tab', { name: 'Comisión' }).click();
  await expect(page.getByRole('button', { name: /^Ver El primero/ })).toBeVisible();

  // Se cambia sin contrato: no frena, y dice que falta.
  await page.getByRole('button', { name: 'Cambiar su comisión' }).click();
  await page.getByRole('button', { name: /^Cuota lineal/ }).click();
  await page.getByRole('textbox', { name: 'Su parte, en tanto por ciento' }).fill('10');
  await expect(page.getByText('Sin contrato todavía')).toBeVisible();
  await page.getByRole('button', { name: 'Guardar su comisión' }).click();
  await expect(page.getByText('Falta su contrato')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Comisiones de antes' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'El primero' })).toContainText(
    /Cuota lineal · 20\s% siempre/,
  );

  // Y se sube después, viendo antes cuál es.
  await elFichero.setInputFiles(unPdf('El segundo.pdf'));
  await expect(page.getByText(/no se borra\. ¿Es este\?/)).toBeVisible();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Ver El segundo/ })).toBeVisible();
  await expect(page.getByText('Falta su contrato')).toHaveCount(0);

  const abierto = page.waitForResponse('**/v1/consultas/admin_abrir_el_contrato**');
  await page.getByRole('button', { name: /^Ver El primero/ }).click();
  expect((await abierto).status()).toBe(200);
  await irALaSeccion(page, 'Auditoría');
  await expect(
    page.getByText(new RegExp(`abrió el contrato de la comisión de ${nombre}`)),
  ).toBeVisible();
});

test('un vendedor que se va sin haber fallado sigue ganando los meses que se escriban', async ({
  page,
}) => {
  const nombre = `Hugo${unico()} Gil`;
  await unVendedorConCodigo(page, nombre, `HUGO${unico()}`);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Sus datos' }).click();
  await page.getByRole('button', { name: 'Dar de baja' }).click();
  const baja = page.getByRole('dialog', { name: `Dar de baja a ${nombre}` });
  await baja.getByRole('radio', { name: /^Se va sin haber fallado/ }).click();
  await expect(baja.getByLabel('Qué ha pasado')).toHaveCount(0);
  const meses = baja.getByRole('textbox', { name: 'Cuántos meses sigue ganando' });
  await expect(meses).toHaveValue('12');
  await meses.fill('3');
  await baja.getByRole('button', { name: /^Dar de baja a/ }).click();
  await expect(baja).toHaveCount(0);
  await page.getByRole('tab', { name: 'Comisión' }).click();
  await expect(page.getByRole('button', { name: 'Cambiar su comisión' })).toHaveCount(0);
  await irALaSeccion(page, 'Auditoría');
  await expect(
    page.getByText(new RegExp(`dio de baja a ${nombre}.*Sigue ganando 3 meses`)),
  ).toBeVisible();
});

/**
 * Los pagos necesitan un mes cerrado, y el día 1 no llega en una prueba: aquí se enseñan con respuestas
 * puestas. Que el mes se cierre, lo que cuenta y lo que se guarda, en `las-comisiones.prueba.ts`.
 */
test('antes de pagar se ve quién no cuenta, y el pago se apunta con su factura', async ({
  page,
}) => {
  const id = '11111111-1111-4111-8111-111111111111';
  const enMas = { gestion: 20, esencial: 20, pro: 20, pay: 20 };
  const comision = {
    tipo: 'lineal',
    escalones: [{ meses: null, menos: enMas }],
    inicial: null,
    desde: '2026-10-01',
  };
  const cifras = {
    traidos: 3,
    esteMes: 0,
    pagando: 2,
    enPrueba: 0,
    seVan: 0,
    sinPagar: 1,
    loUsan: 2,
    dormidos: 0,
    alMes: 13_800,
    diasDeMedia: 60,
  };
  const marta = {
    id,
    nombre: 'Marta Ejemplo',
    telefono: null,
    correo: null,
    notas: null,
    altaEn: '2026-10-01T10:00:00Z',
    bajaEn: null,
    codigos: [],
    cifras,
  };
  let pagado = false;
  let mandado: unknown;
  await page.route('**/v1/consultas/admin_los_vendedores**', (ruta) =>
    ruta.fulfill({
      json: {
        datos: {
          vendedores: [marta],
          sinVendedor: 0,
          deLaWeb: { ...cifras, traidos: 0, pagando: 0 },
          comisiones: {
            mes: '2026-12',
            ultimoCerrado: '2026-11',
            de: { [id]: { comision, pagado: 13_800, gana: 2760 } },
            deLaWeb: 0,
            pagos: [
              {
                mes: '2026-11',
                vendedorId: id,
                nombre: 'Marta Ejemplo',
                clientes: 2,
                importe: 2760,
                pagado,
              },
            ],
          },
        },
      },
    }),
  );
  await page.route('**/v1/consultas/admin_el_pago_de_un_mes**', (ruta) =>
    ruta.fulfill({
      json: {
        datos: {
          nombre: 'Marta Ejemplo',
          mes: '2026-11',
          pagaron: [
            {
              cliente: 'Bar Uno',
              plan: 'pro',
              mesDelCliente: 2,
              pagado: 6900,
              importe: 1380,
              porque: '20 %',
            },
            {
              cliente: 'Bar Dos',
              plan: 'pro',
              mesDelCliente: 1,
              pagado: 6900,
              importe: 1380,
              porque: '20 %',
            },
          ],
          noCuentan: [{ cliente: 'Bar Tres', motivo: 'impago' }],
          devueltos: [],
          arrastre: 0,
          despues: [],
          comision: 2760,
          pago: null,
          retencionDeAntes: null,
          hoy: '2026-12-29',
        },
      },
    }),
  );
  await page.route('**/v1/comandos/admin_apuntar_el_pago_al_vendedor', async (ruta) => {
    mandado = ruta.request().postDataJSON();
    pagado = true;
    await ruta.fulfill({ json: { datos: { total: 2926 } } });
  });
  await entrarEnElAdmin(page);
  await aVendedores(page);
  await expect(page.getByText(/Noviembre está cerrado: falta 1 pago, 27,60\s€/)).toBeVisible();
  await page.getByRole('button', { name: 'Ver los pagos' }).click();
  await page.getByRole('button', { name: 'Apuntar el pago de Marta Ejemplo' }).click();
  const hoja = page.getByRole('dialog', { name: 'Noviembre de Marta Ejemplo' });
  await expect(hoja.getByText('2 locales pagaron noviembre y 1 no cuenta')).toBeVisible();
  await expect(hoja.getByRole('list', { name: 'Los que no cuentan' })).toContainText(
    'Bar TresNo ha pagado: no cuenta',
  );
  // 27,60 € + 5,80 € − 4,14 €; y si es una empresa, sin retención.
  await expect(hoja.getByText('29,26 €')).toBeVisible();
  await hoja.getByRole('button', { name: 'Es una empresa' }).click();
  await expect(hoja.getByText('33,40 €')).toBeVisible();
  await expect(hoja.getByText(/Retención de IRPF/)).toHaveCount(0);
  await hoja.getByRole('button', { name: '15 %', exact: true }).click();
  await hoja.getByLabel('Número de su factura').fill('F-7');
  await hoja.getByRole('button', { name: 'Apuntar el pago' }).click();
  await expect
    .poll(() => mandado)
    .toEqual({
      vendedor_id: id,
      mes: '2026-11',
      retencion: 15,
      factura: 'F-7',
      pagado_el: '2026-12-29',
    });
  await expect(page.getByRole('dialog', { name: 'Pagos de noviembre' })).toContainText('Pagado');
  await page.keyboard.press('Escape');
  await expect(page.getByText('Noviembre está pagado entero.')).toBeVisible();
});

test('con la API de antes de las comisiones, el alta y la baja son las de siempre', async ({
  page,
}) => {
  for (const cual of ['admin_los_vendedores', 'admin_un_vendedor', 'admin_los_clientes']) {
    await page.route(`**/v1/consultas/${cual}**`, async (ruta) => {
      const respuesta = await ruta.fetch();
      const cuerpo = (await respuesta.json()) as { datos?: Record<string, unknown> };
      if (cuerpo.datos !== undefined) delete cuerpo.datos['comisiones'];
      await ruta.fulfill({ response: respuesta, json: cuerpo });
    });
  }
  let mandado: Record<string, unknown> = {};
  await page.route('**/v1/comandos/admin_crear_vendedor', async (ruta) => {
    mandado = ruta.request().postDataJSON() as Record<string, unknown>;
    await ruta.continue();
  });
  const nombre = `Pía${unico()} Sol`;
  await entrarEnElAdmin(page);
  await aVendedores(page);
  await page.getByRole('button', { name: 'Nuevo vendedor' }).click();
  await page.getByLabel('Nombre').fill(nombre);
  await page.getByRole('button', { name: 'Crear el vendedor' }).click();
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
  expect(Object.keys(mandado)).not.toContain('comision');
  await expect(page.getByRole('tab', { name: 'Pagos' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Sus datos' }).click();
  await page.getByRole('button', { name: 'Dar de baja' }).click();
  const baja = page.getByRole('dialog', { name: `Dar de baja a ${nombre}` });
  await baja.getByLabel('Por qué').fill('Ya no trabaja con nosotros');
  await baja.getByRole('button', { name: /^Dar de baja a/ }).click();
  await expect(page.getByText(/^De baja desde el/)).toBeVisible();
  // Al acabar puede quedar una lista a medio pedir, y su respuesta ya no tendría a quién llegar.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('aunque se toque «Nuevo vendedor» antes de que llegue la lista, se pregunta la comisión', async ({
  page,
}) => {
  await entrarEnElAdmin(page);
  let llega = () => {};
  const espera = new Promise<void>((resuelve) => {
    llega = resuelve;
  });
  await page.route('**/v1/consultas/admin_los_vendedores**', async (ruta) => {
    await espera;
    await ruta.continue();
  });
  await irALaSeccion(page, 'Vendedores');
  await page.getByRole('button', { name: 'Nuevo vendedor' }).click();
  await expect(page.getByRole('button', { name: 'Crear el vendedor' })).toHaveCount(0);
  llega();
  await expect(page.getByLabel('Nombre')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Siguiente' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Crear el vendedor' })).toHaveCount(0);
});

test('en el móvil, «Nuevo vendedor» no se mueve cuando llega la lista', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await entrarEnElAdmin(page);
  let llega = () => {};
  const espera = new Promise<void>((resuelve) => {
    llega = resuelve;
  });
  await page.route('**/v1/consultas/**', async (ruta) => {
    const pedido = ruta.request();
    if (`${pedido.url()}${pedido.postData() ?? ''}`.includes('admin_los_vendedores')) await espera;
    await ruta.continue();
  });
  await irALaSeccion(page, 'Vendedores');
  const nuevo = page.getByRole('button', { name: 'Nuevo vendedor' });
  const antes = await nuevo.boundingBox();
  llega();
  await expect(page.getByText(/, sin IVA/)).toBeVisible();
  expect((await nuevo.boundingBox())?.y).toBe(antes?.y);
});

test('en los precios de la web, pasar de plan no deja ninguna tarjeta borrosa', async ({
  page,
}) => {
  await abrirSinQueSeCaiga(page, WEB);
  const planes = page.getByRole('region', { name: 'Los planes de Estook' });
  await planes.scrollIntoViewIfNeeded();
  const borrosas = () =>
    planes.evaluate(
      (e) =>
        Array.from(e.querySelectorAll('.tarjeta-plan')).filter((t) =>
          getComputedStyle(t).filter.includes('blur'),
        ).length,
    );
  expect(await borrosas()).toBe(0);
  await page
    .getByRole('group', { name: 'Elige un plan' })
    .getByRole('button', { name: 'Pay' })
    .click();
  // En mitad del paso también: es cuando no se leía (0252).
  expect(await borrosas()).toBe(0);
  await expect(planes.locator('[data-plan="pay"]')).toContainText('Puedes cobrar con tu teléfono');
});
