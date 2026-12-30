import { expect, test, type APIRequestContext } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, ejecutarEnLaApi, tokenDeAlguienNuevo } from './en-la-app.ts';
import { codigoAhora } from './entrar-en-el-admin.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
} from '../../base-de-datos/semillas/claves-de-ejemplo.ts';
import { comoPaga, pagaEnEfectivo } from './cobrar-en-el-tpv.ts';
import { LA_PUERTA, verLasMesas } from './la-puerta-del-tpv.ts';

/**
 * **La venta rápida y Repetir pedido** (el rediseño, entrega 2; decisión 0148), desde la pantalla y
 * con una cuenta nueva de la casa, con la empresa de pruebas de Hacienda:
 *
 *   · en la puerta de la caja, **«Venta rápida»** con el PIN entra derecha en la venta, no en la sala
 *   · ticar dos cañas y una pizza y **cobrar de un toque con tarjeta**: el cobro de siempre, ya en
 *     tarjeta; al acabar, **«Listo · otra venta»** deja la venta vacía
 *   · **«Pasar a una mesa»**: lo ticado se va a la Mesa 1, que estaba libre, sin cobrar
 *   · en el plano, **«⋯ Más opciones» → «Repetir pedido»**: lo último que se mandó entra en lo que
 *     se pide de esa mesa, para mandarlo con un toque
 *   · **si no contesta, no se pilla** (0199): se pide, la respuesta no llega nunca, se recarga y se
 *     cobra la misma venta; y si el aparato no recuerda su número, sale el cobro a medias, sin otra vacía
 *   · **los descuentos** (0173), encendidos en Ajustes: «Aplicar descuento», pequeño bajo la cifra;
 *     10 %, quitarlo con su ✕, otro de 2 € escrito, y cobrar lo que paga el cliente
 *
 *   · **la ventana de Cobrar, al momento** (0205): con Estook tardando tres segundos ya está delante; si se
 *     cierra mientras se abre, el ticket vuelve; y si no se puede abrir, lo dice y no se pierde nada
 *
 * Que el cobro cuadre lo mira `la-caja.spec.ts`; aquí, que el camino corto se hace de verdad.
 */
const TPV = 'http://localhost:5178/';

/** El admin, por la API: el código del segundo factor es el de este medio minuto. */
async function comoAdmin(request: APIRequestContext): Promise<string> {
  const entrada = await request.post(`${API}/v1/comandos/entrar_en_admin`, {
    headers: { 'x-idempotencia': `admin-${String(Date.now())}-${String(Math.random())}` },
    data: { correo: ADMIN_DE_EJEMPLO, contrasena: CLAVE_DE_EJEMPLO },
  });
  const { datos } = (await entrada.json()) as { datos: { token: string } };
  await ejecutarEnLaApi(request, datos.token, 'superar_doble_factor', { codigo: codigoAhora() });
  return datos.token;
}

test('la venta rápida: entrar desde la puerta, cobrar de un toque, pasar a una mesa y repetir pedido', async ({
  page,
  request,
}, info) => {
  test.setTimeout(180_000);
  // Con CAPTURAS_DE_LA_RAPIDA=1 deja una foto de cada pantalla.
  const foto = async (paso: string) => {
    if (process.env['CAPTURAS_DE_LA_RAPIDA'] === undefined) return;
    await page.screenshot({ path: info.outputPath(`${paso}.png`), fullPage: true });
  };

  // ── La cuenta: nueva y de la casa, que es quien puede llevar la empresa de pruebas ──
  const correo = `rapida-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar Rápido');
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const { organizacion } = await consultarEnLaApi<{ organizacion: { id: string } }>(
    request,
    token,
    'quien_soy',
  );
  const admin = await comoAdmin(request);
  await ejecutarEnLaApi(request, admin, 'admin_de_la_casa', {
    organizacion_id: organizacion.id,
    de_la_casa: true,
    motivo: 'La prueba de la venta rápida',
  });
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /¿Cómo te llamas\?|¿Qué tipo de local tienes\?|¿Dónde está tu local\?/,
    { timeout: 20_000 },
  );
  await sinElAlta(page);
  const yo = await consultarEnLaApi<{ local: { id: string } }>(request, token, 'quien_soy');
  await ejecutarEnLaApi(request, admin, 'admin_poner_la_empresa_de_pruebas', {
    local_id: yo.local.id,
  });
  await ejecutarEnLaApi(request, token, 'poner_las_series', {
    ticket: 'T-VR',
    factura: 'F-VR',
    rectificativa: 'R-VR',
    otro_programa: false,
  });

  // ── La carta y la caja, por la API; una mesa en el plano para pasarle una venta ──
  const enLaCarta: Record<string, { seccionId: string; platoId: string }> = {};
  for (const [seccion, nombre, precio] of [
    ['Bebidas', 'Caña', 250],
    ['Pizzas', 'Margarita', 950],
  ] as const) {
    const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
      request,
      token,
      'crear_seccion',
      { nombre: seccion },
    );
    const { creados } = await ejecutarEnLaApi<{ creados: { platoId: string }[] }>(
      request,
      token,
      'crear_platos',
      { seccion_id: seccionId, platos: [{ nombre, precio_centimos: precio }] },
    );
    enLaCarta[nombre] = { seccionId, platoId: creados[0]?.platoId ?? '' };
  }
  const { llave, tuPinNuevo: pin } = await ejecutarEnLaApi<{ llave: string; tuPinNuevo: string }>(
    request,
    token,
    'vincular_el_primer_aparato',
    { local_id: yo.local.id, funcion: 'caja', nombre: 'Caja 1', cajon_nuevo: 'Cajón 1' },
  );
  const dentro = (await (
    await request.post(`${API}/v1/comandos/entrar_con_pin`, {
      headers: { 'x-idempotencia': `pin-${unico(info)}` },
      data: { llave, pin },
    })
  ).json()) as { datos: { turno: string } };
  const enLaCaja = `tpv.${dentro.datos.turno}.${llave}`;
  const { zonaId } = await ejecutarEnLaApi<{ zonaId: string }>(
    request,
    enLaCaja,
    'crear_zona_de_sala',
    { nombre: 'Salón' },
  );
  await ejecutarEnLaApi(request, enLaCaja, 'crear_mesa', { zona_id: zonaId, x: 60, y: 60 });
  // Los descuentos (0173), encendidos como en Ajustes del TPV › Formas de pago.
  await ejecutarEnLaApi(request, enLaCaja, 'guardar_ajustes_de_la_caja', {
    caja_la_abren: 'encargados',
    recuento_al_abrir: false,
    contar_a_ciegas: true,
    fondo_de_siempre: null,
    con_bizum: false,
    con_cheque: false,
    con_descuentos: true,
  });

  // ── En la puerta, «Venta rápida» con el PIN: derecha a la venta ──
  await abrirSinQueSeCaiga(page, TPV);
  // Con CAPTURAS_DE_LA_RAPIDA=claro, las fotos salen con el tema claro.
  const claro = process.env['CAPTURAS_DE_LA_RAPIDA'] === 'claro';
  await page.evaluate(
    ([laLlave, conClaro]) => {
      window.localStorage.setItem('estook.tpv.llave', laLlave);
      if (conClaro) window.localStorage.setItem('estook.tpv.tema', 'claro');
    },
    [llave, claro] as const,
  );
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: /^Venta rápida/ }).click();
  await expect(page.getByText('Teclea tu PIN')).toBeVisible();
  await page.keyboard.type(pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click();
  // En la caja (y la tablet tumbada), el pedido es la columna de la derecha; en el móvil, una barra
  // abajo con el total que abre el pedido en una hoja (el rediseño de cristal, 0162, entrega 3).
  const enElMovil = (page.viewportSize()?.width ?? 1280) < 1024;
  const laVenta = enElMovil
    ? page.getByRole('dialog', { name: /^Venta rápida/ })
    : page.getByRole('complementary', { name: 'La venta rápida' });
  const abrirElPedido = async () => {
    // Con un cobro a medias (0199), la barra lo dice: «Ver el cobro a medias».
    if (enElMovil) {
      await page
        .getByRole('button', { name: /^Ver el (pedido|cobro a medias)/ })
        .click({ timeout: 15_000 });
    }
    await expect(laVenta).toBeVisible();
  };
  if (enElMovil) {
    await expect(page.getByRole('button', { name: 'Ver el pedido: 0,00 €' })).toBeVisible({
      timeout: 15_000,
    });
    // Vacía, no se cobra.
    await expect(page.getByRole('button', { name: 'Cobrar', exact: true })).toBeDisabled();
  } else {
    await expect(laVenta.getByRole('heading', { name: 'Venta rápida' })).toBeVisible({
      timeout: 15_000,
    });
  }
  await expect(page).toHaveURL(/#\/rapida$/);
  // Vacía, no se cobra ni se pasa.
  await abrirElPedido();
  await expect(page.getByRole('button', { name: 'Cobrar en efectivo' })).toBeDisabled();
  if (enElMovil) await page.keyboard.press('Escape');

  // ── Dos cañas y una pizza: 14,50 € ──
  await page.getByRole('button', { name: 'Bebidas', exact: true }).click();
  await page.getByRole('button', { name: /^Caña, 2,50 €/ }).click();
  await page.getByRole('button', { name: /^Caña, 2,50 €/ }).click();
  await page.getByRole('button', { name: 'Pizzas', exact: true }).click();
  await page.getByRole('button', { name: /^Margarita, 9,50 €/ }).click();
  // El total, a la vista (en el móvil, fijo al pie).
  await expect(page.getByText(/^14,50\s€$/).filter({ visible: true })).toBeVisible();

  // ── La carta cambia en Estook con el ticket a medias (0197): la sección, con su nombre nuevo, y lo
  //    ticado, al precio de hoy, que es el que se va a cobrar. Aquí se recarga: sin Supabase no hay toque ──
  // Al entrar con el PIN, la sesión del correo se cerró: como quien abre Estook en otro sitio.
  const enEstook = await tokenDeAlguienNuevo(request, correo);
  const margarita = enLaCarta['Margarita'];
  const ponerElPrecio = async (version: number, centimos: number) =>
    ejecutarEnLaApi(request, enEstook, 'cambiar_plato', {
      plato_id: margarita?.platoId,
      version,
      precio_centimos: centimos,
    });
  await ejecutarEnLaApi(request, enEstook, 'cambiar_seccion', {
    seccion_id: margarita?.seccionId,
    nombre: 'Al horno',
  });
  await ponerElPrecio(1, 1200);
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('button', { name: 'Al horno', exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('button', { name: 'Pizzas', exact: true })).toHaveCount(0);
  await expect(page.getByText(/^17,00\s€$/).filter({ visible: true })).toBeVisible();
  await ponerElPrecio(2, 950);
  await recargarSinQueSeCaiga(page);
  await expect(page.getByText(/^14,50\s€$/).filter({ visible: true })).toBeVisible({
    timeout: 15_000,
  });

  // Sin pases: ni «P1» ni «Bebidas» como pase en el ticket.
  await abrirElPedido();
  await expect(laVenta.getByText('P1', { exact: true })).toHaveCount(0);
  await foto('01-la-venta');

  // ── «En el local | Para llevar» (0185, 1 · 2): en el local, todo al 10 %; para llevar, las cañas
  //    al 21 % y la pizza al 10 %, y «Pasar a una mesa» se apaga ──
  const comoSeVende = laVenta.getByRole('radiogroup', { name: 'Cómo se vende' });
  await expect(comoSeVende.getByRole('radio', { name: 'En el local' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  const elIva = laVenta.locator('[aria-label="El IVA del pedido"]');
  await laVenta.getByRole('button', { name: /^Ver el IVA/ }).click();
  // 14,50 € al 10 %: 13,18 € de base.
  await expect(elIva).toContainText(/IVA 10\s%\sde 13,18\s€/);
  await comoSeVende.getByRole('radio', { name: 'Para llevar' }).click();
  // La pizza, 9,50 € al 10 % (8,64 de base); las dos cañas, 5,00 € al 21 % (4,13 de base).
  await expect(elIva).toContainText(/IVA 10\s%\sde 8,64\s€/);
  await expect(elIva).toContainText(/IVA 21\s%\sde 4,13\s€/);
  await expect(laVenta.getByRole('button', { name: 'Pasar a una mesa' })).toBeDisabled();
  await foto('01b-para-llevar');

  // ── Cobrar con tarjeta, de un toque: el cobro de siempre, ya en tarjeta ──
  await page.getByRole('button', { name: 'Cobrar en tarjeta' }).click();
  // El primer día, la caja se abre antes de cobrar: ahí mismo, sin perder la venta (no con el
  // «Abrir caja» de arriba, que lleva a la sala).
  const antes = page.getByRole('dialog', { name: /^Cobrar/ }).filter({
    hasText: 'Abre la caja para cobrar',
  });
  await expect(antes).toBeVisible({ timeout: 15_000 });
  await antes.getByRole('button', { name: 'Abrir caja', exact: true }).click();
  await page.getByRole('button', { name: 'Uno más de 50 €', exact: true }).click();
  await page.getByRole('button', { name: /^Abrir caja con 50,00/ }).click();
  await page.getByRole('button', { name: 'Seguir', exact: true }).click({ timeout: 15_000 });
  const cobrar = page.getByRole('region', { name: 'Cobrar' });
  await expect(cobrar.getByText('Pásala por el datáfono')).toBeVisible({ timeout: 15_000 });
  await expect(cobrar).toContainText('14,50');
  // Ya se ha dicho que con tarjeta: no se pregunta otra vez (0260; Richi, 30-dic).
  await expect(cobrar.getByText('¿Cómo paga?')).toHaveCount(0);
  await foto('02-el-cobro-ya-en-tarjeta');
  await page.getByRole('button', { name: 'Cobrado con tarjeta' }).click();
  await expect(page.getByText(/T-VR-\d{4}-000001/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Listo · otra venta' }).click();
  await expect(page.getByText('Cobrado. Otra venta.').filter({ visible: true })).toBeVisible({
    timeout: 15_000,
  });
  await abrirElPedido();
  await expect(laVenta.getByText('Toca un producto', { exact: true })).toBeVisible();
  // Al cobrar, vuelve sola a «En el local».
  await expect(comoSeVende.getByRole('radio', { name: 'En el local' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await foto('03-otra-venta');
  if (enElMovil) await page.keyboard.press('Escape');

  // ── Un descuento (0173): una pizza, 9,50 €; un 10 %, se quita, y otro de 2 € escrito ──
  await page.getByRole('button', { name: 'Al horno', exact: true }).click();
  await page.getByRole('button', { name: /^Margarita, 9,50 €/ }).click();
  await abrirElPedido();
  await page.getByRole('button', { name: 'Cobrar en efectivo' }).click();
  await expect(cobrar.getByText('¿Con cuánto paga?')).toBeVisible({ timeout: 15_000 });
  // **Volver sin cobrar** (0187): primero se cobra y después va a la cocina; si no se cobra, la venta se
  // deshace y lo pedido vuelve al ticket, sin que la cocina lo vea.
  await page
    .getByRole('dialog', { name: /^Cobrar/ })
    .getByRole('button', { name: 'Volver', exact: true })
    .click();
  await expect(
    page
      .getByText('Sin cobrar: vuelve al ticket. La cocina no lo ha visto.')
      .filter({ visible: true }),
  ).toBeVisible({ timeout: 15_000 });
  if (enElMovil && !(await laVenta.isVisible())) await abrirElPedido();
  await expect(laVenta.getByRole('button', { name: 'Uno más de Margarita' })).toBeVisible();
  await foto('03-volver-sin-cobrar');
  await page.getByRole('button', { name: 'Cobrar en efectivo' }).click();
  await expect(cobrar.getByText('¿Con cuánto paga?')).toBeVisible({ timeout: 15_000 });
  // **La venta lleva su número del día, no «Barra»** (0260). La primera fue para llevar y tiene el suyo: los
  // dos salen del mismo contador, y ninguno se repite.
  await expect(page.getByRole('dialog', { name: /^Cobrar · Rápida [2-9]$/ })).toBeVisible({
    timeout: 15_000,
  });
  await foto('03a-en-efectivo');
  // Lo que se usa menos (el descuento, dividir, la cuenta), en «Más opciones».
  await cobrar.getByRole('button', { name: 'Más opciones' }).click();
  await foto('03a-aplicar-descuento');
  await cobrar.getByRole('button', { name: 'Aplicar descuento' }).click();
  const laZona = cobrar.getByRole('group', { name: 'Aplicar descuento' });
  await foto('03a-la-fila');
  await laZona.getByRole('button', { name: '10 %' }).click();
  await expect(cobrar.getByText(/Descuento 10 % · −0,95\s€/)).toBeVisible();
  await expect(cobrar.getByText(/^8,55\s€$/)).toBeVisible();
  await foto('03b-con-un-10');
  await cobrar.getByRole('button', { name: 'Quitar el descuento' }).click();
  // Sin descuento, la cifra grande vuelve a lo de la carta (también sale en «La cuenta»).
  await expect(cobrar.getByRole('paragraph').filter({ hasText: /^9,50\s€$/ })).toBeVisible();
  await cobrar.getByRole('button', { name: 'Aplicar descuento' }).click();
  await laZona.getByRole('button', { name: 'Otro' }).click();
  await laZona.getByRole('textbox', { name: 'Descuento en %' }).fill('2');
  await laZona.getByRole('button', { name: '€', exact: true }).click();
  await foto('03b-otro');
  await laZona.getByRole('button', { name: 'Aplicar', exact: true }).click();
  await expect(cobrar.getByText(/^Descuento · −2,00\s€$/)).toBeVisible();
  await foto('03c-con-2-euros');
  await comoPaga(page, 'Efectivo');
  await pagaEnEfectivo(page, { con: '10 €', boton: /^Cobrar y dar 2,50\s€/, pin, foto });
  await expect(page.getByText(/T-VR-\d{4}-000002/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Con 2,00\s€ de descuento/)).toBeVisible();
  await foto('03d-cobrado-con-descuento');
  await page.getByRole('button', { name: 'Listo · otra venta' }).click();
  await expect(page.getByText('Cobrado. Otra venta.').filter({ visible: true })).toBeVisible({
    timeout: 15_000,
  });

  // ── **Lo que le pasó a Richi** (0199): pide, la respuesta no llega, recarga y vuelve a cobrar ──
  // La sesión que usa la pantalla ahora: la del principio se cerró al bloquear y volver a entrar.
  let laSesion = enLaCaja;
  page.on('request', (p) => {
    const suya = p.headers()['authorization'];
    if (suya?.startsWith('Bearer tpv.') === true) laSesion = suya.replace('Bearer ', '');
  });
  const sinCobrar = async () =>
    (
      await consultarEnLaApi<{ sinMesa: { pagada?: boolean; totalCentimos: number }[] }>(
        request,
        laSesion,
        'el_plano',
      )
    ).sinMesa.filter((c) => c.pagada !== true); // Las pagadas siguen en la cocina: no cuentan.
  /** Estook lo hace, pero la respuesta no llega nunca: la pantalla se queda esperando. */
  const queNoConteste = async () => {
    let avisar = () => {};
    const hecho = new Promise<void>((resolver) => {
      avisar = resolver;
    });
    await page.route(
      '**/v1/comandos/pedir',
      async (ruta) => {
        await ruta.fetch();
        avisar();
      },
      { times: 1 },
    );
    return hecho;
  };
  const unaCanaQueNoContesta = async () => {
    await page.getByRole('button', { name: 'Bebidas', exact: true }).click();
    await page.getByRole('button', { name: /^Caña, 2,50 €/ }).click();
    await abrirElPedido();
    const yaEsta = queNoConteste();
    await page.getByRole('button', { name: 'Cobrar en tarjeta' }).click();
    await yaEsta;
    await recargarSinQueSeCaiga(page);
    await expect(
      page
        .getByText(/^2,50\s€$/)
        .filter({ visible: true })
        .first(),
    ).toBeVisible({
      timeout: 15_000,
    });
    await abrirElPedido();
    await page.getByRole('button', { name: 'Cobrar en tarjeta' }).click();
  };
  await unaCanaQueNoContesta();
  await expect(cobrar.getByText('Pásala por el datáfono')).toBeVisible({ timeout: 15_000 });
  await foto('03e-recargada-y-cobrando');
  // Una sola venta, con su caña: ni otra vacía ni el plato dos veces. La ventana sale antes de que esté
  // pedida (0205): se le da un momento.
  await expect
    .poll(async () => (await sinCobrar()).map((c) => c.totalCentimos), { timeout: 15_000 })
    .toEqual([250]);
  await page.getByRole('button', { name: 'Cobrado con tarjeta' }).click();
  await expect(page.getByText(/T-VR-\d{4}-000003/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Listo · otra venta' }).click();
  await expect(page.getByText('Cobrado. Otra venta.').filter({ visible: true })).toBeVisible({
    timeout: 15_000,
  });

  // Y lo que quedó pillado **antes** de la 0199: el ticket sigue en el aparato, sin número, y sus platos
  // ya son de otra cuenta. No se abre otra: se sigue con ella.
  await page.getByRole('button', { name: 'Bebidas', exact: true }).click();
  await page.getByRole('button', { name: /^Caña, 2,50 €/ }).click();
  const loTicado = () =>
    page.evaluate(() => {
      const clave = Object.keys(window.localStorage).find((k) =>
        k.startsWith('estook.tpv.borrador.'),
      );
      const lineas = JSON.parse(window.localStorage.getItem(clave ?? '') ?? '[]') as {
        id: string;
        platoId: string;
      }[];
      return lineas[0] ?? null;
    });
  await expect.poll(loTicado).not.toBeNull();
  const linea = await loTicado();
  const laDeAntes = crypto.randomUUID();
  await ejecutarEnLaApi(request, laSesion, 'abrir_mesa', {
    cuenta_id: laDeAntes,
    tipo: 'barra',
    por_pases: false,
  });
  await ejecutarEnLaApi(request, laSesion, 'pedir', {
    cuenta_id: laDeAntes,
    platos: [{ id: linea?.id, plato_id: linea?.platoId, pase: 1 }],
  });
  await abrirElPedido();
  await page.getByRole('button', { name: 'Cobrar en tarjeta' }).click();
  await expect(page.getByText('Tienes un cobro a medias')).toBeVisible({ timeout: 15_000 });
  await foto('03f-el-cobro-a-medias');
  await expect
    .poll(async () => (await sinCobrar()).map((c) => c.totalCentimos), { timeout: 15_000 })
    .toEqual([250]);
  await page.getByRole('button', { name: 'Cobrar en tarjeta' }).click();
  // Y al cobrarla, Estook cobra pero su respuesta se pierde: se pregunta otra vez y sale **ese** ticket.
  await page.route(
    '**/v1/comandos/cobrar',
    async (ruta) => {
      await ruta.fetch();
      await ruta.abort();
    },
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Cobrado con tarjeta' }).click();
  await expect(page.getByText(/T-VR-\d{4}-000004/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Listo · otra venta' }).click();
  await expect(page.getByText('Cobrado. Otra venta.').filter({ visible: true })).toBeVisible({
    timeout: 15_000,
  });

  // ── **La ventana de Cobrar, al momento** (0205; Richi, 22-dic: «le doy a Cobrar y tarda 1 segundo») ──
  await page.getByRole('button', { name: 'Bebidas', exact: true }).click();
  await page.getByRole('button', { name: /^Caña, 2,50 €/ }).click();
  await abrirElPedido();
  const laVentanaDeCobrar = page.getByRole('dialog', { name: /^Cobrar/ });
  // Estook tarda tres segundos en abrir la cuenta: la ventana ya está, con lo que hay que cobrar.
  await page.route(
    '**/v1/comandos/abrir_mesa*',
    async (ruta) => {
      await new Promise((seguir) => setTimeout(seguir, 3_000));
      await ruta.continue();
    },
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Cobrar en tarjeta' }).click();
  await expect(cobrar.getByText('Pásala por el datáfono')).toBeVisible({ timeout: 1_500 });
  await expect(cobrar).toContainText('2,50');
  // Se cierra antes de que esté abierta: se deshace en cuanto lo está, y el ticket vuelve.
  await laVentanaDeCobrar.getByRole('button', { name: 'Volver', exact: true }).click();
  await expect(
    page
      .getByText('Sin cobrar: vuelve al ticket. La cocina no lo ha visto.')
      .filter({ visible: true }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(laVentanaDeCobrar).toHaveCount(0);
  expect(await sinCobrar()).toEqual([]);
  // Y si no se puede abrir, fuera la ventana: lo dice, y el ticket sigue como estaba.
  if (enElMovil && !(await laVenta.isVisible())) await abrirElPedido();
  await page.route(
    '**/v1/comandos/abrir_mesa*',
    (ruta) =>
      ruta.fulfill({
        status: 409,
        json: {
          ok: false,
          error: {
            codigo: 'no_se_puede',
            quePasa: 'Hoy no se puede abrir.',
            queSePuedeHacer: 'Prueba otra vez.',
            boton: null,
          },
        },
      }),
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Cobrar en tarjeta' }).click();
  await expect(laVentanaDeCobrar).toHaveCount(0, { timeout: 15_000 });
  // En el móvil, el pedido vuelve a abrirse solo para enseñar el fallo: se espera, no se busca su botón.
  await expect(laVenta).toBeVisible();
  await expect(page.getByText('Hoy no se puede abrir.').filter({ visible: true })).toBeVisible();
  // A la segunda, sí: y se cobra sin esperar a nada.
  await page.getByRole('button', { name: 'Cobrar en tarjeta' }).click();
  await page.getByRole('button', { name: 'Cobrado con tarjeta' }).click();
  await expect(page.getByText(/T-VR-\d{4}-000005/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Listo · otra venta' }).click();
  await expect(page.getByText('Cobrado. Otra venta.').filter({ visible: true })).toBeVisible({
    timeout: 15_000,
  });

  // ── «Pasar a una mesa»: una caña a la Mesa 1, libre, sin cobrar ──
  await page.getByRole('button', { name: 'Bebidas', exact: true }).click();
  await page.getByRole('button', { name: /^Caña, 2,50 €/ }).click();
  await abrirElPedido();
  await page.getByRole('button', { name: 'Pasar a una mesa' }).click();
  await foto('04-pasar-a-una-mesa');
  await page
    .getByRole('dialog', { name: 'Pasar a una mesa' })
    .getByRole('button', { name: 'Mesa 1: libre' })
    .click({ timeout: 15_000 });
  await verLasMesas(page);
  await expect(page.getByRole('button', { name: /^Mesa 1: / })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: /^Mesa 1: Libre/ })).toHaveCount(0);

  // ── «⋯ Más opciones» → «Repetir pedido»: la caña otra vez, en lo que se pide de la Mesa 1 ──
  await page.getByRole('button', { name: /^Mesa 1: / }).click();
  const laMesa = page.getByRole('dialog', { name: 'Mesa 1' });
  await laMesa.getByRole('button', { name: 'Más opciones de la mesa' }).click();
  await foto('05-repetir-pedido');
  await page.getByRole('button', { name: /^Repetir pedido.*1 Caña/ }).click();
  await expect(page).toHaveURL(/#\/mesa\//, { timeout: 15_000 });
  await expect(page.getByRole('button', { name: /^Mandar/ })).toBeVisible({ timeout: 15_000 });
  await foto('06-repetido-en-la-mesa');
});
