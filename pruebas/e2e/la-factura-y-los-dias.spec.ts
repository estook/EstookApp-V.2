import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { elDia } from './el-dia.ts';
import { API, APP, consultarEnLaApi, consultasSueltas, ejecutarEnLaApi } from './en-la-app.ts';
import { unPdf } from './un-pdf.ts';

/**
 * Compras · La factura y la lista por días (0199, 22 y 25), en la pantalla y de principio a fin.
 *
 * Como en su maqueta (`docs/maquetas/compras-la-factura-y-los-dias.html`): adjuntar una que cuadra,
 * una que cobra de más y se reclama, una con un albarán sin registrar, escribirla a mano, no
 * guardarla dos veces y quitarla. **Lo que lee la IA se contesta aquí**: lo que se prueba es lo que
 * hace Estook con ello, y no se gasta nada.
 *
 * Con `CON_FOTOS_DE_COMPRAS=<carpeta>`, deja una foto de cada pantalla para ponerla junto a la maqueta.
 */

/** Nada se sale de su sitio, en ningún ancho. Y, si se pide, su foto. */
async function mirar(page: Page, proyecto: string, nombre: string): Promise<void> {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra, `${nombre} se sale de ancho`).toBeLessThanOrEqual(0);
  const carpeta = process.env['CON_FOTOS_DE_COMPRAS'];
  if (carpeta === undefined) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${carpeta}/${nombre}-${proyecto}.png` });
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-tema', 'oscuro');
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${carpeta}/${nombre}-${proyecto}-oscuro.png` });
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-tema', 'claro');
  });
}

interface Compra {
  readonly numero: string;
  readonly hace: number;
  /** Producto, cuántos y a cuánto. */
  readonly trae: readonly (readonly [string, number, number])[];
}

/** Un bar con Carnes Aranda y las compras que se digan. */
async function unBar(
  page: Page,
  request: APIRequestContext,
  quien: string,
  compras: readonly Compra[],
) {
  const correo = `${quien}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar de las facturas');
  await pagarPro(page);
  await sinElAlta(page);
  const encendido = await request.get(
    `${API}/pruebas/fogon?encendido=1&correo=${encodeURIComponent(correo)}`,
  );
  expect(encendido.status()).toBe(200);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const { proveedorId } = await ejecutarEnLaApi<{ proveedorId: string }>(
    request,
    token,
    'crear_proveedor',
    { nombre: 'Carnes Aranda', whatsapp: '600111222', correo: 'pedidos@carnes-inventadas.com' },
  );
  const productos: Record<string, string> = {};
  for (const nombre of new Set(compras.flatMap((c) => c.trae.map(([p]) => p)))) {
    const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
      request,
      token,
      'crear_producto',
      { nombre, unidad_de_uso: 'kg', formato: '1 kg', factor: 1, proveedor_id: proveedorId },
    );
    productos[nombre] = productoId;
  }
  for (const c of compras) {
    await ejecutarEnLaApi(request, token, 'recibir_albaran', {
      proveedor_id: proveedorId,
      numero: c.numero,
      fecha: elDia(-c.hace),
      lineas: c.trae.map(([p, formatos, precio]) => ({
        producto_id: productos[p],
        formatos,
        precio_centimos: precio,
      })),
    });
  }
  return { token, proveedorId, productos };
}

/** Lo que devuelve la lectura, como si la IA hubiera copiado bien el papel. */
async function laLecturaDice(
  page: Page,
  proveedorId: string,
  f: {
    readonly numero: string;
    readonly base: number;
    readonly albaranes: readonly (readonly [string, number, number])[];
    readonly lineas: readonly (readonly [string, string, number])[];
    readonly cargos?: number;
  },
) {
  await page.route('**/comandos/leer_factura_con_fogon', async (ruta) => {
    if (ruta.request().method() !== 'POST') {
      await ruta.continue();
      return;
    }
    await ruta.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*' },
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        datos: {
          otroPapel: null,
          proveedor: {
            como: 'seguro',
            id: proveedorId,
            nombre: 'Carnes Aranda',
            delPapel: { nombre: 'Carnes Aranda S.L.', nif: null, telefono: null, correo: null },
          },
          factura: {
            esAbono: false,
            numero: f.numero,
            fecha: elDia(-1),
            venceEl: elDia(29),
            baseCentimos: f.base,
            totalCentimos: f.base + f.base / 10,
            cargos: f.cargos === undefined ? [] : [{ texto: 'Portes', importeCentimos: f.cargos }],
            albaranes: f.albaranes.map(([numero, hace, importeCentimos]) => ({
              numero,
              fecha: elDia(-hace),
              importeCentimos,
            })),
            lineas: f.lineas.map(([albaran, texto, importeCentimos]) => ({
              albaran,
              texto,
              importeCentimos,
            })),
            faltan: [],
            suma: true,
          },
          yaGuardada: null,
          queda: { creditos: 100 },
        },
      }),
    });
  });
}

const unaFactura = (nombre: string) => ({
  name: nombre,
  mimeType: 'application/pdf',
  buffer: unPdf(['FACTURA']),
});

async function adjuntarElPdf(page: Page, nombre: string) {
  await page.getByLabel('PDF o fotos de la factura').setInputFiles(unaFactura(nombre));
  await expect(page.getByText(nombre)).toBeVisible({ timeout: 20_000 });
}

test('una factura que cuadra solo se guarda, y no entra dos veces', async ({
  page,
  request,
}, info) => {
  test.slow();
  const proyecto = info.project.name;
  const { token, proveedorId } = await unBar(page, request, `cuadra-${unico(info)}`, [
    {
      numero: '8790',
      hace: 12,
      trae: [
        ['Entrecot', 5, 2100],
        ['Pollo', 8, 390],
        ['Secreto', 2, 1180],
      ],
    }, // 105 + 31,20 + 23,60
    { numero: '8798', hace: 6, trae: [['Solomillo', 4, 2480]] }, // 99,20
    {
      numero: '8804',
      hace: 0,
      trae: [
        ['Pollo', 10, 390],
        ['Entrecot', 3, 2100],
      ],
    }, // 39 + 63
  ]);

  // ── Lo comprado, por días ──────────────────────────────────────────────────
  // Como si fuera la madrugada del día 1, con la jornada todavía en el mes anterior: se abre el mes del
  // calendario, que es donde está lo de hoy (lección 445).
  await consultasSueltas(page);
  await page.route('**/consultas/a_quien_se_compra*', async (ruta) => {
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.json()) as { datos: { hoy: string } };
    cuerpo.datos.hoy = elDia(-Number(elDia().slice(8)));
    await ruta.fulfill({ response: respuesta, json: cuerpo });
  });
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?ver=todo`);
  const deHoy = page.getByRole('region', { name: /^Hoy,/ });
  await expect(deHoy.getByText('102,00 €').first()).toBeVisible();
  await expect(
    deHoy.getByRole('button', { name: /Albarán 8804 · .* y .*Sin factura/ }),
  ).toBeVisible();
  await expect(page.getByText(/^\d compras? · .*€ sin IVA$/)).toBeVisible();
  // Este mes es el último que hay.
  await expect(page.getByRole('button', { name: 'El mes siguiente' })).toBeDisabled();
  await mirar(page, proyecto, 'dias');
  await page.unroute('**/consultas/a_quien_se_compra*');

  // ── Una compra: su factura, lo primero ─────────────────────────────────────
  await deHoy.getByRole('button', { name: /Albarán 8804/ }).click();
  const compra = page.getByRole('dialog', { name: 'Albarán de Carnes Aranda' });
  await expect(compra.getByText('Todavía sin factura')).toBeVisible();
  await expect(compra.getByRole('button', { name: 'Descargar en PDF' })).toBeVisible();
  await mirar(page, proyecto, 'compra');

  // ── Facturas: de quién falta ───────────────────────────────────────────────
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/facturas`);
  await expect(page.getByRole('heading', { name: /^Sin factura todavía/ })).toBeVisible();
  await expect(
    page.getByRole('button', { name: /^Carnes Aranda 3 compras · desde el/ }),
  ).toBeVisible();
  await expect(page.getByText('361,00 €')).toBeVisible();
  await page.getByRole('button', { name: /^Adjuntar factura/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'La factura' })).toBeVisible();
  await mirar(page, proyecto, 'adjuntar');

  await laLecturaDice(page, proveedorId, {
    numero: 'A-1182',
    base: 36_100,
    albaranes: [
      ['8790', 12, 15_980],
      ['8798', 6, 9_920],
      ['8804', 0, 10_200],
    ],
    lineas: [],
  });
  await adjuntarElPdf(page, 'factura-A-1182.pdf');
  await mirar(page, proyecto, 'adjuntar-puesta');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();

  // ── Cuadra: nada que revisar ───────────────────────────────────────────────
  await expect(page.getByRole('heading', { level: 1, name: 'Revisa la factura' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole('status').filter({ hasText: 'Cuadra' })).toBeVisible();
  await expect(page.getByText('¿Cuál es el bueno?')).toHaveCount(0);
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(3);
  await mirar(page, proyecto, 'revisar-cuadra');
  // Quitar una se nota al momento, y vuelve.
  await page.getByRole('checkbox', { name: /Albarán 8798/ }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Te cobran 99,20 € de más' }),
  ).toBeVisible();
  await page.getByRole('checkbox', { name: /Albarán 8798/ }).click();
  await page.getByRole('button', { name: 'Guardar la factura' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Factura guardada' })).toBeVisible();
  await expect(page.getByText('no se ha podido guardar')).toHaveCount(0);
  await mirar(page, proyecto, 'guardada');

  // ── Su ficha, con su papel ─────────────────────────────────────────────────
  await page.getByRole('button', { name: 'Ver la factura' }).click();
  const ficha = page.getByRole('dialog', { name: 'Factura A-1182' });
  await expect(ficha.getByText('Cubre 3 compras')).toBeVisible();
  await expect(ficha.getByText('Se guarda 6 años')).toBeVisible();
  await mirar(page, proyecto, 'factura');
  await ficha.getByRole('button', { name: 'Ver la factura' }).click();
  await expect(page.getByRole('img', { name: 'Hoja 1' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('link', { name: /Abrir/ })).toHaveAttribute('href', /.+/);

  // La compra ya la tiene, y nadie espera factura.
  const { esperan } = await consultarEnLaApi<{ esperan: unknown[] }>(
    request,
    token,
    'mis_facturas',
  );
  expect(esperan).toHaveLength(0);

  // ── Otra vez la misma, escrita a mano: no se guarda ────────────────────────
  await abrirSinQueSeCaiga(
    page,
    `${APP}#/almacen/compras/facturas?adjuntar=papel&de=${proveedorId}`,
  );
  await page.getByRole('button', { name: /^Escribir los datos/ }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Los datos de la factura' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(page.getByText('Escribe su número.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Número' }).fill('a 1182');
  await page.getByLabel('Fecha').fill(elDia(-1));
  await page.getByLabel('Base, sin IVA').fill('361,00');
  await mirar(page, proyecto, 'amano');
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar la factura' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Esta factura ya está guardada' }),
  ).toBeVisible();
  await mirar(page, proyecto, 'repetida');
  await page.getByRole('button', { name: 'Ver la que ya está' }).click();

  // ── Quitarla: sus compras vuelven a estar sin factura ──────────────────────
  await ficha.getByRole('button', { name: 'Quitar esta factura' }).click();
  await mirar(page, proyecto, 'quitar');
  await page.getByRole('button', { name: 'Quitarla', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Sin factura todavía/ })).toBeVisible();
});

test('te cobran de más: se ve cuál, y el mensaje para reclamarlo ya está escrito', async ({
  page,
  request,
}, info) => {
  test.slow();
  const proyecto = info.project.name;
  const { token, proveedorId, productos } = await unBar(page, request, `de-mas-${unico(info)}`, [
    { numero: '8790', hace: 12, trae: [['Entrecot', 5, 2100]] }, // 105
    {
      numero: '8804',
      hace: 6,
      trae: [
        ['Solomillo', 4, 2480],
        ['Pollo', 10, 390],
      ],
    }, // 99,20 + 39
  ]);
  await laLecturaDice(page, proveedorId, {
    numero: 'A-1183',
    base: 25_560, // 105 + 111,60 + 39
    albaranes: [
      ['8790', 12, 10_500],
      ['8804', 6, 15_060],
    ],
    lineas: [
      ['8790', 'ENTRECOT', 10_500],
      ['8804', 'SOLOMILLO', 11_160],
      ['8804', 'POLLO', 3_900],
    ],
  });
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/facturas?adjuntar=papel`);
  await adjuntarElPdf(page, 'factura-A-1183.pdf');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();

  const estado = page.getByRole('status').filter({ hasText: /Te cobran|Cuadra/ });
  await expect(estado).toHaveText('Te cobran 12,40 € de más', { timeout: 20_000 });
  await expect(page.getByText('La factura cobra 150,60 € y registraste 138,20 €')).toBeVisible();
  await mirar(page, proyecto, 'revisar-de-mas');

  // Si el bueno es el de la factura, se corrige el producto y cuadra.
  await page.getByRole('button', { name: 'El de la factura' }).click();
  await expect(page.getByText('Solomillo pasa de 24,80 a 27,90 €/kg desde hoy.')).toBeVisible();
  await expect(estado).toHaveText('Cuadra');
  await mirar(page, proyecto, 'revisar-corregida');
  // Pero el bueno es el que se registró.
  await page.getByRole('button', { name: 'El que registré' }).click();
  await expect(estado).toHaveText('Te cobran 12,40 € de más');
  await page.getByRole('button', { name: 'Guardar la factura' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Factura guardada' })).toBeVisible();
  await mirar(page, proyecto, 'guardada-de-mas');

  // ── Reclamar ───────────────────────────────────────────────────────────────
  await page.getByRole('button', { name: /^Reclamar los 12,40 €/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Así le llega' })).toBeVisible();
  const whatsapp = page.getByRole('link', { name: 'Enviar por WhatsApp' });
  await expect(whatsapp).toHaveAttribute('href', /^https:\/\/wa\.me\/34600111222\?text=.*A-1183/);
  await expect(page.getByRole('link', { name: 'Por correo' })).toHaveAttribute('href', /^mailto:/);
  await mirar(page, proyecto, 'reclamar');
  await whatsapp.evaluate((e) => {
    e.addEventListener('click', (x) => {
      x.preventDefault();
    });
  });
  await whatsapp.click();
  await page.getByRole('button', { name: 'Sí, enviado' }).click();
  const ficha = page.getByRole('dialog', { name: 'Factura A-1183' });
  await expect(ficha.getByText('Reclamada')).toBeVisible();
  await mirar(page, proyecto, 'factura-reclamada');

  // En la lista: lo que le pasa, y que ya se ha reclamado.
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/facturas`);
  await page.getByRole('radio', { name: /^No cuadran/ }).click();
  await expect(
    page.getByRole('button', {
      name: /^Carnes Aranda Factura A-1183 .*Te cobran 12,40 € de más.*Reclamada/,
    }),
  ).toBeVisible();
  await mirar(page, proyecto, 'facturas');

  // ── Al final era verdad: se cambia, y el precio nuevo llega al almacén ─────
  await page.getByRole('button', { name: /^Carnes Aranda Factura A-1183/ }).click();
  await ficha.getByRole('button', { name: 'Cambiar qué compras cubre' }).click();
  await page.getByRole('button', { name: 'El de la factura' }).click();
  await page.getByLabel('La factura dice de Solomillo').fill('111,60');
  await page.getByLabel('La factura dice de Solomillo').blur();
  await expect(estado).toHaveText('Cuadra');
  await page.getByRole('button', { name: 'Guardar los cambios' }).click();
  await expect(ficha.getByText('Cuadra')).toBeVisible();
  const { producto } = await consultarEnLaApi<{ producto: { precioCentimos: number | null } }>(
    request,
    token,
    'un_producto',
    { producto_id: productos['Solomillo'] ?? '' },
  );
  expect(producto.precioCentimos).toBe(2790);
});

test('un albarán de la factura que no está: se registra y se une solo a ella', async ({
  page,
  request,
}, info) => {
  test.slow();
  const proyecto = info.project.name;
  const { proveedorId } = await unBar(page, request, `falta-${unico(info)}`, [
    { numero: '8790', hace: 5, trae: [['Entrecot', 5, 2100]] },
  ]);
  await laLecturaDice(page, proveedorId, {
    numero: 'A-1184',
    base: 14_400,
    albaranes: [
      ['8790', 5, 10_500],
      ['8809', 2, 3_900],
    ],
    lineas: [],
  });
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/facturas?adjuntar=papel`);
  await adjuntarElPdf(page, 'factura-A-1184.pdf');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(page.getByText('Está en la factura, pero no entre tus compras.')).toBeVisible({
    timeout: 20_000,
  });
  await mirar(page, proyecto, 'revisar-falta');
  await page.getByRole('button', { name: 'Registrar esa compra' }).click();

  // Se guarda la factura, y se registra ese albarán: a mano ya se sabe de quién y su número.
  await expect(
    page.getByRole('heading', { level: 1, name: 'Registra el albarán 8809' }),
  ).toBeVisible();
  await page.getByRole('button', { name: /^A mano/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: '¿Qué has comprado?' })).toBeVisible();
  await page.getByRole('button', { name: 'Añadir Entrecot' }).click();
  await page.getByRole('textbox', { name: 'Cuántos de Entrecot' }).fill('3');
  await page.getByLabel('Precio de cada 1 kg').fill('13,00');
  await page.getByRole('button', { name: 'Añadir', exact: true }).click();
  await page.getByRole('button', { name: 'Registrar', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Compra registrada' })).toBeVisible();
  await mirar(page, proyecto, 'registrada');
  await page.getByRole('button', { name: /^Unida a la factura A-1184/ }).click();
  const ficha = page.getByRole('dialog', { name: 'Factura A-1184' });
  await expect(ficha.getByText('Cuadra')).toBeVisible();
  await expect(ficha.getByText('Cubre 2 compras')).toBeVisible();
});

test('si lo subido es un albarán se registra con las mismas hojas, y si trae su factura se guarda con ella', async ({
  page,
  request,
}, info) => {
  test.slow();
  const proyecto = info.project.name;
  const { proveedorId } = await unBar(page, request, `otro-papel-${unico(info)}`, [
    { numero: '8790', hace: 5, trae: [['Entrecot', 5, 2100]] },
  ]);
  const suProveedor = { como: 'seguro', id: proveedorId, nombre: 'Carnes Aranda', delPapel: {} };
  // La lectura de la factura dice que es un albarán…
  await page.route('**/comandos/leer_factura_con_fogon', async (ruta) => {
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.json()) as { datos: Record<string, unknown> };
    await ruta.fulfill({
      response: respuesta,
      json: {
        ...cuerpo,
        datos: { ...cuerpo.datos, otroPapel: 'albaran', proveedor: suProveedor },
      },
    });
  });
  // … y la del albarán, que es la factura que vino con el género.
  await page.route('**/comandos/leer_albaran_con_fogon', async (ruta) => {
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.json()) as { datos: Record<string, unknown> };
    await ruta.fulfill({
      response: respuesta,
      json: {
        ...cuerpo,
        datos: {
          ...cuerpo.datos,
          papel: 'factura',
          numero: 'FD-77',
          fecha: elDia(0),
          proveedor: suProveedor,
          factura: { baseCentimos: 3750, totalCentimos: 4125, cargosCentimos: 0 },
        },
      },
    });
  });
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/facturas?adjuntar=papel`);
  await page.getByLabel('PDF o fotos de la factura').setInputFiles({
    name: 'lo-que-sea.pdf',
    mimeType: 'application/pdf',
    buffer: unPdf(['UNO', 'DOS']),
  });
  await expect(page.getByText('2 hojas').first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Esto es un albarán, no una factura' }),
  ).toBeVisible({ timeout: 20_000 });
  await mirar(page, proyecto, 'otro-papel');
  await page.getByRole('button', { name: /^Registrarlo como compra/ }).click();
  // Las dos hojas, puestas.
  const hojas = page.getByRole('list', { name: 'Las hojas' }).getByRole('listitem');
  await expect(hojas).toHaveCount(2, { timeout: 20_000 });
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();

  await page.getByRole('button', { name: 'Es correcto: Entrecot' }).click({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Otro', exact: true }).click();
  await page.getByLabel('Cuánto llega de Entrecot').fill('3');
  await page.getByLabel('Cuánto llega de Entrecot').blur();
  await page.getByRole('button', { name: /^En Estook: no está en tu almacén/ }).click();
  await page
    .getByRole('dialog', { name: 'Elige el producto' })
    .getByRole('button', { name: 'No apuntar esta línea' })
    .click();
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(page.getByText('La factura se guarda 6 años, en Facturas.')).toBeVisible();
  await mirar(page, proyecto, 'con-factura');
  await page.getByRole('button', { name: 'Registrar la compra' }).click();
  await expect(page.getByRole('heading', { name: 'Compra registrada' })).toBeVisible();
  await expect(page.getByText('Su factura ya está guardada')).toBeVisible();
  await mirar(page, proyecto, 'registrada-con-factura');

  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/facturas`);
  await page.getByRole('button', { name: /^Carnes Aranda Factura FD-77 .*Cuadra/ }).click();
  const ficha = page.getByRole('dialog', { name: 'Factura FD-77' });
  await expect(ficha.getByText('Cubre 1 compra')).toBeVisible();
  await expect(ficha.getByRole('button', { name: 'Ver la factura' })).toBeVisible();
});

test('al enviar un pedido se avisa si el PDF sale sin la dirección del local', async ({
  page,
  request,
}, info) => {
  const { token, proveedorId, productos } = await unBar(page, request, `entregar-${unico(info)}`, [
    { numero: '8790', hace: 5, trae: [['Entrecot', 5, 2100]] },
  ]);
  const { pedidoId } = await ejecutarEnLaApi<{ pedidoId: string }>(request, token, 'crear_pedido', {
    proveedor_id: proveedorId,
    lineas: [{ producto_id: productos['Entrecot'], cantidad: 2 }],
  });
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?pedido=${pedidoId}`);
  await page.getByRole('button', { name: 'Enviar el pedido' }).click();
  await expect(page.getByText(/dirección de entrega/)).toBeVisible();
  await mirar(page, info.project.name, 'sin-direccion');
  // El aviso lleva a donde se pone.
  await page.getByRole('link', { name: 'Ponerla en Ajustes' }).click();
  await expect(page).toHaveURL(/#\/ajustes\/local/);
});
