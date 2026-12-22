import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarEsencial, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, APP, ejecutarEnLaApi } from './en-la-app.ts';
import { unPdf } from './un-pdf.ts';

/**
 * Fogón 1 · 2 y 1 · 3 (decisión 0098), en la pantalla.
 *
 * Con el Fogón de mentira de la API de pruebas, que contesta sin llamar a ningún modelo:
 *
 *   · **Lo que lee**: la merma dicha, la foto del albarán al recibir y la del Z al
 *     cerrar la caja. Cada una rellena la pantalla de siempre y avisa de que es un
 *     borrador; nada se apunta solo.
 *   · **Lo que revisa y prepara**: «Revisar mis datos» en Fogón, el horario de la semana
 *     con Fogón (que solo se pone en el borrador si se pulsa), la respuesta a una reseña
 *     y ajustar un pedido.
 *
 * Fogón se enciende **solo para la cuenta de la prueba**, como en `fogon.spec.ts`.
 */

async function elToken(page: Page): Promise<string> {
  return (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
}

async function consultar<T>(
  peticion: APIRequestContext,
  token: string,
  nombre: string,
): Promise<T> {
  const respuesta = await peticion.get(`${API}/v1/consultas/${nombre}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  expect(respuesta.status(), `${nombre}: ${await respuesta.text()}`).toBe(200);
  return ((await respuesta.json()) as { datos: T }).datos;
}

/** Una cuenta nueva, pagada, sin el alta y con Fogón encendido. */
async function unaCuentaConFogon(
  page: Page,
  request: APIRequestContext,
  correo: string,
  negocio: string,
): Promise<string> {
  await cuentaNueva(page, request, correo, negocio);
  await pagarEsencial(page);
  await sinElAlta(page);
  const encendido = await request.get(
    `${API}/pruebas/fogon?encendido=1&correo=${encodeURIComponent(correo)}`,
  );
  expect(encendido.status()).toBe(200);
  return elToken(page);
}

/** Una foto de verdad (un JPEG que el navegador sabe abrir), hecha en la página. */
async function unaFoto(page: Page): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const base64 = await page.evaluate(() => {
    const lienzo = document.createElement('canvas');
    lienzo.width = 320;
    lienzo.height = 240;
    const pincel = lienzo.getContext('2d');
    if (pincel !== null) {
      pincel.fillStyle = '#ffffff';
      pincel.fillRect(0, 0, 320, 240);
      pincel.fillStyle = '#000000';
      pincel.fillText('ALBARÁN 2024 · Tomate 3 cajas', 10, 40);
    }
    return lienzo.toDataURL('image/jpeg', 0.9).split(',')[1] ?? '';
  });
  return { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(base64, 'base64') };
}

/** El lunes de dentro de unas semanas, distinto en cada vuelta: una semana vacía. */
function unLunesLibre(): string {
  const semanas = 20 + Math.trunc(Math.random() * 400);
  const hoy = new Date(Date.now());
  const lunes = new Date(
    Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate() + semanas * 7),
  );
  const desdeElLunes = (lunes.getUTCDay() + 6) % 7;
  lunes.setUTCDate(lunes.getUTCDate() - desdeElLunes);
  return lunes.toISOString().slice(0, 10);
}

test('Fogón lee: la merma dicha, el albarán y el Z por foto', async ({ page, request }, info) => {
  test.slow();
  const correo = `fogon-lee-${unico(info)}@correo-de-prueba.com`;
  const token = await unaCuentaConFogon(page, request, correo, 'Bar Fogón lee');

  // ── La merma, dicha ──────────────────────────────────────────────────────
  await ejecutarEnLaApi(request, token, 'crear_producto', {
    nombre: 'Vino tinto',
    unidad_de_uso: 'ud',
    precio_centimos: 600,
    cantidad_inicial: 12,
  });
  await abrirSinQueSeCaiga(page, `${APP}#/?hacer=merma`);
  const merma = page.getByRole('dialog', { name: 'Apuntar una merma' });
  await merma
    .getByRole('textbox', { name: 'Qué se tira' })
    .fill('Se han roto dos botellas de vino');
  await merma.getByRole('button', { name: 'Entenderlo · 1 crédito' }).click();
  // Lo entendido se pone en la hoja de siempre: el producto, cuánto y por qué.
  await expect(
    merma.getByRole('button', { name: /Vino tinto · 2 ud · se ha caído o roto/ }),
  ).toBeVisible();
  await expect(merma.getByLabel('Cuánto')).toHaveValue('2');
  await expect(merma.getByRole('button', { name: 'Apuntar', exact: true })).toBeEnabled();
  await page.keyboard.press('Escape');

  // ── El albarán, por foto ─────────────────────────────────────────────────
  const { proveedorId } = await ejecutarEnLaApi<{ proveedorId: string }>(
    request,
    token,
    'crear_proveedor',
    {
      nombre: 'Frutas Fogón',
      contacto: 'Juan',
      dias_de_reparto: [1, 2, 3, 4, 5, 6, 7],
      plazo_de_entrega: 1,
      como_se_pide: 'telefono',
      forma_de_pago: 'transferencia',
      dias_de_pago: 30,
    },
  );
  const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
    request,
    token,
    'crear_producto',
    {
      nombre: 'Tomate pera',
      formato: 'Caja 5 kg',
      factor: 5,
      unidad_de_uso: 'kg',
      precio_centimos: 1000,
      proveedor_id: proveedorId,
    },
  );
  const { pedidoId, numero } = await ejecutarEnLaApi<{ pedidoId: string; numero: number }>(
    request,
    token,
    'crear_pedido',
    { proveedor_id: proveedorId, lineas: [{ producto_id: productoId, cantidad: 2 }] },
  );
  await ejecutarEnLaApi(request, token, 'enviar_pedido', {
    pedido_id: pedidoId,
    canal: 'telefono',
  });
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?pedido=${pedidoId}&recibir=1`);
  const recibir = page.getByRole('main');
  await expect(
    recibir.getByText(new RegExp(`pedido ${String(numero)} · 1 producto`)),
  ).toBeVisible();
  await recibir.getByRole('button', { name: /^Con una foto del albarán/ }).click();
  await recibir.getByLabel('Foto del albarán').setInputFiles(await unaFoto(page));
  // Lo leído entra en las líneas, marcado, y lo que no se sabe qué es, se dice.
  await expect(recibir.getByText('Leído por Fogón')).toBeVisible({ timeout: 15_000 });
  await expect(recibir.getByText('Borrador de Fogón.')).toBeVisible();
  await expect(recibir.getByLabel('Nº del albarán')).toHaveValue('A-2024');
  await expect(recibir.getByText('Lo leído suma lo mismo que el papel.')).toBeVisible();
  // Lo que no se sabe qué es se pregunta, y hasta contestarlo no se puede apuntar.
  const apuntar = recibir.getByRole('button', { name: 'Registrar', exact: true });
  await expect(recibir.getByRole('heading', { name: 'Revisa este y listo' })).toBeVisible();
  await expect(recibir.getByText(/Algo que no tienes/)).toBeVisible();
  await expect(apuntar).toBeDisabled();
  await recibir.getByRole('button', { name: 'No apuntarlo' }).click();
  await expect(recibir.getByRole('heading', { name: 'Todo claro' })).toBeVisible();
  await expect(apuntar).toBeEnabled();

  // ── El Z, por foto ───────────────────────────────────────────────────────
  await abrirSinQueSeCaiga(page, `${APP}#/servicio/jornada/cierre`);
  await page.getByLabel('Foto del Z').setInputFiles(await unaFoto(page));
  await expect(page.getByText('Borrador de Fogón.')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByLabel('Total facturado')).toHaveValue(/1\.?234,50/);
});

/** Cuánto se sale de lado la página, o el texto de un botón del suyo: tiene que ser nada. */
const loQueSeSale = (page: Page) =>
  page.evaluate(() =>
    Math.max(
      document.documentElement.scrollWidth - document.documentElement.clientWidth,
      // Lo de dentro de cada botón (icono y texto), contra el botón: centrado, se sale por los dos lados.
      ...Array.from(document.querySelectorAll('main button')).map((b) => {
        const dentro = document.createRange();
        dentro.selectNodeContents(b);
        const caja = b.getBoundingClientRect();
        const contenido = dentro.getBoundingClientRect();
        return contenido.width === 0
          ? 0
          : Math.max(caja.left - contenido.left, contenido.right - caja.right);
      }),
      // Un texto recortado con puntos suspensivos tampoco: «malla (2 …» se confunde.
      ...Array.from(document.querySelectorAll('main .truncate')).map(
        (e) => e.scrollWidth - e.clientWidth,
      ),
      // Y un icono aplastado para que quepa el texto, que también es salirse (lección 357).
      ...Array.from(document.querySelectorAll('main button svg')).map((i) => {
        const pide = Number(i.getAttribute('width') ?? 0);
        const tiene = i.getBoundingClientRect().width;
        return tiene === 0 && i.closest('button')?.getBoundingClientRect().width === 0
          ? 0
          : pide - tiene;
      }),
    ),
  );

const foto = async (page: Page, info: { project: { name: string } }, cual: string) => {
  if (process.env['CON_FOTOS_DE_LA_LECTURA'] !== undefined) {
    await page.screenshot({
      path: `${process.env['CON_FOTOS_DE_LA_LECTURA']}/${info.project.name}-${cual}.png`,
      fullPage: true,
    });
  }
};

test('un albarán con dudas no entra callado, y no entra dos veces', async ({
  page,
  request,
}, info) => {
  test.slow();
  const correo = `fogon-duda-${unico(info)}@correo-de-prueba.com`;
  const token = await unaCuentaConFogon(page, request, correo, 'Bar Fogón duda');
  const { proveedorId } = await ejecutarEnLaApi<{ proveedorId: string }>(
    request,
    token,
    'crear_proveedor',
    { nombre: 'Pescados Inventados' },
  );
  const crear = async (que: Record<string, unknown>) => {
    const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
      request,
      token,
      'crear_producto',
      { unidad_de_uso: 'kg', proveedor_id: proveedorId, ...que },
    );
    return productoId;
  };
  const gambon = await crear({ nombre: 'Gambón', formato: 'Caja 2 kg', factor: 2 });
  const mejillon = await crear({ nombre: 'Mejillón', formato: 'Malla', factor: 2 });
  const calamar = await crear({ nombre: 'Calamar', precio_centimos: 920 });
  await crear({ nombre: 'Salsa de soja', unidad_de_uso: 'ud' });

  // Lo que contesta la lectura, puesto aquí: cada línea con su duda.
  const linea = (que: Record<string, unknown>) => ({
    producto: null,
    quiza: null,
    formatos: null,
    cantidad: null,
    precioCentimos: null,
    importeCentimos: null,
    precioDelPapelCentimos: null,
    nombrePropuesto: null,
    lote: null,
    caducaEl: null,
    cantidadDelPapel: 3,
    unidad: 'CJ',
    porUnidad: null,
    puedeTraer: [],
    dudas: [],
    ...que,
  });
  const producto = (
    id: string,
    nombre: string,
    formato: string | null,
    factor: number,
    precioCentimos: number | null = null,
  ) => ({
    id,
    nombre,
    formato,
    factor,
    unidadDeUso: 'kg',
    pesoVariable: false,
    hay: 0,
    precioCentimos,
  });
  await page.route('**/comandos/leer_albaran_con_fogon', (ruta) =>
    ruta.fulfill({
      json: {
        datos: {
          papel: 'albaran',
          numero: '2231',
          fecha: '2026-12-20',
          otroProveedor: null,
          // Estook lo lee del papel: se parece a uno tuyo, y se pregunta.
          proveedor: {
            como: 'quiza',
            id: proveedorId,
            nombre: 'Pescados Inventados',
            delPapel: { nombre: 'PESCADOS INVENTADOS SL', nif: null, telefono: null, correo: null },
          },
          lecturaId: null,
          suma: 'no_cuadra',
          diferenciaCentimos: 2160,
          dudas: ['suma'],
          yaRegistrado: null,
          queda: { hoy: 10, mes: 100, delMes: 100 },
          lineas: [
            linea({
              texto: 'CALAMAR LIMPIO BOLSA 1K',
              producto: producto(calamar, 'Calamar', null, 1, 920),
              formatos: 4,
              cantidad: 4,
              cantidadDelPapel: 4,
              unidad: 'KG',
              porUnidad: 1,
              importeCentimos: 3760,
              precioDelPapelCentimos: 940,
            }),
            linea({
              texto: 'GAMBON 20/30 CJ',
              quiza: producto(gambon, 'Gambón', 'Caja 2 kg', 2),
              formatos: 3,
              cantidad: 6,
              porUnidad: 2,
              importeCentimos: 9540,
              // Mal leído: un 7 donde pone un 1 (31,80 €). La cuenta con el importe lo descubre.
              precioDelPapelCentimos: 3780,
              dudas: ['producto'],
            }),
            linea({
              texto: 'MEJILLON MALLA',
              unidad: 'MLL',
              quiza: producto(mejillon, 'Mejillón', 'Malla', 2),
              puedeTraer: [2],
              importeCentimos: 1356,
              precioDelPapelCentimos: 452,
              dudas: ['producto', 'unidad'],
            }),
            linea({
              texto: 'SALSA SOJA 1L',
              cantidadDelPapel: 2,
              unidad: 'UD',
              nombrePropuesto: 'Salsa de soja',
              importeCentimos: 700,
              precioDelPapelCentimos: 350,
            }),
            linea({
              texto: 'TONICA 24X20CL',
              cantidadDelPapel: 2,
              dudas: ['devolucion'],
            }),
          ],
        },
      },
    }),
  );

  const siguiente = page.getByRole('button', { name: 'Siguiente', exact: true });
  /** Las hojas, enviadas, y el proveedor que ha leído Estook, dicho que sí. */
  const leerlo = async () => {
    await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos`);
    await page.getByRole('button', { name: 'Registrar compra', exact: true }).click();
    await page.getByRole('button', { name: /^Con una foto o un PDF/ }).click();
    await expect(page.getByRole('heading', { name: 'Las hojas del albarán' })).toBeVisible();
    // Nada se lee hasta «Enviar».
    await page.getByLabel('Foto del albarán').setInputFiles(await unaFoto(page));
    await expect(page.getByRole('list', { name: 'Las hojas' }).getByRole('listitem')).toHaveCount(
      1,
    );
    await page.getByRole('button', { name: 'Enviar', exact: true }).click();
    await expect(page.getByRole('heading', { name: '¿Es Pescados Inventados?' })).toBeVisible();
    await page.getByRole('button', { name: /^Sí, es Pescados Inventados/ }).click();
    await expect(page.getByRole('heading', { name: 'Revisa la compra' })).toBeVisible();
  };
  /** Fila a fila: lo que se dio por bueno, lo que se parece, lo que trae cada malla y lo nuevo. */
  const revisarlo = async () => {
    await expect(siguiente).toBeDisabled();
    await page.getByRole('button', { name: 'Dar por buena la 1 correcta' }).click();
    await expect(page.getByText('Se parece, pero míralo: el nombre no es igual.')).toHaveCount(2);
    await page.getByRole('button', { name: 'Es correcto: Gambón' }).click();
    // Un precio mal leído no pasa callado: sale en naranja y se arregla con la cuenta del papel.
    await expect(
      page.getByText('3 × 37,80 € no da los 95,40 € que pone el papel. Mira el precio.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Usar 31,80 €' }).click();
    await page.getByRole('button', { name: 'Es correcto: Mejillón' }).click();
    await page.getByRole('button', { name: '2 kg', exact: true }).click();
    // 3 mallas de 2 kg: entran 6 kg.
    await expect(page.getByLabel('Cuánto llega de Mejillón')).toHaveValue('3');
    await expect(
      page.getByRole('listitem').filter({ hasText: 'MEJILLON MALLA' }).getByText('Había 0 → 6 kg'),
    ).toBeVisible();
    // Lo que no está en el almacén se busca o se crea: aquí se busca.
    await page.getByRole('button', { name: /^En Estook: no está en tu almacén/ }).click();
    const elegir = page.getByRole('dialog', { name: 'Elige el producto' });
    await elegir.getByLabel('Busca en tu almacén').fill('soja');
    await elegir.getByRole('button', { name: /^Salsa de soja/ }).click();
    await expect(page.getByLabel('Cuánto llega de Salsa de soja')).toHaveValue('2');
    // La devolución no entra: sale tachada.
    await expect(page.getByText('No se apunta')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Todo revisado' })).toBeVisible();
    // Falta comparar el papel, que no suma.
    await expect(siguiente).toBeDisabled();
    await expect(page.getByText('Lo leído suma 21,60 € menos que el papel.')).toBeVisible();
    await page.getByRole('button', { name: 'Ya lo he comparado' }).click();
    await expect(siguiente).toBeEnabled();
  };

  await leerlo();
  await foto(page, info, '1');

  // Lo nuevo se crea con la ventana de siempre, con el nombre ya puesto.
  await page.getByRole('button', { name: 'Crear «Salsa de soja»' }).click();
  const alta = page.getByRole('dialog', { name: 'Un producto nuevo' });
  await expect(alta.getByLabel('Producto', { exact: true })).toHaveValue('Salsa de soja');
  await alta.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
  await expect(alta).toBeHidden();

  await revisarlo();
  // Escrito a mano y sin cuadrar: se avisa, pero manda la persona.
  const precio = page.getByLabel('Precio de Calamar');
  await precio.fill('7,40');
  await precio.blur();
  await expect(
    page.getByText(
      '4 × 7,40 € no da los 37,60 € que pone el papel. Lo has escrito tú: se apunta así.',
    ),
  ).toBeVisible();
  await expect(siguiente).toBeEnabled();
  await page.getByRole('button', { name: 'Usar 9,40 €' }).click();
  await expect(
    page.getByRole('listitem').filter({ hasText: 'CALAMAR' }).getByText('Cuadra con el papel'),
  ).toBeVisible();
  expect(await loQueSeSale(page)).toBeLessThanOrEqual(0);
  await foto(page, info, '2');

  await siguiente.click();
  await expect(page.getByRole('heading', { name: '¿Lo registro?' })).toBeVisible();
  await expect(page.getByText('153,56 €')).toBeVisible();
  await expect(page.getByText('ha subido de precio')).toBeVisible();
  expect(await loQueSeSale(page)).toBeLessThanOrEqual(0);
  await foto(page, info, '3');
  await page.getByRole('button', { name: 'Registrar la compra' }).click();
  await expect(page.getByRole('heading', { name: 'Compra registrada' })).toBeVisible();
  await page.getByRole('button', { name: 'Hecho' }).click();

  // El mismo papel otra vez: lo dice, y seguir lo decide una persona.
  await leerlo();
  await revisarlo();
  await siguiente.click();
  await page.getByRole('button', { name: 'Registrar la compra' }).click();
  await expect(page.getByText('Esta compra ya está registrada')).toBeVisible();
  await foto(page, info, '4');
  await page.getByRole('button', { name: 'Es otra, seguir' }).click();
  await expect(page.getByRole('heading', { name: 'Compra registrada' })).toBeVisible();
});

test('el albarán se lee también en PDF, varios y con todas sus hojas o ninguna', async ({
  page,
  request,
}, info) => {
  test.slow();
  const correo = `fogon-pdf-${unico(info)}@correo-de-prueba.com`;
  const token = await unaCuentaConFogon(page, request, correo, 'Bar Fogón PDF');
  const { proveedorId } = await ejecutarEnLaApi<{ proveedorId: string }>(
    request,
    token,
    'crear_proveedor',
    { nombre: 'Verduras Inventadas' },
  );
  await ejecutarEnLaApi(request, token, 'crear_producto', {
    nombre: 'Tomate',
    unidad_de_uso: 'kg',
    proveedor_id: proveedorId,
  });

  // Lo que viaja: se mira y se deja pasar, para que lo conteste la API de verdad.
  const mandado: { foto?: unknown; fotos?: { tipo: string; base64: string }[] }[] = [];
  await page.route('**/comandos/leer_albaran_con_fogon', async (ruta) => {
    if (ruta.request().method() === 'POST') mandado.push(ruta.request().postDataJSON() as never);
    await ruta.continue();
  });

  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos`);
  await page.getByRole('button', { name: 'Registrar compra', exact: true }).click();
  await page.getByRole('button', { name: /^Con una foto o un PDF/ }).click();
  const subir = page.getByLabel('PDF o fotos del albarán');
  const hojas = page.getByRole('list', { name: 'Las hojas' }).getByRole('listitem');
  const pdf = (cuantas: number, nombre = 'albaran.pdf') => ({
    name: nombre,
    mimeType: 'application/pdf',
    buffer: unPdf(Array.from({ length: cuantas }, (_, i) => `ALBARAN hoja ${String(i + 1)}`)),
  });

  // Nada se sale de su sitio con los dos botones.
  await expect(page.getByRole('button', { name: /^Un PDF o fotos/ })).toBeVisible();
  expect(await loQueSeSale(page)).toBeLessThanOrEqual(0);
  await foto(page, info, 'pdf');

  // Más de las que caben: se dice, y no se añade ninguna ni se gasta nada.
  await subir.setInputFiles(pdf(7));
  await expect(page.getByText(/^Son 7 hojas y solo caben 6 más/)).toBeVisible({ timeout: 20_000 });
  await expect(hojas).toHaveCount(0);

  // Varios PDF antes de enviar: se ven, y la que sobra se quita.
  await subir.setInputFiles(pdf(2));
  await expect(hojas).toHaveCount(2, { timeout: 20_000 });
  await subir.setInputFiles(pdf(1, 'otra-hoja.pdf'));
  await expect(hojas).toHaveCount(3, { timeout: 20_000 });
  await expect(page.getByText(/^2 PDF ·/)).toBeVisible();
  await page.getByRole('button', { name: 'Quitar la hoja 3' }).click();
  await expect(hojas).toHaveCount(2);
  expect(mandado).toHaveLength(0);
  expect(await loQueSeSale(page)).toBeLessThanOrEqual(0);
  await foto(page, info, 'pdf-hojas');

  // Dos hojas, dos fotos en una sola lectura.
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  // El papel no dice de quién es: se pregunta, nunca se supone.
  await expect(page.getByRole('heading', { name: '¿De quién es este papel?' })).toBeVisible({
    timeout: 30_000,
  });
  expect(mandado).toHaveLength(1);
  expect(mandado[0]?.foto).toBeUndefined();
  expect(mandado[0]?.fotos?.map((f) => f.tipo)).toEqual(['image/jpeg', 'image/jpeg']);
  await page.getByRole('button', { name: /^Verduras Inventadas/ }).click();

  // Cajas en el papel y kilos en el almacén: se confirma, y se escribe cuánto ha llegado. Lo que
  // no tienes, o se crea o no se apunta.
  await expect(page.getByText('Lo leído suma lo mismo que el papel.')).toBeVisible();
  await page.getByRole('button', { name: 'Es correcto: Tomate' }).click();
  await expect(page.getByText('¿Cuántos kg trae cada cj?')).toBeVisible();
  await page.getByRole('button', { name: 'Otro', exact: true }).click();
  const cuanto = page.getByLabel('Cuánto llega de Tomate');
  await cuanto.fill('15');
  await cuanto.blur();
  await expect(page.getByText('Había 0 → 15 kg')).toBeVisible();
  await page.getByRole('button', { name: /^En Estook: no está en tu almacén/ }).click();
  await page
    .getByRole('dialog', { name: 'Elige el producto' })
    .getByRole('button', { name: 'No apuntar esta línea' })
    .click();
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(page.getByText('La foto del albarán se guarda 3 meses.')).toBeVisible();
  const registrada = page.waitForResponse('**/comandos/recibir_albaran');
  await page.getByRole('button', { name: 'Registrar la compra' }).click();
  const { datos } = (await (await registrada).json()) as { datos: { albaranId: string } };
  await expect(page.getByRole('heading', { name: 'Compra registrada' })).toBeVisible();

  // Y la foto se ve en la compra, hoja a hoja, hasta que se borra sola.
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?albaran=${datos.albaranId}`);
  // Abre la app entera y después la ficha: con la máquina cargada pasa de cinco segundos.
  await expect(page.getByRole('link', { name: 'Hoja 1' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('link', { name: 'Hoja 2' })).toBeVisible();
  await expect(page.getByText(/^Se guarda hasta el/)).toBeVisible();
});

test('Fogón revisa y prepara: la revisión, el horario, la reseña y el pedido', async ({
  page,
  request,
}, info) => {
  test.slow();
  const correo = `fogon-prepara-${unico(info)}@correo-de-prueba.com`;
  const token = await unaCuentaConFogon(page, request, correo, 'Bar Fogón prepara');
  await ejecutarEnLaApi(request, token, 'crear_platos', {
    seccion_id: null,
    platos: [{ nombre: 'Croquetas de la casa', precio_centimos: 900 }],
  });

  // ── Revisar mis datos, en Fogón ──────────────────────────────────────────
  await abrirSinQueSeCaiga(page, `${APP}#/`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15_000 });
  const ventana = page.getByRole('dialog', { name: 'Fogón' });
  await expect(async () => {
    if (!(await ventana.isVisible())) await page.keyboard.press('Control+j');
    await expect(ventana).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  const revision = ventana.getByRole('region', { name: 'Revisar mis datos' });
  await revision.getByRole('button', { name: /Revisar mis datos/ }).click();
  await revision.getByRole('button', { name: 'Revisar ahora · 3 créditos' }).click();
  // Lo de las reglas: el plato sin escandallo, sin IA y sin señalar a nadie.
  await expect(
    revision.getByText(/1 plato de la carta sin escandallo: Croquetas de la casa/),
  ).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('Escape');

  // ── El horario de la semana, con Fogón ───────────────────────────────────
  const quien = await consultar<{ organizacion: { id: string }; local: { id: string } }>(
    request,
    token,
    'quien_soy',
  );
  await ejecutarEnLaApi(request, token, 'invitar_persona', {
    nombre: 'Marta',
    rol: 'cocinero',
    organizacion_id: quien.organizacion.id,
    local_id: quien.local.id,
  });
  const lunes = unLunesLibre();
  await abrirSinQueSeCaiga(page, `${APP}#/horario?semana=${lunes}`);
  await page.getByRole('button', { name: 'Hacer el cuadrante con Fogón' }).click();
  const cuadrante = page.getByRole('dialog', { name: 'El horario, con Fogón' });
  // Pregunta los días fuertes y a quién quieres; las horas ya las sabe.
  await expect(cuadrante.getByText('¿Qué días se vende más?')).toBeVisible({ timeout: 15_000 });
  await cuadrante.getByRole('button', { name: /Marta · cocina/ }).click();
  await cuadrante.getByRole('button', { name: 'Hacer el horario · 3 créditos' }).click();
  await expect(cuadrante.getByText('Borrador de Fogón.')).toBeVisible({ timeout: 15_000 });
  await expect(cuadrante.getByText(/Marta 12:00–16:00/).first()).toBeVisible();
  await cuadrante.getByRole('button', { name: 'Ponerlo en el borrador' }).click();
  // Cinco días por persona que ficha (la dueña de la cuenta también ficha).
  await expect(page.getByText(/\d+ tramos puestos por Fogón/)).toBeVisible({ timeout: 15_000 });

  // ── La respuesta a una reseña ────────────────────────────────────────────
  await abrirSinQueSeCaiga(page, `${APP}#/negocio/resenas`);
  await page
    .getByRole('textbox', { name: 'La reseña' })
    .fill('Muy rico todo, pero tardaron mucho.');
  await page.getByRole('button', { name: '3 estrellas' }).click();
  await page.getByRole('button', { name: 'Escribir la respuesta · 1 crédito' }).click();
  await expect(page.getByRole('textbox', { name: 'La respuesta' })).toHaveValue(
    'Esto es Fogón de pruebas: no he llamado a ningún modelo.',
    { timeout: 15_000 },
  );

  // ── Ajustar un pedido ────────────────────────────────────────────────────
  const { proveedorId } = await ejecutarEnLaApi<{ proveedorId: string }>(
    request,
    token,
    'crear_proveedor',
    {
      nombre: 'Harinas Fogón',
      contacto: 'Ana',
      dias_de_reparto: [1, 2, 3, 4, 5, 6, 7],
      plazo_de_entrega: 1,
      como_se_pide: 'telefono',
      forma_de_pago: 'transferencia',
      dias_de_pago: 30,
    },
  );
  const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
    request,
    token,
    'crear_producto',
    { nombre: 'Harina', unidad_de_uso: 'kg', precio_centimos: 90, proveedor_id: proveedorId },
  );
  const { pedidoId } = await ejecutarEnLaApi<{ pedidoId: string }>(request, token, 'crear_pedido', {
    proveedor_id: proveedorId,
    lineas: [{ producto_id: productoId, cantidad: 1 }],
  });
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?pedido=${pedidoId}`);
  // Un botón, lo que pasa y ya están cambiadas, con su porqué y con «Deshacer» (0199, 24).
  await page.getByRole('button', { name: 'Ajustar con Fogón' }).click();
  await expect(page.getByText(/2 créditos/)).toBeVisible();
  await page.getByRole('textbox', { name: 'Qué cambia' }).fill('El sábado tenemos una boda de 60');
  await page.getByRole('button', { name: 'Ajustar', exact: true }).click();
  const loDeFogon = page.getByRole('region', { name: 'Lo que ha cambiado Fogón' });
  await expect(loDeFogon.getByText('Más gente el sábado.')).toBeVisible({ timeout: 15_000 });
  const harina = page.getByRole('textbox', { name: 'Cuántos de Harina' });
  await expect(harina).not.toHaveValue('1');
  await loDeFogon.getByRole('button', { name: 'Deshacer' }).click();
  await expect(harina).toHaveValue('1');
});
