import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { APP, consultarEnLaApi, consultasSueltas, ejecutarEnLaApi } from './en-la-app.ts';

/**
 * Lo que no cuadra en el almacén (0199, 27; maqueta: `docs/maquetas/los-pasos-1-2-y-3.html`): cada
 * producto en negativo con su causa y su botón, que nada cuente dos veces, contar con mesas abiertas
 * y el pedido por WhatsApp con su PDF.
 *
 * Con `CON_FOTOS=<carpeta>` deja una foto de cada pantalla, para ponerla junto a la maqueta.
 */
const CORTE_MS = 5 * 3_600_000;

/** El día del restaurante, que acaba a las 5: de madrugada sigue siendo el de ayer. */
function elDia(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(
    new Date(Date.now() - CORTE_MS),
  );
}

async function mirar(page: Page, proyecto: string, nombre: string): Promise<void> {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra, `${nombre} se sale de ancho`).toBeLessThanOrEqual(0);
  const carpeta = process.env['CON_FOTOS'];
  if (carpeta === undefined) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${carpeta}/${nombre}-${proyecto}.png` });
}

async function unBar(page: Page, request: APIRequestContext, quien: string, negocio: string) {
  await cuentaNueva(page, request, `${quien}@correo-de-prueba.com`, negocio);
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const hacer = <T>(comando: string, cuerpo: unknown) =>
    ejecutarEnLaApi<T>(request, token, comando, cuerpo);
  const producto = async (nombre: string, cantidad?: number) =>
    (
      await hacer<{ productoId: string }>('crear_producto', {
        nombre,
        formato: 'Kilo',
        factor: 1,
        unidad_de_uso: 'kg',
        precio_centimos: 1400,
        ...(cantidad === undefined ? {} : { cantidad_inicial: cantidad }),
      })
    ).productoId;
  const sacar = (id: string, cuanto: number) =>
    hacer('apuntar_salida', { producto_id: id, cuanto, aunque_no_conste: true });
  const cuantoHay = async (id: string) =>
    (
      await consultarEnLaApi<{ producto: { cantidad: number } }>(request, token, 'un_producto', {
        producto_id: id,
      })
    ).producto.cantidad;
  return { hacer, producto, sacar, cuantoHay };
}

test('lo que no cuadra dice por qué y se arregla ahí mismo', async ({ page, request }, info) => {
  test.slow();
  const proyecto = info.project.name;
  const bar = await unBar(page, request, `no-cuadra-${unico(info)}`, 'Bar que no cuadra');
  const { proveedorId } = await bar.hacer<{ proveedorId: string }>('crear_proveedor', {
    nombre: 'Pescados Norte',
  });
  const dorada = await bar.producto('Dorada', 6);
  await bar.sacar(dorada, 10);
  const { pedidoId } = await bar.hacer<{ pedidoId: string }>('crear_pedido', {
    proveedor_id: proveedorId,
    lineas: [{ producto_id: dorada, cantidad: 12 }],
  });
  await bar.hacer('enviar_pedido', { pedido_id: pedidoId, canal: 'telefono', llega_el: elDia() });
  const arroz = await bar.producto('Arroz', 12);
  await bar.sacar(arroz, 2000);
  const patatas = await bar.producto('Patatas', 25);
  await bar.sacar(patatas, 26);

  // Desde el Panel, en su línea: no es un agotado.
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/resumen`);
  const tarjeta = page.getByRole('region', { name: '3 productos no cuadran' });
  await expect(tarjeta).toBeVisible({ timeout: 15_000 });
  await expect(tarjeta.getByText(/^Pedido \d+ sin recibir$/)).toBeVisible();
  await expect(tarjeta.getByText('Salida de 2.000 kg hoy')).toBeVisible();
  await expect(tarjeta.getByText('Puede estar mal contado')).toBeVisible();
  await mirar(page, proyecto, '1-no-cuadran');

  // La salida enorme se anula en su ventana, sin buscarla en el libro.
  await tarjeta.getByRole('button', { name: /Arroz/ }).click();
  const ventana = page.getByRole('dialog', { name: 'Arroz' });
  await expect(ventana.getByText('Hoy se apuntó una salida de 2.000 kg')).toBeVisible();
  await ventana.getByRole('button', { name: 'Es otra cosa' }).click();
  await mirar(page, proyecto, '2-la-salida');
  await ventana.getByRole('button', { name: 'Anular esa salida' }).click();
  await expect(ventana.getByText('Ya cuadra y sale de la lista.')).toBeVisible();
  await mirar(page, proyecto, '3-anulada');
  await ventana.getByRole('button', { name: 'Hecho' }).click();
  expect(await bar.cuantoHay(arroz)).toBe(12);

  // Contar, lo último: antes pregunta si ha llegado algo.
  await page.getByRole('button', { name: /Patatas/ }).click();
  const otra = page.getByRole('dialog', { name: 'Patatas' });
  await otra.getByRole('button', { name: 'Contar lo que hay' }).click();
  await expect(otra.getByText('¿Ha llegado algo sin registrar?')).toBeVisible();
  await mirar(page, proyecto, '4-la-pregunta');
  await otra.getByRole('button', { name: /^No, contar lo que hay/ }).click();
  await otra.getByRole('textbox', { name: 'Cuánto hay, en kg' }).fill('23,5');
  await otra.getByRole('button', { name: 'Uno más' }).click();
  await mirar(page, proyecto, '5-contar');
  await otra.getByRole('button', { name: 'Guardar' }).click();
  await expect(otra.getByText('Ya cuadra y sale de la lista.')).toBeVisible();
  await otra.getByRole('button', { name: 'Hecho' }).click();
  expect(await bar.cuantoHay(patatas)).toBe(24.5);

  // Y el pedido lleva a recibirlo.
  await page.getByRole('button', { name: /Dorada/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Recibir el pedido' }).click();
  await expect(page).toHaveURL(new RegExp(`pedido=${pedidoId}`));
  await mirar(page, proyecto, '6-recibir');
});

test('en el Panel sale en su línea, y no como agotado', async ({ page, request }, info) => {
  test.slow();
  const bar = await unBar(page, request, `no-cuadra-panel-${unico(info)}`, 'Bar del Panel');
  const patatas = await bar.producto('Patatas', 25);
  await bar.sacar(patatas, 26);
  await abrirSinQueSeCaiga(page, `${APP}#/`);
  await page.getByRole('button', { name: /^Hoy, / }).click();
  await expect(page.getByText('Patatas no cuadra').first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Patatas, agotado')).toHaveCount(0);
});

test('un local que empieza ve un aviso, y no un producto en rojo por cada uno', async ({
  page,
  request,
}, info) => {
  test.slow();
  const bar = await unBar(page, request, `sin-contar-${unico(info)}`, 'Bar que empieza');
  for (const nombre of ['Aceitunas', 'Pan', 'Tomate', 'Queso', 'Atún']) {
    await bar.sacar(await bar.producto(nombre), 1);
  }
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/resumen`);
  const aviso = page.getByRole('region', { name: 'Haz tu primer inventario' });
  await expect(aviso).toContainText('5 productos no se han contado nunca', { timeout: 15_000 });
  await expect(page.getByText('no cuadran')).toHaveCount(0);
  await mirar(page, info.project.name, '7-empieza');
  await aviso.getByRole('button', { name: 'Contar una zona' }).click();
  await expect(page).toHaveURL(/movimientos\/inventario/);
});

test('una compra que ya estaba al contar se guarda sin subir el almacén', async ({
  page,
  request,
}, info) => {
  test.slow();
  const bar = await unBar(page, request, `ya-estaba-${unico(info)}`, 'Bar de la compra atrasada');
  const { proveedorId } = await bar.hacer<{ proveedorId: string }>('crear_proveedor', {
    nombre: 'Carnes Aranda',
  });
  const jamon = await bar.producto('Jamón', 3);
  const lomo = await bar.producto('Lomo', 3);
  const pollo = await bar.producto('Pechuga de pollo', 3);
  const lineas = [jamon, lomo, pollo].map((id) => ({ producto_id: id, cantidad: 7 }));
  const { pedidoId } = await bar.hacer<{ pedidoId: string }>('crear_pedido', {
    proveedor_id: proveedorId,
    lineas,
  });
  await bar.hacer('enviar_pedido', { pedido_id: pedidoId, canal: 'telefono', llega_el: elDia() });
  await bar.hacer('ajustar_stock', { producto_id: jamon, hay: 10, motivo: 'Contado' });
  await bar.hacer('ajustar_stock', { producto_id: lomo, hay: 9, motivo: 'Contado' });

  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?pedido=${pedidoId}&recibir=1`);
  await page.getByRole('button', { name: /^Sí, entero/ }).click();
  await expect(page.getByRole('heading', { name: '¿Ya estaba cuando contaste?' })).toBeVisible();
  // El mismo día no se sabe qué fue antes: se pregunta sin darlo por hecho.
  const deJamon = page.getByRole('group', { name: 'Jamón: ¿ya estaba?' });
  await expect(deJamon.getByRole('button', { name: 'No' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Pasa de 10 kg a 17 kg')).toBeVisible();
  await deJamon.getByRole('button', { name: 'Sí' }).click();
  await expect(page.getByText('Sigue en 10 kg')).toBeVisible();
  await mirar(page, info.project.name, '8-ya-estaba');
  await page.getByRole('button', { name: 'Guardar la compra' }).click();
  await expect(page.getByRole('heading', { name: 'Compra registrada' })).toBeVisible();
  expect(await bar.cuantoHay(jamon)).toBe(10);
  expect(await bar.cuantoHay(lomo)).toBe(16);
  expect(await bar.cuantoHay(pollo)).toBe(10);
});

test('contar con mesas abiertas avisa, y no para', async ({ page, request }, info) => {
  test.slow();
  const bar = await unBar(page, request, `mesas-${unico(info)}`, 'Bar con mesas');
  await bar.producto('Jamón', 3);
  // Las mesas de verdad, contra la base, en `lo-vendido-baja.prueba.ts`.
  await consultasSueltas(page);
  await page.route('**/v1/consultas/el_inventario*', async (ruta) => {
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.json()) as { datos: Record<string, unknown> };
    const sinCobrar = ['Mesa 4', 'Mesa 7', 'Mesa 12', 'Barra 2'];
    await ruta.fulfill({
      response: respuesta,
      json: { ...cuerpo, datos: { ...cuerpo.datos, sinCobrar } },
    });
  });
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/movimientos/inventario`);
  await page.getByRole('button', { name: 'Contar una zona' }).click();
  const aviso = page.getByRole('dialog', { name: 'Hay 4 mesas sin cobrar' });
  await expect(aviso.getByText('Mesa 12')).toBeVisible();
  await mirar(page, info.project.name, '9-mesas');
  await aviso.getByRole('button', { name: /^Mejor al cerrar/ }).click();
  await expect(page.getByRole('button', { name: 'Contar una zona' })).toBeVisible();
  await page.getByRole('button', { name: 'Contar una zona' }).click();
  await aviso.getByRole('button', { name: /^Contar ahora/ }).click();
  await expect(aviso).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Contar una zona' })).toHaveCount(0);
});

test('el pedido por WhatsApp: su chat, y en el móvil también con el PDF', async ({
  page,
  request,
  context,
}, info) => {
  test.slow();
  const bar = await unBar(page, request, `whatsapp-${unico(info)}`, 'Bar de WhatsApp');
  const { proveedorId } = await bar.hacer<{ proveedorId: string }>('crear_proveedor', {
    nombre: 'Pescados Norte',
    telefono: '600 11 22 33',
    whatsapp: '600 11 22 33',
  });
  const gambon = await bar.producto('Gambón', 3);
  const { pedidoId } = await bar.hacer<{ pedidoId: string }>('crear_pedido', {
    proveedor_id: proveedorId,
    lineas: [{ producto_id: gambon, cantidad: 3 }],
  });
  // Un teléfono que sabe compartir ficheros: se guarda lo que se le manda.
  await context.addInitScript(() => {
    const visto = window as unknown as { compartido?: unknown };
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (Linux; Android 15)' });
    Object.assign(navigator, {
      canShare: () => true,
      share: (que: { text?: string; files?: File[] }) => {
        visto.compartido = { texto: que.text, fichero: que.files?.[0]?.name };
        return Promise.resolve();
      },
    });
  });
  await consultasSueltas(page);
  await page.route('**/v1/consultas/pedido_en_pdf*', (ruta) =>
    ruta.fulfill({
      json: {
        ok: true,
        datos: { nombre: 'pedido-1.pdf', tipo: 'application/pdf', base64: 'JVBERg==' },
      },
    }),
  );
  await recargarSinQueSeCaiga(page);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?pedido=${pedidoId}`);
  await page.getByRole('button', { name: 'Enviar el pedido' }).first().click();
  const hoja = page.getByRole('dialog', { name: 'Enviar a Pescados Norte' });
  await expect(hoja.getByRole('link', { name: /^Por WhatsApp/ })).toHaveAttribute(
    'href',
    /34600112233/,
  );
  await mirar(page, info.project.name, '10-enviar');
  await hoja.getByRole('button', { name: /^WhatsApp con el PDF/ }).click();
  await expect(page.getByRole('dialog', { name: '¿Lo has enviado?' })).toBeVisible();
  const compartido = await page.evaluate(
    () => (window as unknown as { compartido?: { texto: string; fichero: string } }).compartido,
  );
  expect(compartido?.fichero).toBe('pedido-1.pdf');
  expect(compartido?.texto).toContain('Gambón');
  await page.getByRole('button', { name: 'Sí, enviado' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
