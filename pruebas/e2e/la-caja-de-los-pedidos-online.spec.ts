import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { APP, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';
import { loQueSeSale, unLocalParaVenderOnline, type UnaTienda } from './una-tienda-online.ts';

/**
 * **Los pedidos online en Estook TPV** (0262 y 0265; la maqueta aprobada
 * `docs/maquetas/pedidos-online-en-la-caja.html`), en Para llevar:
 *
 *   · lo que entra sale en Nuevos con «ONLINE», a dónde va, cómo paga y cuánto queda para aceptarlo
 *   · aceptado, es un pedido más, con su etiqueta, su envase y por dónde entró; rechazado, con su motivo
 *   · **«Tus tiendas»**: cada canal se pausa por su lado, con su hora o hasta que lo abra el local; el
 *     domicilio, solo; y todas a la vez
 *   · con la caja cerrada, la tienda también, y se abre desde aquí; al cerrarla con pedidos, avisa
 *   · Ajustes › Reparto: hasta dónde se llega y desde cuánto es gratis el envío
 *
 * En el ordenador se hace todo; en un móvil se vuelve a mirar, y nada se sale en ningún ancho.
 */
const TPV = 'http://localhost:5178/';
const ANCHOS = [
  { nombre: 'movil', width: 390, height: 844 },
  { nombre: 'pequeno', width: 360, height: 640 },
  { nombre: 'tableta', width: 1024, height: 768 },
] as const;

/** Un pedido como el que manda la página del cliente. */
async function pide(page: Page, bar: UnaTienda, mas: Record<string, unknown>, total: number) {
  const id = crypto.randomUUID();
  await ejecutarEnLaApi(page.request, '', 'pedir_en_la_tienda', {
    direccion: bar.direccion,
    id,
    clave: randomBytes(20).toString('hex'),
    como: 'recoge',
    platos: [{ plato_id: bar.platos['Empanadillas caseras'], cantidad: 2 }],
    total_centimos: total,
    nombre: 'Laura',
    telefono: `6${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
    puerta: 'google',
    ...mas,
  });
  return id;
}

test('la caja: aceptar, rechazar, tus tiendas en pausa, la caja cerrada y hasta dónde se reparte', async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  page.setDefaultTimeout(15_000);
  test.skip(info.project.name !== 'escritorio', 'Mira los demás anchos ella misma');
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  const foto = async (paso: string) => {
    if (process.env['CAPTURAS_DE_LA_TIENDA'] === undefined) return;
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${process.env['CAPTURAS_DE_LA_TIENDA']}/${paso}.png` });
  };
  const bar = await unLocalParaVenderOnline(page, info, 'Casa Lola');
  const { request } = page;
  await ejecutarEnLaApi(request, bar.token, 'empezar_la_tienda_online', { con: 'todo' });
  await ejecutarEnLaApi(request, bar.token, 'guardar_la_tienda_online', {
    a_domicilio: true,
    envase: { como: 'pedido', centimos: 50 },
  });
  await ejecutarEnLaApi(request, bar.enLaCaja, 'guardar_el_reparto', {
    minutos_de_reparto: 20,
    envio: { envio_centimos: 250, pedido_minimo_centimos: 1500 },
    online: { codigos_postales: ['48001', '48002'], envio_gratis_desde: 4000 },
  });
  // Uber Eats y Glovo, conectados: los de mentira de la API de pruebas.
  const { direccion } = await ejecutarEnLaApi<{ direccion: string }>(
    request,
    bar.token,
    'empezar_a_conectar_uber',
    { volver_a: `${APP}#/ajustes` },
  );
  await request.get(direccion);
  const { uber } = await consultarEnLaApi<{
    uber: { conexion: { tiendas: { id: string }[] } | null };
  }>(request, bar.token, 'uber_eats_del_local');
  await ejecutarEnLaApi(request, bar.token, 'conectar_la_tienda_de_uber', {
    tienda_id: uber.conexion?.tiendas.at(-1)?.id,
  });
  await ejecutarEnLaApi(request, bar.enLaCaja, 'conectar_glovo', {});

  // Al entrar con el PIN en la pantalla, la sesión de antes se cierra: desde ahí se habla con la suya.
  let enLaCaja = bar.enLaCaja;
  page.on('request', (r) => {
    const suya = r.headers()['authorization'];
    if (suya?.startsWith('Bearer tpv.') === true) enLaCaja = suya.slice('Bearer '.length);
  });

  // ── Entra un pedido ──
  await pide(page, bar, {}, 1950);
  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((llave) => {
    window.localStorage.setItem('estook.tpv.llave', llave);
  }, bar.llave);
  await abrirSinQueSeCaiga(page, TPV);
  await page.getByRole('button', { name: /^Venta rápida/ }).click();
  await expect(page.getByText('Teclea tu PIN')).toBeVisible();
  await page.keyboard.type(bar.pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click();
  await expect(page).toHaveURL(/#\/rapida$/);
  await abrirSinQueSeCaiga(page, `${TPV}#/llevar`);
  const nuevos = page.getByRole('region', { name: 'Nuevos' });
  const laura = nuevos.getByRole('article', { name: 'Online: Laura' });
  await expect(laura).toBeVisible();
  await expect(laura).toContainText('ONLINE');
  await expect(laura).toContainText('Lo recoge · cuanto antes');
  await expect(laura).toContainText('Paga aquí, al recogerlo');
  await expect(laura).toContainText(/Acepta en \d:\d\d o se anula solo/);
  await expect(laura).toContainText('19,50 €');
  await foto('caja-1-entra');

  // Tocarlo abre lo que ha escrito, con el envase y el teléfono.
  await laura.click();
  const hoja = page.getByRole('dialog', { name: 'Laura' });
  await expect(hoja).toContainText('Entró por Google');
  await expect(hoja).toContainText('Envase');
  await foto('caja-2-la-hoja');
  await hoja.getByRole('button', { name: /^Aceptar/ }).click();
  await expect(page.getByText('Laura, aceptado: ya está en cocina.')).toBeVisible();
  const enCurso = page.getByRole('region', { name: 'En curso' });
  const suyo = enCurso.getByRole('article', { name: /online, Laura$/ });
  await expect(suyo).toContainText('ONLINE');

  // Su ventana: el envase en su renglón y por dónde entró.
  await suyo.getByRole('button', { name: 'Laura' }).click();
  const ventana = page.getByRole('dialog', { name: 'Laura' });
  await expect(ventana).toContainText('Lo recoge en el local · Entró por Google');
  await expect(ventana.getByRole('region', { name: 'Lo que lleva' })).toContainText('Envase0,50 €');
  await foto('caja-3-la-ventana');
  await ventana.getByRole('button', { name: 'Cerrar', exact: true }).last().click();

  // ── A domicilio, y se rechaza con su motivo ──
  await pide(
    page,
    bar,
    {
      nombre: 'Marcos',
      como: 'domicilio',
      calle: 'Calle Mayor, 14',
      piso: '3.º B',
      codigo_postal: '48001',
      forma: 'efectivo',
      paga_con: 5000,
      puerta: 'web',
    },
    2200,
  );
  await recargarSinQueSeCaiga(page);
  const marcos = nuevos.getByRole('article', { name: 'Online: Marcos' });
  await expect(marcos).toContainText('A domicilio · Calle Mayor, 14, 3.º B');
  await expect(marcos).toContainText('Efectivo en la puerta · con 50 €');
  await foto('caja-4-a-domicilio');
  await marcos.getByRole('button', { name: 'Rechazar', exact: true }).click();
  const rechazar = page.getByRole('dialog', { name: 'Rechazar el pedido' });
  await rechazar.getByRole('button', { name: /cocina/i }).click();
  await expect(rechazar).toContainText('El cliente lo ve al momento en su pedido.');
  await rechazar.getByRole('button', { name: 'Rechazar el pedido' }).click();
  await expect(page.getByText('Marcos, rechazado: el cliente ya lo ve.')).toBeVisible();
  await expect(marcos).toHaveCount(0);

  // ── Tus tiendas ──
  const arriba = page.getByRole('button', { name: /^Tus tiendas: / });
  await expect(arriba).toContainText('3 abiertas');
  await arriba.click();
  const tiendas = page.getByRole('dialog', { name: 'Tus tiendas' });
  const una = (nombre: string) => tiendas.getByRole('region', { name: nombre });
  await foto('caja-5-tus-tiendas');
  // Glovo, media hora: vuelve sola. Apagarla sin decir hasta cuándo no pausa nada.
  await una('Glovo').getByRole('switch').click();
  await expect(una('Glovo')).toContainText('¿Hasta cuándo?');
  await foto('caja-6-hasta-cuando');
  await expect(una('Glovo')).toContainText('Abierta');
  await una('Glovo').getByRole('button', { name: '30 min' }).click();
  await expect(una('Glovo')).toContainText(/En pausa · se abre sola (a las \d\d:\d\d|mañana)/);
  // Uber, hasta que la abra yo.
  await una('Uber Eats').getByRole('switch').click();
  await una('Uber Eats').getByRole('button', { name: 'Hasta que la abra yo' }).click();
  await expect(una('Uber Eats')).toContainText('En pausa hasta que la abras');
  // Falla el repartidor: solo el domicilio.
  await una('Tu tienda online').getByRole('switch', { name: 'A domicilio' }).click();
  await una('Tu tienda online').getByRole('button', { name: 'Hasta que la abra yo' }).click();
  await expect(una('Tu tienda online')).toContainText('Solo para recoger, hasta que lo pongas');
  await expect(una('Tu tienda online')).toContainText('Abierta');
  await foto('caja-7-en-pausa');
  expect(await loQueSeSale(page)).toEqual([]);
  await expect(arriba).toHaveAccessibleName(/2 en pausa/);

  // En el móvil y en la tableta: lo mismo, y nada se sale.
  for (const { nombre, width, height } of ANCHOS) {
    await page.setViewportSize({ width, height });
    await foto(`caja-8-tus-tiendas-${nombre}`);
    expect(await loQueSeSale(page), nombre).toEqual([]);
  }
  await page.setViewportSize({ width: 1280, height: 800 });

  // Se abren tocando su interruptor, sin preguntar nada.
  await una('Glovo').getByRole('switch').click();
  await expect(una('Glovo')).toContainText('Abierta');
  await una('Tu tienda online').getByRole('switch', { name: 'A domicilio' }).click();
  await expect(una('Tu tienda online')).toContainText('Se quita sin cerrar la tienda');
  // Todas a la vez, y todas otra vez abiertas.
  await tiendas.getByRole('button', { name: 'Pausar todas' }).click();
  await tiendas
    .getByRole('group', { name: 'Pausar todas: ¿hasta cuándo?' })
    .getByRole('button', { name: '1 hora' })
    .click();
  await expect(tiendas.getByRole('button', { name: 'Abrir todas' })).toBeVisible();
  await expect(arriba).toHaveAccessibleName(/Todas en pausa/);
  await tiendas.getByRole('button', { name: 'Abrir todas' }).click();
  await expect(tiendas.getByRole('button', { name: 'Pausar todas' })).toBeVisible();
  // «Vamos con retraso», en la de Uber.
  await una('Uber Eats')
    .getByRole('button', { name: /^Vamos con retraso/ })
    .click();
  await una('Uber Eats').getByRole('button', { name: 'Retraso de 20 min' }).click();
  await expect(una('Uber Eats')).toContainText('+20 min · hasta las');
  await tiendas.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
  await expect(arriba).toContainText('Con retraso');

  // ── El tablero en el móvil, con un pedido entrando ──
  await pide(page, bar, { nombre: 'Ane' }, 1950);
  await recargarSinQueSeCaiga(page);
  for (const { nombre, width, height } of ANCHOS) {
    await page.setViewportSize({ width, height });
    if (width < 1024) {
      await page
        .getByRole('tablist', { name: 'Para llevar' })
        .getByRole('tab', { name: /^Nuevos/ })
        .click();
    }
    await expect(page.getByRole('article', { name: 'Online: Ane' })).toBeVisible();
    await foto(`caja-9-nuevos-${nombre}`);
    const seSale = await page.evaluate(() => {
      const ancho = document.documentElement.clientWidth;
      return Array.from(document.querySelectorAll<HTMLElement>('button, article *'))
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && (r.right > ancho + 1 || r.left < -1);
        })
        .map((e) => e.textContent);
    });
    expect(seSale, nombre).toEqual([]);
  }
  await page.setViewportSize({ width: 1280, height: 800 });

  // ── Ajustes › Reparto ──
  await abrirSinQueSeCaiga(page, `${TPV}#/ajustes/reparto`);
  await expect(page.getByText('Hasta dónde llegas')).toBeVisible();
  await page.getByRole('button', { name: 'Añadir', exact: true }).click();
  await page.getByLabel('Código postal').fill('48003 48004');
  await page.getByLabel('Código postal').press('Enter');
  await page.getByRole('button', { name: 'Quitar 48002' }).click();
  await page.getByRole('button', { name: 'Envío gratis: más' }).click();
  await expect(page.getByText('Guardado. Para llevar lo coge al momento.')).toBeVisible();
  await foto('caja-10-reparto');
  await expect
    .poll(async () => (await consultarEnLaApi(request, enLaCaja, 'el_reparto')) as unknown)
    .toMatchObject({
      online: { codigosPostales: ['48001', '48003', '48004'], envioGratisDesde: 4500 },
      envio: { envioCentimos: 250, pedidoMinimoCentimos: 1500 },
    });
  for (const { nombre, width, height } of ANCHOS) {
    await page.setViewportSize({ width, height });
    await foto(`caja-11-reparto-${nombre}`);
    expect(await loQueSeSale(page), nombre).toEqual([]);
  }
  await page.setViewportSize({ width: 1280, height: 800 });

  // ── Cerrar la caja con pedidos a medias avisa ──
  await abrirSinQueSeCaiga(page, `${TPV}#/caja/cerrar`);
  await expect(page.getByText(/^Quedan 2 pedidos online sin acabar/)).toBeVisible();
  await foto('caja-12-cerrar');
  await page.getByRole('button', { name: 'Ver los pedidos' }).click();
  await expect(page).toHaveURL(/#\/llevar$/);

  // ── Con la caja cerrada, la tienda también ──
  const { abierta } = await consultarEnLaApi<{ abierta: { turnoId: string } }>(
    request,
    enLaCaja,
    'la_caja',
  );
  await ejecutarEnLaApi(request, enLaCaja, 'cerrar_caja', {
    turno_id: abierta.turnoId,
    contado: { '5000': 2 },
    datafono: null,
    para_manana: 10_000,
  });
  await recargarSinQueSeCaiga(page);
  await expect(nuevos).toContainText('Tu tienda online está cerrada');
  await expect(arriba).toContainText('Con retraso');
  await foto('caja-13-cerrada');
  await nuevos.getByRole('button', { name: 'Abrir caja' }).click();
  await expect(page).toHaveURL(/#\/caja\/abrir$/);
  expect(errores).toEqual([]);
});
