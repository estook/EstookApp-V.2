import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { APP, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';

/**
 * Compras · Pedidos y «Registrar compra» (0199, entrega 3), en la pantalla.
 *
 * Como en su maqueta (`docs/maquetas/compras-registrar-con-las-mejoras.html`): el inicio, la compra
 * a mano de principio a fin —con lo que se deja a medias y la que ya estaba apuntada—, y recibir un
 * pedido con cambios tocando solo lo que no cuadra. Lo que entra en el almacén se mira por la API.
 *
 * Con `CON_FOTOS_DE_COMPRAS=<carpeta>`, deja una foto de cada pantalla para ponerla junto a la maqueta.
 */

/** El día de hoy en España, o el de hace unos cuantos. */
function elDia(desdeHoy = 0): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(
    new Date(Date.now() + desdeHoy * 86_400_000),
  );
}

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
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${carpeta}/${nombre}-${proyecto}-oscuro.png` });
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-tema', 'claro');
  });
}

async function unBar(page: Page, request: APIRequestContext, quien: string, negocio: string) {
  await cuentaNueva(page, request, `${quien}@correo-de-prueba.com`, negocio);
  await pagarPro(page);
  await sinElAlta(page);
  const token = await page.evaluate(() => window.localStorage.getItem('estook.sesion'));
  return token ?? '';
}

/** Da de alta un proveedor con sus productos, y devuelve sus identificadores por nombre. */
async function elProveedor(
  request: APIRequestContext,
  token: string,
  nombre: string,
  productos: readonly Record<string, unknown>[],
  que: Record<string, unknown> = {},
) {
  const { proveedorId } = await ejecutarEnLaApi<{ proveedorId: string }>(
    request,
    token,
    'crear_proveedor',
    { nombre, ...que },
  );
  const ids: Record<string, string> = {};
  for (const p of productos) {
    const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
      request,
      token,
      'crear_producto',
      { unidad_de_uso: 'ud', proveedor_id: proveedorId, ...p },
    );
    ids[String(p['nombre'])] = productoId;
  }
  const id = (cual: string) => ids[cual] ?? '';
  return { proveedorId, id };
}

async function cuantoHay(request: APIRequestContext, token: string, productoId: string) {
  const { producto } = await consultarEnLaApi<{
    producto: { cantidad: number; precioCentimos?: number | null };
  }>(request, token, 'un_producto', { producto_id: productoId });
  return producto;
}

test('a mano: lo de siempre a un toque, se deja a medias, se registra y no entra dos veces', async ({
  page,
  request,
}, info) => {
  test.slow();
  const proyecto = info.project.name;
  const token = await unBar(page, request, `compra-a-mano-${unico(info)}`, 'Bar a mano');
  const tienda = await elProveedor(request, token, 'Mercacentro', [
    { nombre: 'Leche entera', formato: 'Brik de 1 l', factor: 1, cantidad_inicial: 4 },
    { nombre: 'Huevos camperos', formato: 'Docena', factor: 12 },
    { nombre: 'Harina de trigo', formato: '1 kg', factor: 1, unidad_de_uso: 'kg' },
    { nombre: 'Azúcar', formato: '1 kg', factor: 1, unidad_de_uso: 'kg' },
  ]);
  // La última vez vino con un tique: es con lo que se compara y lo que se propone.
  await ejecutarEnLaApi(request, token, 'recibir_albaran', {
    proveedor_id: tienda.proveedorId,
    papel: 'tique',
    fecha: elDia(-3),
    lineas: [
      { producto_id: tienda.id('Leche entera'), formatos: 1, precio_centimos: 89 },
      { producto_id: tienda.id('Huevos camperos'), formatos: 2, precio_centimos: 320 },
      { producto_id: tienda.id('Harina de trigo'), formatos: 1, precio_centimos: 74 },
      { producto_id: tienda.id('Azúcar'), formatos: 1, precio_centimos: 110 },
    ],
  });

  // ── Desde el botón de arriba, y con la tienda a un toque ───────────────────
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos`);
  await page.getByRole('button', { name: 'Registrar compra', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: '¿Qué ha llegado?' })).toBeVisible();
  // Por pasos no hay pestañas ni título de detrás: se vuelve con «Atrás».
  await expect(page.getByRole('tab', { name: 'Facturas' })).toHaveCount(0);
  await page.getByRole('button', { name: /^A mano/ }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: '¿A quién se lo has comprado?' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /^Mercacentro .*tique/ })).toBeVisible();
  await mirar(page, proyecto, 'dequien');
  await page.getByRole('button', { name: /^Mercacentro/ }).click();

  // ── Qué se ha comprado ─────────────────────────────────────────────────────
  await expect(page.getByRole('heading', { level: 1, name: '¿Qué has comprado?' })).toBeVisible();
  await expect(page.getByText('Tique de Mercacentro · hoy')).toBeVisible();
  // Un tique trae los precios con IVA; se escriben sin él si vienen así.
  await expect(page.getByRole('radio', { name: 'Con IVA' })).toBeChecked();
  await page.getByRole('radio', { name: 'Sin IVA' }).click();

  const registrar = page.getByRole('button', { name: 'Registrar', exact: true });
  await expect(registrar).toBeDisabled();

  // Un toque: lo que llegó la última vez, con su precio de entonces delante.
  await page.getByRole('button', { name: 'Añadir Huevos camperos' }).click();
  await expect(page.getByRole('textbox', { name: 'Huevos camperos' })).toHaveValue('2');
  await page.getByRole('button', { name: 'Vale lo mismo' }).click();
  await page.getByRole('button', { name: 'Añadir', exact: true }).click();

  // Y se ve cuánto había, cuánto habrá y si el precio ha subido.
  await page.getByRole('button', { name: 'Añadir Leche entera' }).click();
  await page.getByRole('textbox', { name: 'Cuántos de Leche entera' }).fill('12');
  await page.getByRole('textbox', { name: 'Precio de cada Brik de 1 l' }).fill('0,95');
  await expect(page.getByText(/quedan 5 → habrá\s17/)).toBeVisible();
  await expect(page.getByText('sube un 6,7 %')).toBeVisible();

  // Con una a medias de escribir, no se registra callado sin ella.
  await registrar.click();
  await expect(page.getByRole('alert')).toContainText('Leche entera');
  await mirar(page, proyecto, 'amano');
  await page.getByRole('button', { name: 'Añadir', exact: true }).click();
  await expect(page.getByText('2 productos')).toBeVisible();
  await expect(page.getByText('17,80 € sin IVA')).toBeVisible();

  // ── Se deja a medias, y se sigue donde estaba ──────────────────────────────
  await recargarSinQueSeCaiga(page);
  await expect(page.getByText('17,80 € sin IVA')).toBeVisible();
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?registrar=que`);
  await expect(page.getByRole('heading', { name: 'La dejaste a medias' })).toBeVisible();
  await page.getByRole('button', { name: /^Mercacentro .*2 productos/ }).click();
  // No está en el almacén hasta que se registra.
  expect((await cuantoHay(request, token, tienda.id('Leche entera'))).cantidad).toBe(5);

  await registrar.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Compra registrada' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^1 producto ha subido/ })).toBeVisible();
  await mirar(page, proyecto, 'hecho');

  const leche = await cuantoHay(request, token, tienda.id('Leche entera'));
  expect(leche.cantidad).toBe(17);
  expect(leche.precioCentimos).toBe(95);
  expect((await cuantoHay(request, token, tienda.id('Huevos camperos'))).cantidad).toBe(48);

  // ── La misma otra vez: no entra callada ────────────────────────────────────
  await page.getByRole('button', { name: 'Registrar otra' }).click();
  await expect(page.getByRole('heading', { name: 'La dejaste a medias' })).toHaveCount(0);
  await page.getByRole('button', { name: /^A mano/ }).click();
  await page.getByRole('button', { name: /^Mercacentro/ }).click();
  await page.getByRole('radio', { name: 'Sin IVA' }).click();
  for (const cual of ['Huevos camperos', 'Leche entera']) {
    await page.getByRole('button', { name: `Añadir ${cual}` }).click();
    await page.getByRole('button', { name: 'Vale lo mismo' }).click();
    await page.getByRole('button', { name: 'Añadir', exact: true }).click();
  }
  await registrar.click();
  await expect(page.getByText('Esta compra ya está registrada')).toBeVisible();
  await mirar(page, proyecto, 'repetida');
  expect((await cuantoHay(request, token, tienda.id('Leche entera'))).cantidad).toBe(17);

  // Si es otra de verdad, lo decide la persona.
  await page.getByRole('button', { name: 'Es otra, seguir' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Compra registrada' })).toBeVisible();
  expect((await cuantoHay(request, token, tienda.id('Leche entera'))).cantidad).toBe(29);
});

test('a mano, con una tienda y un producto que no estaban', async ({ page, request }, info) => {
  test.slow();
  const token = await unBar(page, request, `compra-nueva-${unico(info)}`, 'Bar de estreno');
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?registrar=mano`);

  // La tienda, con solo su nombre.
  await page.getByRole('searchbox', { name: 'Busca o escribe uno nuevo' }).fill('El colmado');
  await page.getByRole('button', { name: /^Añadir «El colmado»/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: '¿Qué has comprado?' })).toBeVisible();

  // El producto, sin salir de la compra: y no se pregunta cuánto hay, que lo dice ella.
  await page.getByRole('searchbox', { name: 'Busca un producto' }).fill('Pan rallado');
  await page.getByRole('button', { name: /^Crear «Pan rallado»/ }).click();
  const alta = page.getByRole('dialog', { name: 'Un producto nuevo' });
  await expect(alta.getByRole('textbox', { name: 'Producto' })).toHaveValue('Pan rallado');
  await alta.getByRole('button', { name: /^Pan rallado Saco de 5 kg/ }).click();
  await alta.getByRole('button', { name: 'Siguiente' }).click();
  await alta.getByRole('button', { name: 'Siguiente' }).click();
  await expect(alta.getByText('Avísame si baja de')).toBeVisible();
  await expect(alta.getByText('Cuánto hay ahora')).toHaveCount(0);
  await alta.getByRole('button', { name: 'Guardar el producto' }).click();

  await expect(page.getByText(/Saco de 5 kg · quedan 0 → habrá\s5 kg/)).toBeVisible();
  await page.getByRole('textbox', { name: 'Precio de cada Saco de 5 kg' }).fill('9,90');
  // Se lee otra vez el papel: es un tique de ayer, y sus precios llevan IVA.
  await page.getByRole('button', { name: /^Cambiar el papel/ }).click();
  const papel = page.getByRole('dialog', { name: 'El papel de esta compra' });
  await papel.getByRole('radio', { name: 'Tique' }).click();
  await papel.getByLabel('Número').fill('0417');
  // Ayer, para el local: pasada la medianoche su jornada sigue siendo la de antes.
  const { hoy } = await consultarEnLaApi<{ hoy: string }>(request, token, 'a_quien_se_compra', {});
  const ayer = new Date(`${hoy}T12:00:00Z`);
  ayer.setUTCDate(ayer.getUTCDate() - 1);
  await papel.getByLabel('De qué día es').fill(ayer.toISOString().slice(0, 10));
  await papel.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Tique 0417 de El colmado · ayer')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Con IVA' })).toBeChecked();
  await page.getByRole('button', { name: 'Añadir', exact: true }).click();
  await expect(page.getByText('9,90 € con IVA')).toBeVisible();
  await page.getByRole('button', { name: 'Registrar', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Compra registrada' })).toBeVisible();
  await page.getByRole('button', { name: 'Ver la compra' }).click();

  const ficha = page.getByRole('dialog', { name: 'Tique de El colmado' });
  await expect(ficha.getByText('0417')).toBeVisible();
  // Se guarda sin IVA (el pan, al 4 %), y un tique no espera factura.
  await expect(ficha.getByText('9,52 €').first()).toBeVisible();
  await expect(ficha.getByText('Todavía sin factura')).toHaveCount(0);

  const { productos } = await consultarEnLaApi<{
    productos: { nombre: string; cantidad: number }[];
  }>(request, token, 'mis_productos', { texto: 'Pan rallado' });
  // El saco de 5 kg, en gramos: es como se guarda.
  expect(productos.find((p) => p.nombre === 'Pan rallado')?.cantidad).toBe(5000);
});

test('recibir un pedido con cambios: solo se toca lo que no cuadra', async ({
  page,
  request,
}, info) => {
  test.slow();
  const proyecto = info.project.name;
  const token = await unBar(page, request, `recibir-${unico(info)}`, 'Bar que recibe');
  const deTodosLosDias = { dias_de_reparto: [1, 2, 3, 4, 5, 6, 7], plazo_de_entrega: 1 };
  await elProveedor(
    request,
    token,
    'Pescados Norte',
    [{ nombre: 'Lubina', unidad_de_uso: 'kg', precio_centimos: 1400 }],
    { ...deTodosLosDias, hora_limite: '23:59' },
  );
  const frutas = await elProveedor(request, token, 'Frutas Vega', [
    { nombre: 'Tomate pera', formato: 'Caja 6 kg', factor: 6, unidad_de_uso: 'kg' },
    { nombre: 'Lechuga romana', formato: 'Unidad', factor: 1 },
    { nombre: 'Fresón', formato: 'Caja 2 kg', factor: 2, unidad_de_uso: 'kg' },
    { nombre: 'Perejil', formato: 'Manojo', factor: 1 },
  ]);
  const carnes = await elProveedor(request, token, 'Carnes Aranda', [
    { nombre: 'Solomillo de cerdo', formato: 'Bandeja 2 kg', factor: 2, unidad_de_uso: 'kg' },
  ]);
  await ejecutarEnLaApi(request, token, 'recibir_albaran', {
    proveedor_id: carnes.proveedorId,
    numero: '8812',
    fecha: elDia(-1),
    lineas: [{ producto_id: carnes.id('Solomillo de cerdo'), formatos: 8, precio_centimos: 2655 }],
  });
  const pedir = async (
    de: typeof frutas,
    lineas: readonly (readonly [string, number, number])[],
    llega: string,
  ) => {
    const pedido = await ejecutarEnLaApi<{ pedidoId: string; numero: number }>(
      request,
      token,
      'crear_pedido',
      {
        proveedor_id: de.proveedorId,
        llega_el: llega,
        lineas: lineas.map(([cual, cantidad, precio]) => ({
          producto_id: de.id(cual),
          cantidad,
          precio_centimos: precio,
        })),
      },
    );
    await ejecutarEnLaApi(request, token, 'enviar_pedido', {
      pedido_id: pedido.pedidoId,
      canal: 'telefono',
      llega_el: llega,
    });
    return pedido;
  };
  const elDeHoy = await pedir(
    frutas,
    [
      ['Tomate pera', 4, 1500],
      ['Lechuga romana', 12, 80],
      ['Fresón', 2, 900],
    ],
    elDia(),
  );
  await pedir(carnes, [['Solomillo de cerdo', 3, 2655]], elDia(-1));

  // ── El inicio ──────────────────────────────────────────────────────────────
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos`);
  const llega = page.getByRole('region', { name: 'Llega hoy' });
  await expect(llega.getByText('Frutas Vega')).toBeVisible();
  await expect(llega.getByText('Retrasado')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Toca pedir hoy' }).getByText('Pescados Norte'),
  ).toBeVisible();
  const ultimas = page.getByRole('region', { name: 'Últimas compras' });
  await expect(ultimas.getByText('Ayer · albarán 8812')).toBeVisible();
  await expect(ultimas.getByText('212,40 €')).toBeVisible();
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/productos/todo`);
  await expect(page.getByRole('heading', { level: 1, name: 'Productos' })).toBeVisible();
  await page.getByRole('button', { name: 'Registrar compra', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: '¿Qué ha llegado?' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Registrar compra', exact: true })).toBeVisible();
  await mirar(page, proyecto, 'productos');
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos`);
  await expect(page.getByRole('heading', { name: 'Llega hoy' })).toBeVisible();
  await mirar(page, proyecto, 'inicio');

  // ── Todo lo pedido y lo comprado ───────────────────────────────────────────
  await page.getByRole('button', { name: 'Ver todo' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Todo lo pedido y lo comprado' }),
  ).toBeVisible();
  await expect(page.getByText('Sin factura').last()).toBeVisible();
  await mirar(page, proyecto, 'todo');
  await page.getByRole('radio', { name: /^Pedidos abiertos/ }).click();
  await expect(page.getByText(/Pedido \d+ · 3 productos · llega hoy/)).toBeVisible();

  // ── Qué ha llegado: lo que se espera, primero ──────────────────────────────
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?registrar=que`);
  await expect(page.getByRole('button', { name: /^Carnes Aranda .*era para ayer/ })).toBeVisible();
  await mirar(page, proyecto, 'registrar');
  await page.getByRole('button', { name: /^Frutas Vega/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: '¿Ha llegado entero?' })).toBeVisible();
  await mirar(page, proyecto, 'recibir');
  await page.getByRole('button', { name: /^Con cambios/ }).click();

  await expect(page.getByText('Sin cambios')).toBeVisible();
  await page
    .getByRole('group', { name: 'Cuántos de Tomate pera' })
    .getByRole('button', { name: 'Uno menos' })
    .click();
  await expect(page.getByText('Falta 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Más de Fresón' }).click();
  await page.getByText('No se acepta', { exact: true }).click();
  await page.getByRole('button', { name: 'Más de Fresón' }).click();
  await page.getByRole('searchbox', { name: 'Busca un producto' }).fill('pere');
  await page.getByRole('button', { name: /^Perejil/ }).click();
  await expect(page.getByText('3 cambios')).toBeVisible();
  // 3 cajas a 15 € y 12 lechugas a 0,80 €. El perejil va sin precio, y se dice.
  await expect(page.getByText('54,60 € sin IVA · 1 sin precio')).toBeVisible();
  await mirar(page, proyecto, 'cambios');
  await page.getByRole('button', { name: 'Registrar', exact: true }).click();

  // ── Registrada, con lo que no cuadró y lo que faltó ────────────────────────
  await expect(page.getByRole('heading', { level: 1, name: 'Compra registrada' })).toBeVisible();
  await expect(page.getByText('No estaba pedido')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Pedir lo que faltó/ })).toBeVisible();
  await mirar(page, proyecto, 'recibido');
  expect((await cuantoHay(request, token, frutas.id('Tomate pera'))).cantidad).toBe(18);
  expect((await cuantoHay(request, token, frutas.id('Fresón'))).cantidad).toBe(0);
  expect((await cuantoHay(request, token, frutas.id('Perejil'))).cantidad).toBe(1);

  // El mismo pedido, abierto otra vez: ya está, y no se puede recibir dos veces.
  await abrirSinQueSeCaiga(
    page,
    `${APP}#/almacen/compras/pedidos?pedido=${elDeHoy.pedidoId}&recibir=1`,
  );
  await recargarSinQueSeCaiga(page);
  await expect(page.getByText('Ya está registrado')).toBeVisible();
});
