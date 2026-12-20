import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { APP, ejecutarEnLaApi, entrarEnLaApp, tokenDe } from './en-la-app.ts';

/**
 * L · El lector, adelantada el 25-sep (Richi: «"Escanear producto" a la derecha de
 * "Añadir producto"»).
 *
 *   · En Productos, un código de un producto abre su ficha; uno nuevo abre el alta
 *     con él puesto y el nombre que propone Open Food Facts.
 *   · Los lectores de mano escriben como un teclado, y se reconocen solos.
 *   · Contando el inventario, cada lectura pregunta cuántos hay (repaso del 9-oct).
 *   · Recibiendo un pedido, cada lectura marca su línea.
 *   · Sin cámara o sin permiso, el código se escribe a mano.
 *
 * La cámara de verdad no se prueba aquí: un navegador de pruebas no tiene una
 * etiqueta delante. Se prueba todo lo demás, que es lo que decide qué pasa con
 * cada código.
 */
const ROSA = 'rosa@ejemplo.estook.com';

/** Un EAN-13 de uso interno (empieza por 2), distinto en cada prueba, con su control bien. */
function unCodigo(): string {
  const cuerpo = `2${String(Date.now()).slice(-8)}${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`;
  const suma = Array.from(cuerpo, Number)
    .reverse()
    .reduce((total, cifra, i) => total + cifra * (i % 2 === 0 ? 3 : 1), 0);
  return `${cuerpo}${String((10 - (suma % 10)) % 10)}`;
}

/**
 * Lo que hace un lector de mano: el código de golpe y un Intro, fuera de cualquier campo.
 *
 * Las teclas se mandan **en el mismo instante**, desde la página: tecleadas desde
 * Playwright, una máquina de GitHub cargada mete a veces más pausa entre dos que lo
 * que tarda un lector (45 ms), y la lectura se toma por una persona. Lo de la
 * velocidad lo prueba `codigos.prueba.ts`; aquí, lo que pasa con cada código.
 */
async function leerConUnLector(page: Page, codigo: string) {
  await expect(page.getByRole('button', { name: 'Escanear' })).toBeVisible();
  await page.evaluate((teclas) => {
    for (const tecla of [...Array.from(teclas), 'Enter']) {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: tecla, bubbles: true, cancelable: true }),
      );
    }
  }, codigo);
}

async function unProductoConCodigo(page: Page, nombre: string, codigo: string) {
  const token = await tokenDe(page.request, ROSA);
  const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
    page.request,
    token,
    'crear_producto',
    { nombre, unidad_de_uso: 'ud', codigo_de_barras: codigo, cantidad_inicial: 12 },
  );
  return { token, productoId };
}

test('un lector de mano en Productos abre la ficha del producto de ese código', async ({
  page,
}) => {
  const codigo = unCodigo();
  const nombre = `Tónica del lector ${codigo.slice(-5)}`;
  await unProductoConCodigo(page, nombre, codigo);

  await entrarEnLaApp(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/productos/todo`);
  await expect(page.getByRole('button', { name: 'Escanear' })).toBeVisible();
  await leerConUnLector(page, codigo);

  await expect(page.getByRole('dialog', { name: nombre })).toBeVisible();
});

test('un código nuevo abre el alta con él puesto, y el nombre que propone Open Food Facts', async ({
  page,
}) => {
  const codigo = unCodigo();
  await page.route('**/world.openfoodfacts.org/**', (ruta) =>
    ruta.fulfill({
      json: {
        status: 1,
        product: { product_name_es: 'Leche entera', brands: 'La de siempre', quantity: '1 l' },
      },
    }),
  );

  await entrarEnLaApp(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/productos/todo`);
  await leerConUnLector(page, codigo);

  const alta = page.getByRole('dialog', { name: 'Un producto nuevo' });
  await expect(alta.getByText(codigo)).toBeVisible();
  await expect(alta.getByText('Leche entera · La de siempre · 1 l')).toBeVisible();
  await alta.getByRole('button', { name: 'Usar el nombre' }).click();
  await expect(alta.getByLabel(/^Producto/)).toHaveValue('Leche entera');
  await alta.getByLabel(/^Producto/).fill(`Leche entera ${codigo.slice(-5)}`);
  // En tres pasos (0185, 1 · 3): qué es, y adelante.
  await alta.getByRole('radio', { name: 'Comida', exact: true }).click();
  await alta.getByRole('button', { name: 'Siguiente' }).click();
  await alta.getByRole('button', { name: 'Siguiente' }).click();
  await alta.getByRole('button', { name: 'Guardar el producto' }).click();

  // Y se queda con su código: la próxima lectura ya abre su ficha.
  await expect(page.getByRole('dialog', { name: `Leche entera ${codigo.slice(-5)}` })).toBeVisible({
    timeout: 15_000,
  });
});

test('sin cámara, el lector deja escribir el código a mano', async ({ page }) => {
  const codigo = unCodigo();
  const nombre = `Cerveza del lector ${codigo.slice(-5)}`;
  await unProductoConCodigo(page, nombre, codigo);

  await entrarEnLaApp(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/productos/todo`);
  await page.getByRole('button', { name: 'Escanear' }).click();

  const lector = page.getByRole('dialog', { name: 'Escanear un producto' });
  await lector.getByLabel('O escribe el código').fill(codigo);
  await lector.getByRole('button', { name: 'Usar' }).click();
  await expect(page.getByRole('dialog', { name: nombre })).toBeVisible();
});

test('contando el inventario, cada lectura pregunta cuántos hay, y se suma o se sustituye', async ({
  page,
}) => {
  const codigo = unCodigo();
  const nombre = `Agua del lector ${codigo.slice(-5)}`;
  const { productoId } = await unProductoConCodigo(page, nombre, codigo);
  const otro = unCodigo();
  const otroNombre = `Zumo del lector ${otro.slice(-5)}`;
  const { productoId: otroId } = await unProductoConCodigo(page, otroNombre, otro);

  await entrarEnLaApp(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/movimientos/inventario`);
  // Desde M8 el inventario abre su entrada —lo que toca, lo que espera a cerrarse— y
  // contar es un botón (0078).
  await page.getByRole('button', { name: 'Contar una zona' }).click();
  await expect(page.getByRole('button', { name: 'Escanear' })).toBeVisible();

  // Repaso del 9-oct: escanear ya no suma uno; pregunta cuántos hay.
  await leerConUnLector(page, codigo);
  const pregunta = page.getByRole('form', { name: `Cuántos hay de ${nombre}` });
  await expect(pregunta).toBeVisible();
  await pregunta.getByLabel('¿Cuántos hay?').fill('240');
  await pregunta.getByRole('button', { name: /^Guardar/ }).click();
  const casilla = page.locator(`#contado-${productoId}-hay`);
  await expect(casilla).toHaveValue('240');

  // Lo mismo en otra estantería: se suma a lo que llevaba.
  await leerConUnLector(page, codigo);
  await expect(pregunta.getByText('Llevabas 240 ud')).toBeVisible();
  await pregunta.getByLabel('¿Cuántos hay?').fill('10');
  await pregunta.getByRole('button', { name: 'Guardar · 250 ud' }).click();
  await expect(casilla).toHaveValue('250');

  // Y si se recuenta, se sustituye.
  await leerConUnLector(page, codigo);
  await pregunta.getByRole('radio', { name: 'Sustituir' }).click();
  await pregunta.getByLabel('¿Cuántos hay?').fill('248');
  await pregunta.getByRole('button', { name: 'Guardar · 248 ud' }).click();
  await expect(casilla).toHaveValue('248');
  await expect(page.getByText(`${nombre} · 248 ud`)).toBeVisible();

  // Un lector de mano escribe donde está el cursor: el código de otro producto en la
  // casilla no es una cantidad, es la siguiente lectura.
  await leerConUnLector(page, codigo);
  await pregunta.getByLabel('¿Cuántos hay?').fill(otro);
  await pregunta.getByLabel('¿Cuántos hay?').press('Enter');
  const laOtra = page.getByRole('form', { name: `Cuántos hay de ${otroNombre}` });
  await expect(laOtra).toBeVisible();
  await laOtra.getByLabel('¿Cuántos hay?').fill('6');
  await laOtra.getByLabel('¿Cuántos hay?').press('Enter');
  await expect(page.locator(`#contado-${otroId}-hay`)).toHaveValue('6');
  await expect(casilla).toHaveValue('248');
});

test('recibiendo un pedido, cada lectura marca su línea', async ({ page }, info) => {
  const token = await tokenDe(page.request, ROSA);
  const sufijo = `${info.project.name}-${String(Date.now())}`;
  const { proveedorId } = await ejecutarEnLaApi<{ proveedorId: string }>(
    page.request,
    token,
    'crear_proveedor',
    {
      nombre: `Bebidas del lector ${sufijo}`,
      contacto: 'Juan',
      dias_de_reparto: [1, 2, 3, 4, 5, 6, 7],
      plazo_de_entrega: 1,
      como_se_pide: 'telefono',
      forma_de_pago: 'transferencia',
      dias_de_pago: 30,
    },
  );
  const codigo = unCodigo();
  const nombre = `Refresco del lector ${codigo.slice(-5)}`;
  const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
    page.request,
    token,
    'crear_producto',
    { nombre, unidad_de_uso: 'ud', codigo_de_barras: codigo, proveedor_id: proveedorId },
  );
  const { pedidoId, numero } = await ejecutarEnLaApi<{ pedidoId: string; numero: number }>(
    page.request,
    token,
    'crear_pedido',
    { proveedor_id: proveedorId, lineas: [{ producto_id: productoId, cantidad: 2 }] },
  );
  await ejecutarEnLaApi(page.request, token, 'enviar_pedido', {
    pedido_id: pedidoId,
    canal: 'telefono',
  });

  await entrarEnLaApp(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/compras/pedidos?pedido=${pedidoId}&recibir=1`);
  await expect(page.getByText(new RegExp(`pedido ${String(numero)} · 1 producto`))).toBeVisible();
  await page.getByRole('button', { name: /^Con cambios/ }).click();
  await page.getByRole('button', { name: 'Escanear', exact: true }).click();

  const lector = page.getByRole('dialog', { name: 'Escanear lo que llega' });
  await lector.getByLabel('O escribe el código').fill(codigo);
  await lector.getByRole('button', { name: 'Usar' }).click();
  await expect(lector.getByText(`${nombre} · marcado`)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(lector).toHaveCount(0);

  await expect(page.getByText('Escaneado', { exact: true })).toBeVisible();
  await expect(page.getByText(/1 de 1 marcadas/)).toBeVisible();
});

/**
 * Una cámara de mentira que se porta como la del iPhone (0199, punto 17): **si no se le pide
 * calidad, da 480 × 640**. Delante, un código de tienda de tamaño normal (37 mm) a 20 cm, que es
 * a lo que enfoca un móvil: con 480 de ancho, cada raya no llega a un píxel y no hay quien lo lea.
 * Con `null`, la cámara funciona y no tiene ningún código delante.
 *
 * **Tiembla menos de un píxel, como cualquier mano** (lección 351). Quieta del todo, a 1,8 píxeles
 * por raya, uno de cada cinco códigos no se lee nunca, y la prueba fallaba según el que tocara.
 * Medido con 300 (20-dic): temblando se leen todos; con 480 de ancho, ninguno.
 *
 * El motor de Safari de las pruebas no sabe hacer un vídeo de un lienzo: ahí el vídeo se hace
 * pasar por el lienzo. Lo que se prueba es lo mismo, y con su motor: qué se pide y qué se lee.
 */
async function conUnaCamara(page: Page, codigo: string | null) {
  await page.addInitScript((elCodigo) => {
    const L = '0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011';
    const izquierda = L.split(' ');
    const paridad = 'LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL'.split(
      ' ',
    );
    const alReves = (s: string) => Array.from(s).reverse().join('');
    const contrario = (s: string) => Array.from(s, (c) => (c === '0' ? '1' : '0')).join('');
    const rayas = (c: string) => {
      const cifras = Array.from(c, Number);
      const par = paridad[cifras[0] ?? 0] ?? '';
      let todo = '101';
      for (let i = 1; i <= 6; i++) {
        const l = izquierda[cifras[i] ?? 0] ?? '';
        todo += par[i - 1] === 'L' ? l : alReves(contrario(l));
      }
      todo += '01010';
      for (let i = 7; i <= 12; i++) todo += contrario(izquierda[cifras[i] ?? 0] ?? '');
      return `${todo}101`;
    };
    const camara = (pide?: MediaStreamConstraints): Promise<MediaStream> => {
      const video = typeof pide?.video === 'object' ? pide.video : {};
      const ancho = typeof video.width === 'object' ? (video.width.ideal ?? 0) : 0;
      const lienzo = document.createElement('canvas');
      lienzo.width = ancho >= 1280 ? 1080 : 480;
      lienzo.height = ancho >= 1280 ? 1920 : 640;
      const pincel = lienzo.getContext('2d');
      const raya = (lienzo.width / 200) * 0.33;
      let vuelta = 0;
      const pintar = () => {
        if (pincel === null) return;
        vuelta += 1;
        pincel.fillStyle = '#7c7468';
        pincel.fillRect(0, 0, lienzo.width, lienzo.height);
        if (elCodigo === null) return;
        const x = (lienzo.width - raya * 95) / 2 + (vuelta % 10) / 10;
        const y = lienzo.height * 0.46 - raya * 35;
        pincel.fillStyle = '#f2efe8';
        pincel.fillRect(x - raya * 12, y - raya * 6, raya * 119, raya * 82);
        pincel.fillStyle = '#16130f';
        Array.from(rayas(elCodigo)).forEach((c, i) => {
          if (c === '1') pincel.fillRect(x + i * raya, y, raya, raya * 70);
        });
      };
      pintar();
      window.setInterval(pintar, 60);
      // En Linux, el de Safari dice que sabe y no arranca: por el nombre, no por lo que dice.
      if (navigator.userAgent.includes('Chrome')) return Promise.resolve(lienzo.captureStream(15));
      const pista = { getCapabilities: () => ({}), stop: () => undefined, readyState: 'live' };
      const prototipo = CanvasRenderingContext2D.prototype as unknown as {
        drawImage: (this: unknown, ...a: unknown[]) => void;
      };
      const deVerdad = prototipo.drawImage;
      prototipo.drawImage = function (this: unknown, ...a: unknown[]) {
        deVerdad.apply(this, a[0] instanceof HTMLVideoElement ? [lienzo, ...a.slice(1)] : a);
      };
      Object.defineProperties(HTMLVideoElement.prototype, {
        srcObject: { configurable: true, set: () => undefined },
        readyState: { configurable: true, get: () => 4 },
        videoWidth: { configurable: true, get: () => lienzo.width },
        videoHeight: { configurable: true, get: () => lienzo.height },
        // Nunca dice que ha arrancado, como le pasa al de Linux: hay que leer igual.
        play: { configurable: true, value: () => new Promise(() => undefined) },
      });
      return Promise.resolve({
        getTracks: () => [pista],
        getVideoTracks: () => [pista],
      } as unknown as MediaStream);
    };
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: camara },
    });
  }, codigo);
}

test('la cámara lee un código a 20 cm, que es a lo que enfoca un móvil', async ({ page }) => {
  const codigo = unCodigo();
  const nombre = `Sidra del lector ${codigo.slice(-5)}`;
  await unProductoConCodigo(page, nombre, codigo);
  await conUnaCamara(page, codigo);

  await entrarEnLaApp(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/productos/todo`);
  await page.getByRole('button', { name: 'Escanear' }).click();

  await expect(page.getByRole('dialog', { name: nombre })).toBeVisible({ timeout: 15_000 });
});

test('si la cámara tarda en leerlo, dice qué hacer', async ({ page }) => {
  await conUnaCamara(page, null);
  await entrarEnLaApp(page, ROSA);
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/productos/todo`);
  await page.getByRole('button', { name: 'Escanear' }).click();

  const lector = page.getByRole('dialog', { name: 'Escanear un producto' });
  await expect(lector.getByText('Pon el código dentro del recuadro')).toBeVisible();
  await expect(lector.getByText('¿No lo lee?')).toBeVisible({ timeout: 15_000 });
  await expect(lector.getByText('Acércalo o aléjalo un poco, sin sombra encima')).toBeVisible();
});
