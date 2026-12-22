import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarEsencial, sinElAlta, unico } from './cuenta-nueva.ts';
import {
  API,
  consultarEnLaApi,
  ejecutarEnLaApi,
  escribirLaContrasena,
  tokenDe,
} from './en-la-app.ts';

/**
 * V · punto 1 · el modo cocina, medido en las pantallas de verdad.
 *
 * «Terminado cuando: con el modo puesto, una prueba recorre las pantallas de cocina
 * y ningún botón mide menos de 64 px ni baja de 7:1» (mejoras antes de M8). Las
 * fichas ya se prueban solas (`contraste.prueba.ts`), pero **cumplir en la ficha no
 * es cumplir en la pantalla**: basta una clase suelta con un alto fijo, o un botón
 * sobre un fondo que no es el de la ficha, para que el guante no acierte o el texto
 * no se lea con vapor. Eso solo se ve preguntándole al navegador (regla 14).
 *
 * Entra Marcos, que es cocinero y es para quien existe este modo. Registrar una compra es cosa del
 * jefe de cocina o del gerente (0199, apartado 21): esas pantallas, con Rosa, en la misma tableta.
 */
const APP = 'http://localhost:5174/';
const CLAVE = 'estook en desarrollo';
const MARCOS = 'marcos@ejemplo.estook.com';
const ROSA = 'rosa@ejemplo.estook.com';

/** De `usarModoCocina`: la clave del aparato y lo que guarda. */
const DONDE_SE_GUARDA = 'estook.modo-cocina';

/** Las pantallas de un cocinero. */
const PANTALLAS = [
  '#/',
  '#/almacen/resumen',
  '#/almacen/productos/todo',
  '#/almacen/movimientos/todo',
  '#/calendario',
  '#/servicio',
  '#/ajustes/aparato',
] as const;

/** Las de quien lleva las compras: la cocina no las ve (0199, 23). */
const PANTALLAS_DEL_JEFE = [
  '#/almacen/compras/pedidos',
  '#/almacen/compras/pedidos?ver=todo',
  '#/almacen/compras/precios',
  '#/almacen/compras/facturas',
  '#/almacen/compras/facturas?adjuntar=papel',
  '#/almacen/compras/pedidos?registrar=que',
  '#/almacen/compras/pedidos?registrar=mano',
] as const;

async function entrarConElModoPuesto(page: Page, correo: string = MARCOS) {
  await abrirSinQueSeCaiga(page, APP);
  await page.evaluate(() => {
    try {
      window.localStorage.clear();
    } catch {
      /* en navegación privada no se puede, y no pasa nada */
    }
  });
  // Por `abrir.ts`: el Safari de las pruebas se cae a veces por dentro al navegar.
  await abrirSinQueSeCaiga(page, APP);
  await escribirLaContrasena(page, correo, CLAVE);
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 15_000 });

  // Como lo deja el interruptor de Ajustes: en el aparato.
  await page.evaluate((clave) => {
    window.localStorage.setItem(clave, 'si');
  }, DONDE_SE_GUARDA);
  await recargarSinQueSeCaiga(page);
  await expect(page.locator('html')).toHaveAttribute('data-cocina', 'si');
}

interface Incumplimiento {
  readonly que: string;
  /** La etiqueta y sus clases, para encontrarlo sin adivinar. */
  readonly donde: string;
  readonly alto: number;
  readonly ancho: number;
  readonly contraste: number | null;
}

/**
 * Lo que se toca y no cumple, medido en el navegador.
 *
 * El tamaño es la caja que se toca. El contraste, el del texto contra **el fondo
 * que tiene de verdad debajo**: se suben los ancestros componiendo los fondos
 * semitransparentes hasta llegar a uno opaco, que es lo que ve el ojo. Lo apagado
 * no cuenta: WCAG deja fuera los controles que no se pueden usar.
 */
async function loQueNoCumple(page: Page): Promise<readonly Incumplimiento[]> {
  return page.evaluate(() => {
    type Rgba = [number, number, number, number];

    // El navegador no siempre contesta en `rgb()`: con Tailwind 4, lo que lleva
    // transparencia llega en `oklab(...)` o `color-mix(...)`. Leerlo a mano daba
    // negro, y un botón con el ratón encima salía a 1,2:1. Se pinta en un lienzo de
    // un píxel y se lee el píxel, que entiende cualquier color que entienda CSS.
    const lienzo = document.createElement('canvas').getContext('2d', {
      willReadFrequently: true,
    });
    function comoColor(texto: string): Rgba {
      if (lienzo === null || texto === 'transparent') return [0, 0, 0, 0];
      lienzo.clearRect(0, 0, 1, 1);
      lienzo.fillStyle = texto;
      lienzo.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0, a = 0] = lienzo.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    }

    function encima(arriba: Rgba, abajo: Rgba): Rgba {
      const a = arriba[3] + abajo[3] * (1 - arriba[3]);
      if (a === 0) return [0, 0, 0, 0];
      const canal = (i: 0 | 1 | 2) =>
        (arriba[i] * arriba[3] + abajo[i] * abajo[3] * (1 - arriba[3])) / a;
      return [canal(0), canal(1), canal(2), a];
    }

    function fondoDe(elemento: Element): Rgba {
      let color: Rgba = [0, 0, 0, 0];
      for (let nodo: Element | null = elemento; nodo !== null; nodo = nodo.parentElement) {
        color = encima(color, comoColor(getComputedStyle(nodo).backgroundColor));
        if (color[3] >= 0.999) return color;
      }
      return encima(color, [255, 255, 255, 1]);
    }

    function luz([r, g, b]: Rgba): number {
      const lineal = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * lineal(r) + 0.7152 * lineal(g) + 0.0722 * lineal(b);
    }

    function contraste(elemento: Element): number | null {
      const texto = elemento.textContent.trim();
      if (texto === '') return null;
      const fondo = fondoDe(elemento);
      const tinta = encima(comoColor(getComputedStyle(elemento).color), fondo);
      const [clara, oscura] = [luz(tinta), luz(fondo)].sort((x, y) => y - x) as [number, number];
      return (clara + 0.05) / (oscura + 0.05);
    }

    const tocables = document.querySelectorAll<HTMLElement>(
      'button, a[href], [role="button"], [role="radio"], [role="tab"], [role="switch"], select, input:not([type="hidden"])',
    );
    const fallos: Incumplimiento[] = [];
    for (const tocable of Array.from(tocables)) {
      // Una casilla escondida detrás de su etiqueta —el patrón de los interruptores
      // y de «elegir el logo»— no se toca ella: se toca la etiqueta. Se mide esa.
      const escondida = (() => {
        const c = tocable.getBoundingClientRect();
        return c.width <= 2 && c.height <= 2;
      })();
      const suEtiqueta =
        tocable.closest('label') ??
        (tocable.id === '' ? null : document.querySelector(`label[for="${tocable.id}"]`));
      if (escondida && suEtiqueta === null) continue;
      const elemento = escondida && suEtiqueta !== null ? (suEtiqueta as HTMLElement) : tocable;
      const caja = elemento.getBoundingClientRect();
      const estilo = getComputedStyle(elemento);
      const seVe =
        caja.width > 0 &&
        caja.height > 0 &&
        estilo.visibility !== 'hidden' &&
        estilo.display !== 'none' &&
        elemento.closest('[aria-hidden="true"], [inert]') === null;
      const apagado =
        (elemento as HTMLButtonElement).disabled ||
        elemento.getAttribute('aria-disabled') === 'true';
      if (!seVe || apagado) continue;

      const razon = contraste(elemento);
      const pequeno = caja.height < 63.5 || caja.width < 63.5;
      const pocoContraste = razon !== null && razon < 7;
      if (pequeno || pocoContraste) {
        fallos.push({
          que:
            elemento.getAttribute('aria-label') ??
            (elemento.textContent.trim().slice(0, 40) === ''
              ? elemento.tagName.toLowerCase()
              : elemento.textContent.trim().slice(0, 40)),
          donde: `${elemento.tagName.toLowerCase()}.${(elemento.getAttribute('class') ?? '').slice(0, 80)}`,
          alto: Math.floor(caja.height),
          ancho: Math.floor(caja.width),
          contraste: razon === null ? null : Math.floor(razon * 10) / 10,
        });
      }
    }
    return fallos;
  });
}

for (const [pantalla, correo] of [
  ...PANTALLAS.map((p) => [p, MARCOS] as const),
  ...PANTALLAS_DEL_JEFE.map((p) => [p, ROSA] as const),
]) {
  test(`con el modo cocina, nada que se toque en ${pantalla} baja de 64 px ni de 7:1`, async ({
    page,
  }) => {
    await entrarConElModoPuesto(page, correo);
    await abrirSinQueSeCaiga(page, `${APP}${pantalla}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15_000 });
    // Que termine de llegar lo que se carga aparte, que también se toca.
    await page.waitForLoadState('networkidle');

    const fallos = await loQueNoCumple(page);
    expect(fallos, JSON.stringify(fallos, null, 2)).toEqual([]);

    // Y con todo más grande, nada se sale por los lados: una pantalla que se
    // desplaza de lado con un guante es una pantalla que no se usa.
    // Y si se sale, qué se sale: sin eso, el rojo no dice dónde mirar.
    const loQueSeSale = await page.evaluate(() => {
      if (document.documentElement.scrollWidth <= window.innerWidth + 1) return [];
      return Array.from(document.querySelectorAll<HTMLElement>('body *'))
        .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
        .filter(
          (el) =>
            !Array.from(el.children).some(
              (hijo) => hijo.getBoundingClientRect().right > window.innerWidth + 1,
            ),
        )
        .slice(0, 8)
        .map(
          (el) =>
            `${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '').slice(0, 70)} → ${Math.ceil(el.getBoundingClientRect().right)} px`,
        );
    });
    expect(loQueSeSale, 'la pantalla se sale por los lados').toEqual([]);
  });
}

test('con el modo cocina, la hoja de apuntar una merma también se toca con guantes', async ({
  page,
  request,
}, info) => {
  // Con la cámara vacía no hay qué tirar, y no sale el botón: no se espera a que otra prueba la llene.
  await ejecutarEnLaApi(request, await tokenDe(request, ROSA), 'crear_producto', {
    nombre: `Merluza ${unico(info)}`,
    unidad_de_uso: 'kg',
    cantidad_inicial: 3,
  });
  await entrarConElModoPuesto(page);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/resumen`);
  await page.getByRole('button', { name: 'Apuntar merma' }).first().click();
  const hoja = page.getByRole('dialog');
  await expect(hoja).toBeVisible({ timeout: 15_000 });
  await page.waitForLoadState('networkidle');

  const fallos = (await loQueNoCumple(page)).filter((f) => f.alto > 0);
  expect(fallos, JSON.stringify(fallos, null, 2)).toEqual([]);
});

/** En la tableta de la cocina la registra el jefe de cocina: la compra a mano, con un producto abierto. */
test('con el modo cocina, registrar una compra a mano también se toca con guantes', async ({
  page,
  request,
}, info) => {
  const token = await tokenDe(request, ROSA);
  const tienda = `Pescadería ${unico(info)}`;
  const producto = `Sepia ${unico(info)}`;
  const { proveedorId } = await ejecutarEnLaApi<{ proveedorId: string }>(
    request,
    token,
    'crear_proveedor',
    { nombre: tienda },
  );
  const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
    request,
    token,
    'crear_producto',
    { nombre: producto, formato: 'Caja 3 kg', factor: 3, unidad_de_uso: 'kg' },
  );
  await ejecutarEnLaApi(request, token, 'recibir_albaran', {
    proveedor_id: proveedorId,
    lineas: [{ producto_id: productoId, formatos: 2 }],
  });
  await entrarConElModoPuesto(page, ROSA);
  await abrirSinQueSeCaiga(
    page,
    `${APP}#/almacen/compras/pedidos?registrar=mano&de=${proveedorId}`,
  );
  await page.getByRole('button', { name: `Añadir ${producto}` }).click();
  await expect(page.getByRole('group', { name: `Cuántos de ${producto}` })).toBeVisible();

  const fallos = await loQueNoCumple(page);
  expect(fallos, JSON.stringify(fallos, null, 2)).toEqual([]);
});

/**
 * Con la letra grande, un proveedor de nombre largo ensanchaba la columna más que la pantalla del
 * móvil más pequeño. Solo se veía con datos: vacía, cabía.
 */
test('con el modo cocina, Facturas cabe a 320 con un proveedor de nombre largo', async ({
  page,
  request,
}, info) => {
  const token = await tokenDe(request, ROSA);
  const tienda = `Bebidas y Destilados del Norte ${unico(info)}`;
  const { proveedorId } = await ejecutarEnLaApi<{ proveedorId: string }>(
    request,
    token,
    'crear_proveedor',
    { nombre: tienda },
  );
  const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
    request,
    token,
    'crear_producto',
    { nombre: `Barril ${unico(info)}`, formato: 'Barril', factor: 1, unidad_de_uso: 'ud' },
  );
  const llega = () =>
    ejecutarEnLaApi<{ albaranId: string }>(request, token, 'recibir_albaran', {
      proveedor_id: proveedorId,
      numero: unico(info),
      lineas: [{ producto_id: productoId, formatos: 3, precio_centimos: 1_098_765 }],
    });
  // Una que espera su factura y otra que ya la tiene, y no cuadra.
  const { albaranId } = await llega();
  await llega();
  await ejecutarEnLaApi(request, token, 'registrar_factura', {
    proveedor_id: proveedorId,
    tipo: 'factura',
    numero: `F-2026-${unico(info)}`,
    fecha: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(
      new Date(Date.now()),
    ),
    base_centimos: 4_098_765,
    albaranes: [albaranId],
  });
  await entrarConElModoPuesto(page, ROSA);
  await page.setViewportSize({ width: 320, height: 568 });
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/facturas`);
  await expect(page.getByRole('button', { name: tienda })).toHaveCount(2);
  const hastaDonde = () =>
    page
      .locator('main section')
      .evaluateAll((todas) => Math.max(...todas.map((s) => s.getBoundingClientRect().right)));
  await expect.poll(hastaDonde).toBeLessThanOrEqual(320);
});

/** El pedido (0199, 24), abierto por quien lo envía, con sus tres puntos, y por el cocinero al que se lo piden. */
test('con el modo cocina, el pedido también se toca con guantes', async ({
  page,
  request,
}, info) => {
  const rosa = await tokenDe(request, ROSA);
  const { proveedorId } = await ejecutarEnLaApi<{ proveedorId: string }>(
    request,
    rosa,
    'crear_proveedor',
    { nombre: `Frutas ${unico(info)}`, whatsapp: '612345678', dias_de_reparto: [1, 3, 5] },
  );
  for (const [nombre, minimo] of [
    ['Tomate', 5],
    ['Cebolla', null],
  ] as const) {
    await ejecutarEnLaApi(request, rosa, 'crear_producto', {
      nombre: `${nombre} ${unico(info)}`,
      formato: 'Caja 5 kg',
      factor: 5,
      unidad_de_uso: 'kg',
      proveedor_id: proveedorId,
      precio_centimos: 980,
      minimo,
    });
  }
  const { pedidoId } = await ejecutarEnLaApi<{ pedidoId: string }>(request, rosa, 'crear_pedido', {
    proveedor_id: proveedorId,
    con_la_sugerencia: true,
  });
  const ayuda = await request.get(`${API}/v1/consultas/ayuda_con_el_pedido?pedido_id=${pedidoId}`, {
    headers: { authorization: `Bearer ${rosa}` },
  });
  const { datos } = (await ayuda.json()) as {
    datos: { aQuien: { personaId: string; nombre: string }[] };
  };
  await ejecutarEnLaApi(request, rosa, 'pedir_ayuda_con_el_pedido', {
    pedido_id: pedidoId,
    personas: [datos.aQuien.find((q) => q.nombre === 'Marcos')?.personaId ?? ''],
  });

  const bien = async () => {
    await page.waitForLoadState('networkidle');
    const fallos = (await loQueNoCumple(page)).filter((f) => f.alto > 0);
    expect(fallos, JSON.stringify(fallos, null, 2)).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      'se sale por los lados',
    ).toBeLessThanOrEqual(1);
  };
  await entrarConElModoPuesto(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?pedido=${pedidoId}`);
  await expect(page.getByRole('button', { name: 'Enviar el pedido' })).toBeVisible();
  await bien();
  for (const boton of ['Más opciones', 'Que lo rellene otro', 'Enviar el pedido']) {
    await page.getByRole('button', { name: boton }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await bien();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }

  await entrarConElModoPuesto(page);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?pedido=${pedidoId}`);
  await expect(page.getByRole('button', { name: 'Listo, avisar a Rosa' })).toBeVisible();
  await bien();
});

/**
 * Con la foto (0199, apartado 21): las hojas, la revisión fila a fila y el desplegable de «En
 * Estook», con guantes. Lo que lee Fogón se pone aquí, para no gastar ni depender de él.
 */
test('con el modo cocina, registrar una compra con foto también se toca con guantes', async ({
  page,
  request,
}, info) => {
  // Una cuenta suya, con Fogón encendido solo para ella (como en `fogon-lee-y-prepara.spec.ts`).
  const correo = `cocina-foto-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar Cocina foto');
  await pagarEsencial(page);
  await sinElAlta(page);
  const encendido = await request.get(
    `${API}/pruebas/fogon?encendido=1&correo=${encodeURIComponent(correo)}`,
  );
  expect(encendido.status()).toBe(200);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const tienda = `Mariscos ${unico(info)}`;
  const { proveedorId } = await ejecutarEnLaApi<{ proveedorId: string }>(
    request,
    token,
    'crear_proveedor',
    { nombre: tienda },
  );
  const navaja = `Navaja ${unico(info)}`;
  const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
    request,
    token,
    'crear_producto',
    { nombre: navaja, formato: 'Malla', factor: 2, unidad_de_uso: 'kg', proveedor_id: proveedorId },
  );
  const linea = {
    producto: null,
    quiza: null,
    formatos: null,
    cantidad: null,
    precioCentimos: null,
    lote: null,
    caducaEl: null,
    porUnidad: null,
    puedeTraer: [],
    nombrePropuesto: null,
  };
  await page.route('**/comandos/leer_albaran_con_fogon', (ruta) =>
    ruta.fulfill({
      json: {
        datos: {
          papel: 'albaran',
          numero: '77',
          fecha: null,
          otroProveedor: null,
          proveedor: {
            como: 'seguro',
            id: proveedorId,
            nombre: tienda,
            delPapel: { nombre: tienda, nif: null, telefono: null, correo: null },
          },
          lecturaId: null,
          suma: 'cuadra',
          dudas: [],
          yaRegistrado: null,
          queda: { hoy: 10, mes: 100, delMes: 100 },
          lineas: [
            {
              ...linea,
              texto: 'NAVAJA MALLA',
              quiza: {
                id: productoId,
                nombre: navaja,
                formato: 'Malla',
                factor: 2,
                unidadDeUso: 'kg',
                pesoVariable: false,
                hay: 0,
              },
              cantidadDelPapel: 3,
              unidad: 'MLL',
              puedeTraer: [2],
              importeCentimos: 1356,
              precioDelPapelCentimos: 452,
              dudas: ['producto', 'unidad'],
            },
            {
              ...linea,
              texto: 'ALGA WAKAME 1KG',
              nombrePropuesto: 'Alga wakame',
              cantidadDelPapel: 1,
              unidad: 'UD',
              importeCentimos: 900,
              precioDelPapelCentimos: 900,
              dudas: [],
            },
          ],
        },
      },
    }),
  );
  await page.evaluate((clave) => {
    window.localStorage.setItem(clave, 'si');
  }, DONDE_SE_GUARDA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?registrar=foto`);
  await expect(page.locator('html')).toHaveAttribute('data-cocina', 'si');
  await expect(page.getByRole('heading', { name: 'Las hojas del albarán' })).toBeVisible({
    timeout: 15_000,
  });
  const sinFallos = async () => {
    const fallos = await loQueNoCumple(page);
    expect(fallos, JSON.stringify(fallos, null, 2)).toEqual([]);
  };
  await page.getByLabel('Foto del albarán').setInputFiles({
    name: 'albaran.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    ),
  });
  await expect(page.getByRole('list', { name: 'Las hojas' }).getByRole('listitem')).toHaveCount(1);
  await sinFallos();

  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Revisa la compra' })).toBeVisible();
  await sinFallos();
  await page.getByRole('button', { name: `Es correcto: ${navaja}` }).click();
  await expect(page.getByRole('button', { name: '2 kg', exact: true })).toBeVisible();
  await sinFallos();
  await page.getByRole('button', { name: /^En Estook: no está en tu almacén/ }).click();
  await expect(page.getByRole('dialog', { name: 'Elige el producto' })).toBeVisible();
  await sinFallos();
});

/**
 * Los ajustes del aparato se ponen **al abrir la aplicación**, no al pasar por
 * Ajustes. Hasta V solo los ponía la pantalla de Ajustes, y la letra grande y el
 * modo cocina se perdían cada vez que se volvía a abrir: la tableta del pase
 * arrancaba cada mañana con los botones pequeños. La letra llevaba así desde M3.
 */
test('la letra y el modo cocina guardados se ponen al abrir, antes de entrar', async ({ page }) => {
  await abrirSinQueSeCaiga(page, APP);
  await page.evaluate((clave) => {
    window.localStorage.setItem('estook.tamano-de-letra', 'grande');
    window.localStorage.setItem(clave, 'si');
  }, DONDE_SE_GUARDA);
  await recargarSinQueSeCaiga(page);

  // En la pantalla de entrar, que es lo primero que ve la tableta al encenderse.
  await expect(page.getByLabel('Tu correo')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-letra', 'grande');
  await expect(page.locator('html')).toHaveAttribute('data-cocina', 'si');
});

test('con el modo cocina, lo que no cuadra también se lee y se toca (0202)', async ({
  page,
  request,
}, info) => {
  const rosa = await tokenDe(request, ROSA);
  const nombre = `Dorada ${unico(info)}`;
  const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
    request,
    rosa,
    'crear_producto',
    { nombre, unidad_de_uso: 'kg', factor: 1, cantidad_inicial: 5, precio_centimos: 900 },
  );
  await ejecutarEnLaApi(request, rosa, 'apuntar_salida', {
    producto_id: productoId,
    cuanto: 300,
    aunque_no_conste: true,
  });
  const bien = async (donde: string) => {
    await page.waitForLoadState('networkidle');
    const fallos = (await loQueNoCumple(page)).filter((x) => x.alto > 0);
    expect(fallos, `${donde}: ${JSON.stringify(fallos, null, 2)}`).toEqual([]);
  };
  await entrarConElModoPuesto(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/resumen`);
  const tarjeta = page.getByRole('region', { name: /no cuadra/ });
  await expect(tarjeta).toBeVisible();
  const verTodos = tarjeta.getByRole('button', { name: /^Ver los/ });
  if (await verTodos.isVisible()) await verTodos.click();
  await bien('la tarjeta');
  await tarjeta.getByRole('button', { name: new RegExp(nombre) }).click();
  const hoja = page.getByRole('dialog');
  await hoja.getByRole('button', { name: 'Es otra cosa' }).click();
  await bien('la causa');
  await hoja.getByRole('button', { name: /Contar lo que hay/ }).click();
  await bien('la pregunta');
});

test('con el modo cocina, Fichajes, Nóminas y Propuestas también se leen y se tocan (0204)', async ({
  page,
  request,
}, info) => {
  test.slow();
  const rosa = await tokenDe(request, ROSA);
  const yo = await consultarEnLaApi<{ local: { id: string }; organizacion: { id: string } }>(
    request,
    rosa,
    'quien_soy',
  );
  // Alguien nuevo, con su contrato y unas vacaciones puestas para dentro de un mes.
  const nombre = `Nora ${unico(info)}`;
  const { personaId } = await ejecutarEnLaApi<{ personaId: string }>(
    request,
    rosa,
    'invitar_persona',
    {
      correo: `nora.${unico(info)}@correo-de-prueba.com`,
      nombre,
      apellidos: 'De Cocina',
      rol: 'camarero',
      local_id: yo.local.id,
      organizacion_id: yo.organizacion.id,
    },
  );
  await ejecutarEnLaApi(request, rosa, 'guardar_la_ficha_del_trabajador', {
    persona_id: personaId,
    origen: 'a_mano',
    laboral: {
      incorporacion: '2024-03-01',
      contrato: 'indefinido',
      jornada: 'completa',
      horas_semanales: 40,
      categoria: null,
      convenio: null,
      vacaciones_al_ano: 30,
      vacaciones_en: 'naturales',
      pendientes_anteriores: 0,
    },
  });
  const dentroDe = (dias: number) =>
    new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);
  await ejecutarEnLaApi(request, rosa, 'pedir_vacaciones', {
    persona_id: personaId,
    desde: dentroDe(30),
    hasta: dentroDe(36),
  });

  const bien = async (donde: string) => {
    await page.waitForLoadState('networkidle');
    const fallos = (await loQueNoCumple(page)).filter((x) => x.alto > 0);
    expect(fallos, `${donde}: ${JSON.stringify(fallos, null, 2)}`).toEqual([]);
  };
  await entrarConElModoPuesto(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/equipo/fichajes`);
  await expect(page.getByText('Registro para la Inspección')).toBeVisible();
  await bien('Fichajes');
  await abrirSinQueSeCaiga(page, `${APP}#/equipo/fichajes?ver=incidencias`);
  await expect(page.getByRole('button', { name: /^Todas/ })).toBeVisible();
  await bien('Incidencias');
  await abrirSinQueSeCaiga(page, `${APP}#/equipo/fichajes?ver=horas`);
  await expect(page.getByLabel('De qué mes')).toBeVisible();
  await bien('Las horas del mes');
  await abrirSinQueSeCaiga(page, `${APP}#/equipo/nominas`);
  await page.getByRole('button', { name: `Subir la nómina de ${nombre} De Cocina` }).click();
  await expect(page.getByRole('dialog', { name: 'Subir una nómina' })).toBeVisible();
  await bien('Subir una nómina');
  await abrirSinQueSeCaiga(page, `${APP}#/calendario/calendario/propuestas`);
  await page.getByRole('button', { name: 'Cerradas' }).click();
  await bien('Cerradas');
  await page.getByRole('button', { name: `Cambiar las vacaciones de ${nombre} De Cocina` }).click();
  await bien('Vacaciones aprobadas');
  await page.getByRole('button', { name: /Está de baja/ }).click();
  await bien('Está de baja');
});
