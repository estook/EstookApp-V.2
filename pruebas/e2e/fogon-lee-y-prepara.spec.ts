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

  // Lo que contesta la lectura, puesto aquí: cada línea con su duda.
  const linea = (que: Record<string, unknown>) => ({
    producto: null,
    quiza: null,
    formatos: null,
    cantidad: null,
    precioCentimos: null,
    importeCentimos: null,
    lote: null,
    caducaEl: null,
    cantidadDelPapel: 3,
    unidad: 'cj',
    porUnidad: null,
    puedeTraer: [],
    dudas: [],
    ...que,
  });
  const producto = (id: string, nombre: string, formato: string | null, factor: number) => ({
    id,
    nombre,
    formato,
    factor,
    unidadDeUso: 'kg',
    pesoVariable: false,
  });
  await page.route('**/comandos/leer_albaran_con_fogon', (ruta) =>
    ruta.fulfill({
      json: {
        datos: {
          numero: '2231',
          fecha: '2026-12-20',
          otroProveedor: null,
          suma: 'no_cuadra',
          diferenciaCentimos: 2160,
          dudas: ['suma'],
          yaRegistrado: null,
          queda: { hoy: 10, mes: 100, delMes: 100 },
          lineas: [
            linea({
              texto: 'CALAMAR LIMPIO BOLSA 1K',
              producto: producto(calamar, 'Calamar', null, 1),
              formatos: 4,
              cantidad: 4,
              cantidadDelPapel: 4,
              unidad: 'kg',
              porUnidad: 1,
              importeCentimos: 3760,
            }),
            linea({
              texto: 'GAMBON 20/30 CJ',
              quiza: producto(gambon, 'Gambón', 'Caja 2 kg', 2),
              formatos: 3,
              cantidad: 6,
              porUnidad: 2,
              importeCentimos: 9540,
              dudas: ['producto'],
            }),
            linea({
              texto: 'MEJILLON MALLA',
              unidad: 'mll',
              quiza: producto(mejillon, 'Mejillón', 'Malla', 2),
              puedeTraer: [2],
              dudas: ['unidad'],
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

  const recibirlo = async () => {
    await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos`);
    await page.getByRole('button', { name: 'Registrar compra', exact: true }).click();
    await page.getByRole('button', { name: /^Con una foto o un PDF/ }).click();
    await page.getByRole('button', { name: /^Pescados Inventados/ }).click();
  };
  await recibirlo();
  const hoja = page.getByRole('region', { name: 'Lo que llega de Pescados Inventados' });
  await hoja.getByLabel('Foto del albarán').setInputFiles(await unaFoto(page));
  await expect(hoja.getByRole('heading', { name: 'Revisa estos 4 y listo' })).toBeVisible();
  const apuntar = hoja.getByRole('button', { name: 'Registrar', exact: true });
  await expect(apuntar).toBeDisabled();
  if (process.env['CON_FOTOS_DE_LA_LECTURA'] !== undefined) {
    await page.screenshot({
      path: `${process.env['CON_FOTOS_DE_LA_LECTURA']}/${info.project.name}-1.png`,
    });
  }

  await expect(hoja.getByText('Lo leído suma 21,60 € menos que el papel.')).toBeVisible();
  await hoja.getByRole('button', { name: 'Ya lo he comparado' }).click();
  await hoja.getByRole('button', { name: 'Sí, es ese' }).click();
  await expect(hoja.getByText(/¿Cuánto trae cada malla\? Llegan 3\./)).toBeVisible();
  await hoja.getByRole('button', { name: '2 kg', exact: true }).click();
  await expect(hoja.getByText('Es una devolución: no entra en el almacén.')).toBeVisible();
  await expect(apuntar).toBeDisabled();
  await hoja.getByRole('button', { name: 'Entendido' }).click();
  await expect(hoja.getByRole('heading', { name: 'Todo claro' })).toBeVisible();
  // Nada se sale de su sitio.
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
  if (process.env['CON_FOTOS_DE_LA_LECTURA'] !== undefined) {
    await page.screenshot({
      path: `${process.env['CON_FOTOS_DE_LA_LECTURA']}/${info.project.name}-2.png`,
    });
  }
  await expect(hoja.getByText('133,00 € sin IVA · 1 sin precio')).toBeVisible();
  await apuntar.click();
  await expect(hoja.getByRole('heading', { name: 'Compra registrada' })).toBeVisible();
  await hoja.getByRole('button', { name: 'Hecho' }).click();

  // El mismo papel otra vez: lo dice, y seguir lo decide una persona.
  await recibirlo();
  await hoja.getByLabel('Foto del albarán').setInputFiles(await unaFoto(page));
  await hoja.getByRole('button', { name: 'Ya lo he comparado' }).click();
  await hoja.getByRole('button', { name: 'Sí, es ese' }).click();
  await hoja.getByRole('button', { name: '2 kg', exact: true }).click();
  await hoja.getByRole('button', { name: 'Entendido' }).click();
  await expect(hoja.getByLabel('Nº del albarán')).toHaveValue('2231');
  await apuntar.click();
  await expect(hoja.getByText('Esta compra ya está registrada')).toBeVisible();
  if (process.env['CON_FOTOS_DE_LA_LECTURA'] !== undefined) {
    await page.screenshot({
      path: `${process.env['CON_FOTOS_DE_LA_LECTURA']}/${info.project.name}-3.png`,
    });
  }
  await hoja.getByRole('button', { name: 'Es otra, seguir' }).click();
  await expect(hoja.getByRole('heading', { name: 'Compra registrada' })).toBeVisible();
});

test('el albarán se lee también en PDF, con todas sus hojas o ninguna', async ({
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
  await page.getByRole('button', { name: /^Verduras Inventadas/ }).click();
  const hoja = page.getByRole('region', { name: 'Lo que llega de Verduras Inventadas' });
  const subir = hoja.getByLabel('PDF o varias fotos');
  const pdf = (hojas: number) => ({
    name: 'albaran.pdf',
    mimeType: 'application/pdf',
    buffer: unPdf(Array.from({ length: hojas }, (_, i) => `ALBARAN hoja ${String(i + 1)}`)),
  });

  // Nada se sale de su sitio con los dos botones.
  await expect(hoja.getByRole('button', { name: /^PDF o varias fotos/ })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
  if (process.env['CON_FOTOS_DE_LA_LECTURA'] !== undefined) {
    await page.screenshot({
      path: `${process.env['CON_FOTOS_DE_LA_LECTURA']}/${info.project.name}-pdf.png`,
    });
  }

  // Más de las que caben: se dice, y no se lee a medias ni se gasta nada.
  await subir.setInputFiles(pdf(7));
  await expect(hoja.getByText('Son 7 hojas y Fogón lee 6 como mucho.')).toBeVisible({
    timeout: 20_000,
  });
  expect(mandado).toHaveLength(0);

  // Dos hojas, dos fotos en una sola lectura.
  await subir.setInputFiles(pdf(2));
  await expect(hoja.getByText('Borrador de Fogón.')).toBeVisible({ timeout: 30_000 });
  expect(mandado).toHaveLength(1);
  expect(mandado[0]?.foto).toBeUndefined();
  expect(mandado[0]?.fotos?.map((f) => f.tipo)).toEqual(['image/jpeg', 'image/jpeg']);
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
  await page
    .getByRole('textbox', { name: 'Dímelo rápido' })
    .fill('El sábado tenemos una boda de 60');
  await page.getByRole('button', { name: 'Ajustar · 2 créditos' }).click();
  await expect(page.getByText('Más gente el sábado.')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Ponerlo en el pedido' }).click();
  await expect(page.getByText('Hecho: revísalo y guarda')).toBeVisible();
});
