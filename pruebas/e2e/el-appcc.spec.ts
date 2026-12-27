import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { recargarSinQueSeCaiga } from './abrir.ts';
import {
  cuentaNueva,
  pagarEsencial,
  pagarGestion,
  pagarPro,
  sinElAlta,
  unico,
} from './cuenta-nueva.ts';
import { consultarEnLaApi, ejecutarEnLaApi, irA } from './en-la-app.ts';

/**
 * El APPCC, el día a día (0236, entrega 1), de punta a punta y con la pantalla delante.
 *
 * «Abrir la cocina en menos de treinta segundos», y lo que no se rompe: nada se rellena solo, lo que está mal
 * no se cierra sin volver a medir, y un problema **nunca para el cierre del día**. Con una cuenta propia, para
 * que el local de las demás pruebas siga sin APPCC. En el plan de Gestión, que también lo lleva.
 */
const FOTOS = process.env['FOTOS_DEL_APPCC'];
const TEMA = process.env['TEMA_DEL_APPCC'];

/** Cada pantalla, medida: nada se sale a lo ancho ni se corta dentro de su botón, en ningún ancho. */
async function mirar(page: Page, nombre: string) {
  if (FOTOS !== undefined) {
    if (TEMA !== undefined) {
      await page.evaluate((t) => {
        document.documentElement.setAttribute('data-tema', t);
      }, TEMA);
    }
    await page.waitForTimeout(400);
    const ancho = String(page.viewportSize()?.width ?? 0);
    await page.screenshot({ path: `${FOTOS}/${nombre}-${TEMA ?? ''}${ancho}.png` });
  }
  const seSale = await page.evaluate(() => {
    const raiz = document.documentElement;
    const cortados = Array.from(document.querySelectorAll('main button, dialog[open] button'))
      .filter((b) => b.scrollWidth > b.clientWidth + 1)
      .map((b) => b.textContent);
    return [...(raiz.scrollWidth > raiz.clientWidth ? ['la página'] : []), ...cortados];
  });
  expect(seSale, `lo que se sale en «${nombre}»`).toEqual([]);
}

const elToken = (page: Page) =>
  page.evaluate(() => window.localStorage.getItem('estook.sesion') ?? '');

/** El local, en Valencia: su guía oficial admite no apuntar las temperaturas (lo investigado, G3). */
async function unLocalPropio(
  page: Page,
  request: APIRequestContext,
  sufijo: string,
  plan: 'gestion' | 'esencial' | 'pro',
) {
  await cuentaNueva(page, request, `appcc-${sufijo}@ejemplo.estook.com`, 'Bar Norte');
  await { gestion: pagarGestion, esencial: pagarEsencial, pro: pagarPro }[plan](page);
  await sinElAlta(page);
  const token = await elToken(page);
  await ejecutarEnLaApi(request, token, 'guardar_donde_esta', {
    nombre: 'Bar Norte',
    direccion: 'Calle Mayor, 1',
    codigo_postal: '46001',
    poblacion: 'Valencia',
    provincia: 'Valencia',
    telefono: null,
  });
  await ejecutarEnLaApi(request, token, 'ya_he_visto_el_recorrido', {}).catch(() => undefined);
  return token;
}

const boton = (page: Page, nombre: string | RegExp) =>
  page.getByRole('button', {
    name: nombre,
    ...(typeof nombre === 'string' ? { exact: true } : {}),
  });

/** Los cinco pasos, con lo que propone Estook. */
async function configurar(page: Page) {
  await boton(page, 'Revisar y empezar').click();
  await expect(page.getByRole('heading', { name: '¿Qué se hace en el local?' })).toBeVisible();
  await mirar(page, '12-1-que-se-hace');
  await boton(page, 'Seguir').click();
  await expect(page.getByRole('heading', { name: 'Neveras y congeladores' })).toBeVisible();
  await mirar(page, '12-2-neveras');
  await boton(page, 'Seguir').click();
  await expect(page.getByRole('heading', { name: 'Zonas de limpieza' })).toBeVisible();
  await mirar(page, '12-3-limpieza');
  await boton(page, 'Seguir').click();
  await expect(page.getByRole('heading', { name: 'Cómo llevar el control' })).toBeVisible();
  await mirar(page, '12-4-forma');
  await boton(page, 'Usar el Sencillo').click();
  await expect(page.getByRole('heading', { name: 'Quién se encarga' })).toBeVisible();
  await mirar(page, '12-5-quien');
  await boton(page, 'Aprobar y empezar').click();
  await expect(page.getByRole('heading', { name: 'Toca abrir la cocina' })).toBeVisible();
}

const teclear = async (page: Page, numero: string) => {
  for (const cifra of numero) await boton(page, cifra).click();
};

test('un día entero: se prepara, se abre, algo va mal, se resuelve y se cierra', async ({
  page,
  request,
}, info) => {
  test.slow();
  await unLocalPropio(page, request, unico(info), 'gestion');
  await irA(page, 'servicio/appcc/hoy');
  await expect(
    page.getByRole('heading', { name: 'Prepara el control de tu cocina' }),
  ).toBeVisible();
  await mirar(page, '15-1-primer-dia');
  await configurar(page);
  await mirar(page, '01-1-lo-que-toca');

  // Las neveras: una no está bien, y se dice con su número.
  await boton(page, 'Empezar').click();
  await expect(page.getByRole('heading', { name: /en su temperatura\?$/ })).toBeVisible();
  await boton(page, 'De dónde salen estos límites').click();
  await expect(page.getByText('Obligatorio').first()).toBeVisible();
  await mirar(page, '01-2-las-neveras');
  await boton(page, 'Algo va mal').click();
  await page.getByRole('checkbox').first().click();
  await mirar(page, '03-0-cual');
  await boton(page, 'Seguir').click();
  await expect(page.getByRole('heading', { name: '¿Cuánto marca?' })).toBeVisible();
  await teclear(page, '9');
  await mirar(page, '03-0-cuanto');
  await boton(page, '¿Qué ha pasado?').click();
  await expect(page.getByRole('radio', { name: 'La puerta estaba abierta' })).toBeVisible();
  await mirar(page, '03-1-que-ha-pasado');
  await page.getByRole('radio', { name: 'La puerta estaba abierta' }).click();
  await expect(page.getByRole('heading', { name: '¿Qué se hace con la comida?' })).toBeVisible();
  await page.getByRole('radio', { name: 'A otra cámara' }).click();
  await mirar(page, '03-2-la-comida');
  await boton(page, 'Guardar').click();

  // Y sigue por donde iba: el vistazo.
  await expect(
    page.getByRole('heading', { name: '¿La cocina está limpia y sin plagas?' }),
  ).toBeVisible();
  await mirar(page, '01-3-la-cocina');
  await boton(page, 'Todo bien').click();
  await expect(page.getByRole('heading', { name: /sin confirmar$/ })).toBeVisible();
  await mirar(page, '03-3-mientras-no-esta-bien');

  // Cerrar con algo pendiente: hay que decir por qué se deja, y no hace falta resolverlo.
  await page.getByRole('button', { name: /^Cerrar el día/ }).click();
  await expect(page.getByRole('heading', { name: 'APPCC del día' })).toBeVisible();
  await expect(boton(page, 'Cerrar el día').last()).toBeDisabled();
  await page.getByRole('radio', { name: 'Está apagada y vacía' }).click();
  await mirar(page, '15-7-cerrar-con-algo');
  await expect(boton(page, 'Cerrar el día').last()).toBeEnabled();
  await boton(page, 'Cerrar').last().click();

  // Medir de nuevo: en cuanto está bien, se cierra solo.
  await boton(page, 'Medir ahora').click();
  await teclear(page, '3');
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('heading', { name: /, a 3 °C$/ })).toBeVisible();
  await mirar(page, '03-4-resuelto');

  // La limpieza, de una vez.
  await page.getByRole('button', { name: /^Limpieza del cierre/ }).click();
  await mirar(page, '07-limpieza');
  await boton(page, 'Todo limpio').click();
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('heading', { name: 'Todo hecho' })).toBeVisible();
  await mirar(page, '15-5-todo-hecho-sin-cerrar');
  await boton(page, 'Cerrar el día').first().click();
  await boton(page, 'Cerrar el día').last().click();
  await expect(page.getByText(/^Hasta mañana/)).toBeVisible();
  await mirar(page, '15-5-todo-hecho');

  // Y en el historial se ve todo, con lo que se corrigió.
  await page.getByRole('tab', { name: 'Historial' }).click();
  await expect(page.getByText('La puerta estaba abierta')).toBeVisible();
  await mirar(page, '11-historial');
});

test('el pedido que llega se revisa al registrarlo, y con solo bebidas no se pregunta', async ({
  page,
  request,
}, info) => {
  test.slow();
  const token = await unLocalPropio(page, request, unico(info), 'pro');
  await irA(page, 'servicio/appcc/hoy');
  await configurar(page);
  const { categoriaId } = await ejecutarEnLaApi<{ categoriaId: string }>(
    request,
    token,
    'crear_categoria',
    { nombre: 'Pescados y mariscos' },
  );
  const producto = async (nombre: string) =>
    (
      await ejecutarEnLaApi<{ productoId: string }>(request, token, 'crear_producto', {
        nombre,
        formato: 'Kilo',
        factor: 1,
        unidad_de_uso: 'kg',
        categoria_id: categoriaId,
      })
    ).productoId;
  const { proveedorId } = await ejecutarEnLaApi<{ proveedorId: string }>(
    request,
    token,
    'crear_proveedor',
    { nombre: 'Pescados Lonja' },
  );
  const merluza = await producto('Merluza');
  const mejillon = await producto('Mejillón');
  await ejecutarEnLaApi(request, token, 'recibir_albaran', {
    proveedor_id: proveedorId,
    lineas: [
      { producto_id: merluza, formatos: 8, precio_centimos: 1200 },
      { producto_id: mejillon, formatos: 5, precio_centimos: 400 },
    ],
  });
  await recargarSinQueSeCaiga(page);
  await expect(boton(page, 'Revisar el pedido de Pescados Lonja')).toBeVisible();
  await mirar(page, '06-5-todos-los-pedidos');
  await boton(page, 'Revisar el pedido de Pescados Lonja').click();
  await teclear(page, '3');
  await mirar(page, '06-3-revisar');
  await boton(page, 'Borrar').click();
  await teclear(page, '9');
  await boton(page, '¿Qué se hace?').click();
  await page.getByRole('radio', { name: /^Devolver una parte/ }).click();
  await page.getByRole('checkbox', { name: 'Merluza' }).click();
  await mirar(page, '06-4-llega-caliente');
  await boton(page, 'Guardar').click();
  await expect(page.getByText('9 °C · con un problema')).toBeVisible();
  await mirar(page, '06-6-despues');
});

test('sin internet se sigue apuntando, y sube solo al volver', async ({ page, request }, info) => {
  test.slow();
  await unLocalPropio(page, request, unico(info), 'gestion');
  await irA(page, 'servicio/appcc/hoy');
  await configurar(page);
  await page.context().setOffline(true);
  await boton(page, 'Empezar').click();
  await boton(page, 'Todo bien').click();
  await expect(
    page.getByRole('heading', { name: '¿La cocina está limpia y sin plagas?' }),
  ).toBeVisible();
  await boton(page, 'Todo bien').click();
  await expect(page.getByText('Por subir')).toHaveCount(2);
  await expect(page.getByText('Se puede seguir apuntando.')).toBeVisible();
  await mirar(page, '15-4-sin-internet');
  await page.context().setOffline(false);
  await expect(page.getByText('Por subir')).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByText('Los 2 en su temperatura')).toBeVisible();
});

test('al registrar una compra se ofrece revisar el género, y «Más tarde» lo deja en Hoy', async ({
  page,
  request,
}, info) => {
  test.slow();
  const token = await unLocalPropio(page, request, unico(info), 'pro');
  await irA(page, 'servicio/appcc/hoy');
  await configurar(page);
  const { categoriaId } = await ejecutarEnLaApi<{ categoriaId: string }>(
    request,
    token,
    'crear_categoria',
    { nombre: 'Pescados y mariscos' },
  );
  const { proveedorId } = await ejecutarEnLaApi<{ proveedorId: string }>(
    request,
    token,
    'crear_proveedor',
    { nombre: 'Pescados Lonja' },
  );
  const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
    request,
    token,
    'crear_producto',
    {
      nombre: 'Merluza',
      formato: 'Kilo',
      factor: 1,
      unidad_de_uso: 'kg',
      precio_centimos: 1200,
      proveedor_id: proveedorId,
      categoria_id: categoriaId,
    },
  );
  const { pedidoId } = await ejecutarEnLaApi<{ pedidoId: string }>(request, token, 'crear_pedido', {
    proveedor_id: proveedorId,
    lineas: [{ producto_id: productoId, cantidad: 8 }],
  });
  const { hoy } = await consultarEnLaApi<{ hoy: string }>(request, token, 'compras_de_hoy');
  await ejecutarEnLaApi(request, token, 'enviar_pedido', {
    pedido_id: pedidoId,
    canal: 'telefono',
    llega_el: hoy,
  });

  // Antes de llegar ya sale en Hoy, sin nada que hacer todavía.
  await recargarSinQueSeCaiga(page);
  await expect(page.getByText('Pescados Lonja').filter({ visible: true }).first()).toBeVisible();
  await expect(boton(page, 'Revisar el pedido de Pescados Lonja')).toHaveCount(0);

  await irA(page, `almacen/compras/pedidos?pedido=${pedidoId}&recibir=1`);
  await page.getByRole('button', { name: /^Sí, entero/ }).click();
  await expect(page.getByRole('heading', { name: 'Compra registrada' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Revisión del género/ })).toBeVisible();
  await mirar(page, '06-1-compra-registrada');
  await boton(page, 'Más tarde').click();
  await expect(page.getByText('Género sin revisar')).toBeVisible();
  await mirar(page, '06-2-mas-tarde');
  await irA(page, 'servicio/appcc/hoy');
  await expect(boton(page, 'Revisar el pedido de Pescados Lonja')).toBeVisible();
});

test('al cerrar la caja, el APPCC del día es un paso más y no la para', async ({
  page,
  request,
}, info) => {
  test.slow();
  const token = await unLocalPropio(page, request, unico(info), 'esencial');
  await irA(page, 'servicio/appcc/hoy');
  await configurar(page);
  // Una nevera mal y sin resolver: aun así, la caja se cierra.
  await boton(page, 'Empezar').click();
  await boton(page, 'Algo va mal').click();
  await page.getByRole('checkbox').first().click();
  await boton(page, 'Seguir').click();
  await teclear(page, '9');
  await boton(page, '¿Qué ha pasado?').click();
  await boton(page, 'Cerrar').last().click();

  await irA(page, 'servicio/jornada/cierre');
  await page.getByLabel('Total facturado').fill('834,50');
  await page.getByLabel('Efectivo').fill('134,50');
  await page.getByLabel('Tarjeta').fill('700');
  await expect(page.getByRole('list', { name: 'Paso 1 de 4' })).toBeVisible();
  await boton(page, 'Siguiente').click();
  await boton(page, 'Siguiente').click();
  await expect(page.getByRole('heading', { name: 'APPCC del día' })).toBeVisible();
  await expect(page.getByText(/^Sin decir por qué se deja, la caja se cierra igual/)).toBeVisible();
  await mirar(page, '15-6-en-el-cierre');
  await boton(page, 'Siguiente').click();
  await boton(page, 'Cerrar el día').click();
  await expect(page.getByText(/Día cerrado/).first()).toBeVisible({ timeout: 15_000 });
  const deHoy = await consultarEnLaApi<{ cierre: unknown; problemas: { resuelto: unknown }[] }>(
    request,
    token,
    'appcc_de_hoy',
  );
  expect(deHoy.cierre).toBeNull();
  expect(deHoy.problemas).toHaveLength(1);
});

test('una temperatura suelta: una nevera a 9 °C sigue abierta hasta que se mide bien', async ({
  page,
  request,
}, info) => {
  test.slow();
  await unLocalPropio(page, request, unico(info), 'gestion');
  await irA(page, 'servicio/appcc/hoy');
  await configurar(page);
  await boton(page, 'Apuntar').click();
  await page.getByRole('button', { name: /^Una temperatura/ }).click();
  await page.getByRole('button', { name: /^Nevera de cocina/ }).click();
  await teclear(page, '9');
  await mirar(page, '02-una-temperatura');
  await boton(page, '¿Qué ha pasado?').click();
  await page.getByRole('radio', { name: 'No enfría' }).click();
  await page.getByRole('radio', { name: 'No había comida' }).click();
  await boton(page, 'Guardar').click();
  // Medir otra vez y que siga mal no la da por buena.
  await boton(page, 'Medir ahora').click();
  await teclear(page, '8');
  await mirar(page, '02-sigue-mal');
  await page.getByRole('button', { name: /^(Guardar|Sigue mal)/ }).click();
  await expect(page.getByRole('heading', { name: /sin confirmar$/ })).toBeVisible();
  await boton(page, 'Medir ahora').click();
  await teclear(page, '4');
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('heading', { name: /, a 4 °C$/ })).toBeVisible();
});
