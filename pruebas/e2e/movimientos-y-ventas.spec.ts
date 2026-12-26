import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
} from '../../base-de-datos/semillas/claves-de-ejemplo.ts';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, sinElAlta, unico } from './cuenta-nueva.ts';
import {
  API,
  APP,
  consultarEnLaApi,
  consultasSueltas,
  ejecutarEnLaApi,
  escribirLaContrasena,
} from './en-la-app.ts';
import { codigoAhora } from './entrar-en-el-admin.ts';

/**
 * **Movimientos y Ventas, cada una en su pestaña** (0199, 5; 0203; maqueta: `docs/maquetas/
 * los-pasos-1-2-y-3.html`), con una cuenta nueva que cobra tres mesas en su caja:
 *
 *   · Movimientos no lleva ninguna venta, y dice qué, quién, a qué hora y cuánto quedó
 *   · Ventas, una fila por producto y, al tocarla, en qué platos; y por cobro, lo que restó cada mesa
 *   · la dirección de antes (`?tipo=ventas`) lleva a la de ahora, y con la API de antes sigue habiendo ventas
 *   · nada se sale de su sitio, tampoco a 320 px
 *
 * Con `CON_FOTOS=<carpeta>` deja una foto de cada pantalla, para ponerla junto a la maqueta.
 */
async function mirar(page: Page, info: TestInfo, nombre: string): Promise<void> {
  const deAntes = page.viewportSize();
  const anchos = info.project.name === 'escritorio' ? [1280, 1024] : [375, 320];
  for (const width of anchos) {
    await page.setViewportSize({ width, height: deAntes?.height ?? 720 });
    const seSale = await page.evaluate(() => {
      const ancho = document.documentElement.clientWidth;
      return Array.from(document.querySelectorAll<HTMLElement>('main button, main li, main h2'))
        .filter((e) => {
          // La fila de filtros se desliza a propósito.
          if (e.closest('[role="group"]') !== null) return false;
          const r = e.getBoundingClientRect();
          return r.width > 0 && (r.right > ancho + 1 || r.left < -1);
        })
        .map((e) => e.textContent.slice(0, 50));
    });
    expect(seSale, `${nombre} a ${String(width)} px`).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
      `${nombre} a ${String(width)} px se sale de ancho`,
    ).toBeLessThanOrEqual(0);
    const carpeta = process.env['CON_FOTOS'];
    if (carpeta !== undefined) {
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${carpeta}/${nombre}-${String(width)}.png` });
    }
  }
  if (deAntes !== null) await page.setViewportSize(deAntes);
}

/** Un bar de la casa con su carta, su escandallo y su caja abierta. */
async function unBarQueCobra(page: Page, request: APIRequestContext, info: TestInfo) {
  const correo = `ventas-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar de las ventas');
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const hacer = <T>(comando: string, cuerpo: unknown) =>
    ejecutarEnLaApi<T>(request, token, comando, cuerpo);

  // Los tickets de mentira los enciende el admin, y solo en un local de la casa.
  const entrada = await request.post(`${API}/v1/comandos/entrar_en_admin`, {
    headers: { 'x-idempotencia': `admin-${unico(info)}` },
    data: { correo: ADMIN_DE_EJEMPLO, contrasena: CLAVE_DE_EJEMPLO },
  });
  const admin = ((await entrada.json()) as { datos: { token: string } }).datos.token;
  await ejecutarEnLaApi(request, admin, 'superar_doble_factor', { codigo: codigoAhora() });
  const { organizacion } = await consultarEnLaApi<{ organizacion: { id: string } }>(
    request,
    token,
    'quien_soy',
  );
  await ejecutarEnLaApi(request, admin, 'admin_de_la_casa', {
    organizacion_id: organizacion.id,
    de_la_casa: true,
    motivo: 'La prueba de las ventas del almacén',
  });
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /¿Cómo te llamas\?|¿Qué tipo de local tienes\?|¿Dónde está tu local\?/,
    { timeout: 20_000 },
  );
  await sinElAlta(page);
  const { local } = await consultarEnLaApi<{ local: { id: string } }>(request, token, 'quien_soy');
  await ejecutarEnLaApi(request, admin, 'admin_poner_la_empresa_de_pruebas', {
    local_id: local.id,
  });
  await hacer('poner_las_series', {
    ticket: 'T-AV',
    factura: 'F-AV',
    rectificativa: 'R-AV',
    otro_programa: false,
  });

  const producto = async (nombre: string, unidad: string, cantidad: number, precio: number) =>
    (
      await hacer<{ productoId: string }>('crear_producto', {
        nombre,
        factor: 1,
        unidad_de_uso: unidad,
        cantidad_inicial: cantidad,
        precio_centimos: precio,
      })
    ).productoId;
  const dorada = await producto('Dorada', 'kg', 20, 1180);
  const aceite = await producto('Aceite de oliva', 'l', 10, 810);
  const cerveza = await producto('Cerveza', 'ud', 48, 62);

  const { seccionId } = await hacer<{ seccionId: string }>('crear_seccion', { nombre: 'Carta' });
  const { creados } = await hacer<{ creados: { platoId: string }[] }>('crear_platos', {
    seccion_id: seccionId,
    platos: [
      { nombre: 'Dorada a la brasa', precio_centimos: 2150 },
      { nombre: 'Patatas fritas', precio_centimos: 500 },
      { nombre: 'Caña', precio_centimos: 250 },
    ],
  });
  const [brasa = '', patatas = '', cana = ''] = creados.map((p) => p.platoId);
  for (const [plato_id, lineas] of [
    [
      brasa,
      [
        { producto_id: dorada, cantidad: 0.5, unidad: 'kg' },
        { producto_id: aceite, cantidad: 0.04, unidad: 'l' },
      ],
    ],
    [patatas, [{ producto_id: aceite, cantidad: 0.06, unidad: 'l' }]],
    [cana, [{ producto_id: cerveza, cantidad: 1, unidad: 'ud' }]],
  ] as const) {
    await hacer('guardar_ficha', { plato_id, version: 0, lineas, pasos: [] });
  }

  const { llave, tuPinNuevo: pin } = await hacer<{ llave: string; tuPinNuevo: string }>(
    'vincular_el_primer_aparato',
    { local_id: local.id, funcion: 'caja', nombre: 'Caja 1', cajon_nuevo: 'Cajón 1' },
  );
  const dentro = (await (
    await request.post(`${API}/v1/comandos/entrar_con_pin`, {
      headers: { 'x-idempotencia': `pin-${unico(info)}` },
      data: { llave, pin },
    })
  ).json()) as { datos: { turno: string } };
  const enLaCaja = `tpv.${dentro.datos.turno}.${llave}`;
  await ejecutarEnLaApi(request, enLaCaja, 'abrir_caja', {
    turno_id: randomUUID(),
    contado: { '5000': 2 },
  });
  const cobrar = async (nombre: string, platos: Record<string, number>, importe: number) => {
    const cuenta_id = randomUUID();
    await ejecutarEnLaApi(request, enLaCaja, 'abrir_mesa', {
      cuenta_id,
      tipo: 'barra',
      por_pases: false,
      nombre,
    });
    await ejecutarEnLaApi(request, enLaCaja, 'mandar_a_cocina', {
      cuenta_id,
      platos: Object.entries(platos).map(([plato_id, cantidad]) => ({
        id: randomUUID(),
        plato_id,
        cantidad,
        pase: 1,
      })),
    });
    await ejecutarEnLaApi(request, enLaCaja, 'cobrar', {
      cobro_id: randomUUID(),
      cuenta_id,
      que: 'toda',
      importe,
      pagos: [{ forma: 'tarjeta', importe }],
    });
  };

  // Vincular cierra la sesión de la web: se vuelve a entrar.
  await abrirSinQueSeCaiga(page, APP);
  await escribirLaContrasena(page, correo, 'Una frase que recuerdo, 1');
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 20_000 });
  const deNuevo = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  return { dorada, aceite, brasa, patatas, cana, cobrar, token: deNuevo };
}

test('Movimientos sin ventas, y las ventas por producto y por cobro', async ({
  page,
  request,
}, info) => {
  test.setTimeout(180_000);
  const bar = await unBarQueCobra(page, request, info);
  await bar.cobrar('Mesa 4', { [bar.brasa]: 2, [bar.patatas]: 1, [bar.cana]: 2 }, 5300);
  await bar.cobrar('Barra 2', { [bar.cana]: 2 }, 500);
  await bar.cobrar('Mesa 7', { [bar.patatas]: 3 }, 1500);
  await ejecutarEnLaApi(request, bar.token, 'apuntar_salida', {
    producto_id: bar.dorada,
    cuanto: 1,
    por_que: 'otro',
    motivo: 'Para la feria',
  });
  await ejecutarEnLaApi(request, bar.token, 'apuntar_merma', {
    producto_id: bar.aceite,
    cuanto: 0.5,
    motivo: 'caducado',
  });

  // ── Movimientos: lo hecho a mano, y ni una venta ──
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/movimientos/historial`);
  await expect(
    page
      .getByRole('tab')
      .or(page.getByRole('link', { name: 'Ventas' }))
      .first(),
  ).toBeVisible({
    timeout: 15_000,
  });
  const laDorada = page.getByRole('button', { name: /^Dorada Salida/ });
  await expect(laDorada).toContainText('−1 kg');
  await expect(laDorada).toContainText('quedaron 18 kg');
  await expect(laDorada).toContainText('Para la feria');
  await expect(
    page.getByRole('button', { name: /^Aceite de oliva Merma · Ha caducado / }),
  ).toContainText('−0,5 l');
  await expect(page.getByText(/Mesa 4|Vendido/)).toHaveCount(0);
  await mirar(page, info, '1-movimientos');
  await page.getByRole('button', { name: 'Entradas', exact: true }).click();
  await expect(laDorada).toHaveCount(0);
  await expect(page).toHaveURL(/tipo=entradas/);

  // ── Ventas: la dirección de antes lleva a su pestaña ──
  await abrirSinQueSeCaiga(page, `${APP}#/almacen/movimientos/historial?tipo=ventas`);
  await expect(page).toHaveURL(/movimientos\/ventas$/);
  // 1 kg de dorada (11,80 €), 0,32 l de aceite (2,59 €) y 4 cervezas (2,48 €), en 10 platos.
  await expect(page.getByText('16,87 € de género')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('en 10 platos hoy · 3 productos')).toBeVisible();
  const lista = page.getByRole('list', { name: 'Lo vendido, por producto' });
  await expect(lista.getByRole('button', { name: /Cerveza.*4 vendidas/ })).toBeVisible();
  const elAceite = lista.getByRole('button', { name: /Aceite de oliva.*en 6 platos/ });
  await expect(elAceite).toContainText('0,32 l');
  await elAceite.click();
  await expect(lista.getByText('Patatas fritas')).toBeVisible();
  await expect(lista.getByText('4 vendidos')).toBeVisible();
  await expect(lista.getByText('0,24 l')).toBeVisible();
  await mirar(page, info, '2-ventas-por-producto');

  await page.getByRole('button', { name: 'Por cobro' }).click();
  const cobros = page.getByRole('list', { name: 'Lo vendido, por cobro' });
  const laMesa = cobros.getByRole('button', { name: /Mesa 4.*3 productos/ });
  await expect(cobros.getByRole('button', { expanded: false })).toHaveCount(3);
  await laMesa.click();
  await expect(cobros.getByText('−1 kg')).toBeVisible();
  await mirar(page, info, '3-ventas-por-cobro');
  // Buscar un producto deja los cobros que lo llevan.
  await page.getByLabel('Buscar un producto').fill('dorada');
  await expect(cobros.getByRole('button', { name: /Barra 2/ })).toHaveCount(0);

  // Ayer no se vendió nada, y se dice.
  await page.getByRole('radio', { name: 'Ayer' }).click();
  await expect(page.getByText('Nada ayer')).toBeVisible();

  // ── La web se publica antes que la API: con la de antes, las ventas siguen, por cobro ──
  await consultasSueltas(page);
  await page.route('**/v1/consultas/ventas_del_almacen*', (ruta) =>
    ruta.fulfill({ status: 404, body: '404 Not Found' }),
  );
  await recargarSinQueSeCaiga(page);
  await expect(cobros.getByRole('button', { name: /Mesa 7/ })).toBeVisible({ timeout: 30_000 });
});
