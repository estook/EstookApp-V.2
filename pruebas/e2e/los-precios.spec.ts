import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { APP, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';

/**
 * Compras · Precios (0199, 26), en la pantalla y de principio a fin, como en su maqueta
 * (`docs/maquetas/compras-pedir-registrar-y-precios.html`): qué sube y qué baja en euros al mes,
 * dónde ahorrar, lo pactado, y la página de un producto con su gráfica, «Pedirle» y sus platos.
 *
 * Con `CON_FOTOS_DE_COMPRAS=<carpeta>`, deja una foto de cada pantalla para ponerla junto a la maqueta.
 */

const elDia = (desdeHoy = 0): string =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(
    new Date(Date.now() + desdeHoy * 86_400_000),
  );

/** Nada se sale de su sitio, en ningún ancho. Y, si se pide, su foto en claro y en oscuro. */
async function mirar(page: Page, proyecto: string, nombre: string): Promise<void> {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra, `${nombre} se sale de ancho`).toBeLessThanOrEqual(0);
  const carpeta = process.env['CON_FOTOS_DE_COMPRAS'];
  if (carpeta === undefined) return;
  await page.waitForTimeout(400);
  for (const tema of ['claro', 'oscuro']) {
    await page.evaluate((cual) => {
      document.documentElement.setAttribute('data-tema', cual);
    }, tema);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${carpeta}/${nombre}-${proyecto}-${tema}.png`, fullPage: true });
  }
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-tema', 'claro');
  });
}

/** Como lo deja el interruptor de Ajustes: en el aparato. */
async function conElModoCocina(page: Page, puesto: 'si' | 'no'): Promise<void> {
  await page.evaluate((v) => {
    window.localStorage.setItem('estook.modo-cocina', v);
  }, puesto);
  await recargarSinQueSeCaiga(page);
}

/** De 320 a 1180: la página no se sale, y ningún texto se sale de su botón ni de su tarjeta. */
async function cabeEnTodo(page: Page, que: string): Promise<void> {
  const deAntes = page.viewportSize();
  for (const ancho of [320, 375, 430, 768, 1180]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    const seSalen = () =>
      page.evaluate((cabe) => {
        const malos: string[] = [];
        if (document.documentElement.scrollWidth > cabe) malos.push('la página');
        for (const caja of Array.from(
          document.querySelectorAll('main section, main button, main li'),
        )) {
          const hasta = caja.getBoundingClientRect();
          if (caja.tagName === 'SECTION' && hasta.right > cabe) malos.push('una tarjeta');
          // La fila de pestañas se desliza con el dedo: sale de la pantalla a propósito.
          if (hasta.width === 0 || caja.closest('[role="tablist"],[role="radiogroup"]')) continue;
          for (const dentro of Array.from(caja.querySelectorAll('b, small, span, svg, text'))) {
            const suyo = dentro.getBoundingClientRect();
            if (suyo.width > 1 && (suyo.right > hasta.right + 1 || suyo.left < hasta.left - 1)) {
              malos.push(dentro.textContent.slice(0, 40));
            }
          }
        }
        return malos;
      }, ancho);
    await expect.poll(seSalen, `${que} a ${String(ancho)}`).toEqual([]);
  }
  if (deAntes !== null) await page.setViewportSize(deAntes);
}

/**
 * Un bar con seis meses de compras. La lubina de Pescados Norte pasa de 13,20 a 15,20 € y Mar Fresco
 * la deja a 14,10; el aceite sube y el tomate baja.
 */
async function unBarConHistoria(page: Page, request: APIRequestContext, quien: string) {
  const correo = `${quien}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar de los precios');
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const hacer = <T>(comando: string, entrada: Record<string, unknown>) =>
    ejecutarEnLaApi<T>(request, token, comando, entrada);

  const proveedor = async (nombre: string) =>
    (
      await hacer<{ proveedorId: string }>('crear_proveedor', {
        nombre,
        whatsapp: '600111222',
        como_se_pide: 'whatsapp',
      })
    ).proveedorId;
  const norte = await proveedor('Pescados Norte');
  const fresco = await proveedor('Mar Fresco');
  const vega = await proveedor('Frutas Vega');
  const producto = async (nombre: string, unidad: string, proveedorId: string) =>
    (
      await hacer<{ productoId: string }>('crear_producto', {
        nombre,
        unidad_de_uso: unidad,
        formato: unidad === 'l' ? 'Garrafa 1 l' : '1 kg',
        factor: 1,
        proveedor_id: proveedorId,
      })
    ).productoId;
  const lubina = await producto('Lubina', 'kg', norte);
  const aceite = await producto('Aceite de oliva virgen', 'l', vega);
  const tomate = await producto('Tomate', 'kg', vega);

  let numero = 100;
  const llego = (quien: string, hace: number, que: string, cuanto: number, precio: number) =>
    hacer('recibir_albaran', {
      proveedor_id: quien,
      numero: String(numero++),
      fecha: elDia(-hace),
      lineas: [{ producto_id: que, formatos: cuanto, precio_centimos: precio }],
    });
  await llego(norte, 150, lubina, 20, 1_320);
  await llego(norte, 85, lubina, 30, 1_350);
  await llego(norte, 50, lubina, 20, 1_390);
  await llego(norte, 6, lubina, 20, 1_520);
  await llego(fresco, 160, lubina, 1, 1_460);
  await llego(fresco, 45, lubina, 1, 1_410);
  await llego(vega, 60, aceite, 45, 690);
  await llego(vega, 8, aceite, 45, 820);
  await llego(vega, 58, tomate, 60, 240);
  await llego(vega, 7, tomate, 50, 210);

  await hacer('pactar_precio', { producto_id: aceite, proveedor_id: vega, precio_centimos: 750 });

  const { creados } = await hacer<{ creados: { platoId: string }[] }>('crear_platos', {
    seccion_id: null,
    platos: [
      { nombre: 'Lubina a la brasa', precio_centimos: 2_200 },
      { nombre: 'Ceviche de lubina', precio_centimos: 1_600 },
    ],
  });
  for (const [i, gramos] of [380, 230].entries()) {
    await hacer('guardar_ficha', {
      plato_id: creados[i]?.platoId,
      version: 0,
      lineas: [{ producto_id: lubina, cantidad: gramos, unidad: 'g' }],
      pasos: [],
    });
  }
  return { token, lubina, fresco, norte };
}

test('qué sube y qué baja, en euros al mes; dónde ahorrar; y lo pactado', async ({
  page,
  request,
}, info) => {
  test.slow();
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await unBarConHistoria(page, request, `precios-${unico(info)}`);

  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/precios`);
  const pestanas = page.getByRole('tablist').or(page.getByRole('navigation'));
  await expect(pestanas.getByText('Precios', { exact: true }).first()).toBeVisible();

  const fila = (nombre: string) => page.getByRole('button', { name: nombre });
  // De 6,90 a 8,20, y se compran 45 litros al mes: 58,50 € más.
  await expect(fila('Aceite de oliva virgen')).toContainText('6,90 → 8,20 €/l');
  await expect(fila('Aceite de oliva virgen')).toContainText('+19 %');
  await expect(fila('Lubina')).toContainText('Pescados Norte');
  await expect(fila('Lubina')).toContainText('+9 %');
  await expect(fila('Tomate')).toHaveCount(0);
  await expect(page.getByText('al mes, por lo que ha subido')).toBeVisible();
  await mirar(page, info.project.name, 'p1-suben');
  await cabeEnTodo(page, 'la lista');

  await page.getByRole('radio', { name: 'Bajan' }).click();
  await expect(fila('Tomate')).toContainText('−13 %');
  await expect(fila('Lubina')).toHaveCount(0);
  await mirar(page, info.project.name, 'p2-bajan');

  // Y con la letra grande del modo cocina.
  await conElModoCocina(page, 'si');
  await expect(fila('Tomate')).toBeVisible();
  await cabeEnTodo(page, 'la lista, con el modo cocina');
  await conElModoCocina(page, 'no');

  await page.getByRole('radio', { name: 'Dónde ahorrar' }).click();
  await expect(fila('Lubina')).toContainText('En Mar Fresco, a 14,10 €/kg');
  await expect(fila('Lubina')).toContainText('menos');
  await mirar(page, info.project.name, 'p3-ahorrar');

  await page.getByRole('radio', { name: 'Pactados' }).click();
  await expect(fila('Aceite de oliva virgen')).toContainText('Pactado a 7,50 €/l');
  await expect(fila('Aceite de oliva virgen')).toContainText('Te cobra 8,20 €/l');
  await mirar(page, info.project.name, 'p4-pactados');

  // Su página, y dejar de pactarlo. «Atrás» vuelve a la misma lista.
  await fila('Aceite de oliva virgen').click();
  await expect(page.getByRole('heading', { name: 'Aceite de oliva virgen' })).toBeVisible();
  await page.getByRole('button', { name: 'Quitar lo pactado' }).click();
  await expect(page.getByRole('heading', { name: 'Pactado', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Atrás' }).click();
  await expect(page.getByRole('radio', { name: 'Pactados' })).toBeChecked();
  await expect(page.getByText('No hay precios pactados')).toBeVisible();
  expect(errores).toEqual([]);
});

test('un producto: su historia, quién lo deja más barato, los platos que lo notan y pedírselo', async ({
  page,
  request,
}, info) => {
  test.slow();
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  const { token, lubina, fresco } = await unBarConHistoria(page, request, `precios-${unico(info)}`);

  // La dirección de antes, la de los avisos y los accesos guardados, lleva a la pestaña.
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/proveedores?ver=precios`);
  await expect(page).toHaveURL(/almacen\/compras\/precios/);
  await page.getByRole('button', { name: 'Lubina' }).click();

  await expect(page.getByRole('heading', { name: 'Lubina', exact: true })).toBeVisible();
  await expect(page.getByText('Pescados Norte · 15,20 €/kg')).toBeVisible();
  await expect(page.getByText('+9 % en un mes')).toBeVisible();
  const grafica = page.getByRole('img', { name: /Lubina, en euros por kg/ });
  await expect(grafica).toBeVisible();
  await expect(grafica).toContainText('15,20 €');
  await expect(grafica).toContainText('14,10 €');
  // El plato, lo que cuesta de cada venta antes y ahora.
  await expect(page.getByRole('listitem').filter({ hasText: 'Lubina a la brasa' })).toContainText(
    /\d %.*\d %/,
  );
  await mirar(page, info.project.name, 'p5-producto');

  await cabeEnTodo(page, 'la página del producto');
  await conElModoCocina(page, 'si');
  await expect(grafica).toBeVisible();
  await cabeEnTodo(page, 'la página del producto, con el modo cocina');
  await conElModoCocina(page, 'no');
  await expect(grafica).toBeVisible();

  // Al pasar por un mes, lo que costaba con cada uno.
  const caja = await grafica.boundingBox();
  if (caja === null) throw new Error('la gráfica no está');
  await page.mouse.move(caja.x + caja.width * 0.6, caja.y + 80);
  await mirar(page, info.project.name, 'p6-al-pasar');

  await page.getByText('Cada precio', { exact: true }).click();
  await expect(page.getByText(/13,20 €, 1 kg/)).toBeVisible();

  // «Pedirle»: el pedido de Mar Fresco, abierto y con la lubina dentro.
  await page.getByRole('button', { name: 'Pedirle a Mar Fresco' }).click();
  await expect(page).toHaveURL(/pedidos\?pedido=/);
  await expect(page.getByRole('group', { name: /Lubina/ })).toBeVisible();
  const pedidos = await consultarEnLaApi<{ pedidos: { proveedorId?: string; lineas?: number }[] }>(
    request,
    token,
    'mis_pedidos',
    { vista: 'abiertos' },
  );
  expect(pedidos.pedidos).toHaveLength(1);

  // Y otra vez no empieza otro: abre ese.
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/precios?precio=${lubina}`);
  await page.getByRole('button', { name: 'Pedirle a Mar Fresco' }).click();
  await expect(page).toHaveURL(/pedidos\?pedido=/);
  const despues = await consultarEnLaApi<{ pedidos: unknown[] }>(request, token, 'mis_pedidos', {
    vista: 'abiertos',
  });
  expect(despues.pedidos).toHaveLength(1);
  expect(fresco).not.toBe('');
  expect(errores).toEqual([]);
});

test('sin compras, cada lista dice cómo se llena', async ({ page, request }, info) => {
  const correo = `sin-precios-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar recién abierto');
  await pagarPro(page);
  await sinElAlta(page);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/precios`);
  await expect(page.getByText('Nada ha subido este mes')).toBeVisible();
  await mirar(page, info.project.name, 'p7-vacio');
  await page.getByRole('radio', { name: 'Dónde ahorrar' }).click();
  await expect(page.getByText('No hay nada más barato')).toBeVisible();
});
