import { createHmac, randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, APP, consultarEnLaApi, ejecutarEnLaApi, escribirLaContrasena } from './en-la-app.ts';
import { codigoAhora } from './entrar-en-el-admin.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
} from '../../base-de-datos/semillas/claves-de-ejemplo.ts';
import { SECRETO_DE_UBER_DE_MENTIRA } from '../../servidor/infraestructura/uber-de-mentira.ts';
import {
  CLAVE_DE_GLOVO_DE_MENTIRA,
  unPedidoDeGlovo,
} from '../../servidor/infraestructura/glovo-de-mentira.ts';

/**
 * **Lo vendido por las plataformas** (M29 · 2 · 3, decisión 0193; maqueta aprobada el 18-dic), con una
 * cuenta nueva de la casa, su caja de Estook TPV y el Uber y el Glovo de mentira de la API de pruebas:
 *
 *   · en la caja, dos cobros (tarjeta y efectivo); por Uber Eats, dos pedidos recogidos y uno que
 *     Uber cancela; por Glovo, uno que sale. La comisión de Uber, el 30 % y 0,40 € de envase
 *   · **Servicio › Cierres de caja**: la caja de hoy, abierta, y lo vendido por canal; el día, con lo vendido
 *     (la caja más las plataformas), el cuadre de la caja **sin las plataformas**, lo que se llevan
 *     como gasto con el enlace a Ajustes, y los pedidos con el cancelado
 *   · **Negocio › Ventas**: lo facturado, «Cómo se vendió» por canal y los gastos de las plataformas
 *   · **nada se sale de su sitio** a 1.440, 1.280, 1.024, 768 y 390 px
 *
 * Que las cuentas cuadren lo miran `uber-eats.prueba.ts` y `glovo.prueba.ts`; aquí, que las pantallas
 * lo enseñan. Con CAPTURAS_DE_LO_VENDIDO=1 deja una foto de cada una en cada ancho.
 */
const TPV = 'http://localhost:5178/';
const ANCHOS = [1440, 1280, 1024, 768, 390] as const;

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

/** Un pedido de Uber Eats que «entra» (o que Uber cancela): el aviso, firmado como Uber. */
async function avisoDeUber(request: APIRequestContext, tipo: string, pedido: string) {
  const cuerpo = JSON.stringify({
    event_id: randomUUID(),
    event_type: tipo,
    event_time: Date.now(),
    meta: { resource_id: pedido, status: 'pos' },
  });
  const firma = createHmac('sha256', SECRETO_DE_UBER_DE_MENTIRA).update(cuerpo).digest('hex');
  const respuesta = await request.post(`${API}/uber/aviso`, {
    headers: { 'content-type': 'application/json', 'x-uber-signature': firma },
    data: cuerpo,
  });
  expect(respuesta.status()).toBe(200);
}

/** «2026-12-12 21:52:00»: la hora como la manda Glovo, en la del local (aquí, UTC+1), dentro de `min`. */
function laHoraDeGlovo(min: number): string {
  const local = new Date(Date.now() + (min + 60) * 60_000);
  return local.toISOString().slice(0, 19).replace('T', ' ');
}

/** Lo que se sale de la pantalla a lo ancho: tiene que salir una lista vacía. */
function loQueSeSale(page: Page) {
  return page.evaluate(() => {
    const ancho = document.documentElement.clientWidth;
    return Array.from(document.querySelectorAll<HTMLElement>('.lo-vendido *, .syn *'))
      .filter((e) => {
        if (
          (e.closest('.tabla-ancha') !== null && e.closest('table') !== null) ||
          e.closest('.carril')
        )
          return false;
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.right > ancho + 1;
      })
      .map((e) => `${e.tagName}.${e.className}: ${e.textContent.slice(0, 40)}`);
  });
}

/** Un local nuevo de la casa, con su carta, su caja abierta, Uber Eats y Glovo conectados. */
async function unLocalQueVende(page: Page, request: APIRequestContext, info: TestInfo) {
  const correo = `vendido-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar Vendido');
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
    motivo: 'La prueba de lo vendido',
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
    ticket: 'T-LV',
    factura: 'F-LV',
    rectificativa: 'R-LV',
    otro_programa: false,
  });
  const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
    request,
    token,
    'crear_seccion',
    { nombre: 'Pizzas' },
  );
  const hechos = await ejecutarEnLaApi<{ creados: { platoId: string }[] }>(
    request,
    token,
    'crear_platos',
    { seccion_id: seccionId, platos: [{ nombre: 'Margarita', precio_centimos: 950 }] },
  );
  const margarita = hechos.creados[0]?.platoId ?? '';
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
  const turno = randomUUID();
  await ejecutarEnLaApi(request, enLaCaja, 'abrir_caja', {
    turno_id: turno,
    contado: { '5000': 2 },
  });

  // ── Uber Eats: conectar con su vuelta, y la comisión de Ajustes ──
  const { direccion } = await ejecutarEnLaApi<{ direccion: string }>(
    request,
    enLaCaja,
    'empezar_a_conectar_uber',
    { volver_a: `${TPV}#/ajustes/integraciones` },
  );
  await request.get(direccion, { maxRedirects: 0 });
  const integraciones = await consultarEnLaApi<{
    uber: { conexion: { tiendas: { id: string }[] } | null };
  }>(request, enLaCaja, 'las_integraciones');
  const tienda = integraciones.uber.conexion?.tiendas.at(-1)?.id ?? '';
  await ejecutarEnLaApi(request, enLaCaja, 'conectar_la_tienda_de_uber', { tienda_id: tienda });
  await ejecutarEnLaApi(request, enLaCaja, 'configurar_canal', {
    canal: 'uber_eats',
    activo: true,
    comision_porcentaje: 30,
    envase_centimos: 40,
  });
  const { codigo: deGlovo } = await ejecutarEnLaApi<{ codigo: string }>(
    request,
    enLaCaja,
    'conectar_glovo',
    {},
  );

  // Vincular cierra la sesión de la web: se vuelve a entrar, con la contraseña de la cuenta nueva.
  await abrirSinQueSeCaiga(page, APP);
  await escribirLaContrasena(page, correo, 'Una frase que recuerdo, 1');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    /Buen(?:os|as) (?:días|tardes|noches)/,
    { timeout: 20_000 },
  );

  return { localId: yo.local.id, enLaCaja, margarita, turno, deGlovo };
}

test('lo vendido: la caja, Uber Eats y Glovo en Cierres de caja y en Ventas, en todos los anchos', async ({
  page,
  request,
}, info) => {
  test.skip(info.project.name !== 'escritorio', 'Los anchos los pone la prueba');
  test.setTimeout(240_000);
  const fotos = process.env['CAPTURAS_DE_LO_VENDIDO'] !== undefined;
  const { localId, enLaCaja, margarita, turno, deGlovo } = await unLocalQueVende(
    page,
    request,
    info,
  );

  // ── En la caja: 19,00 € con tarjeta y 9,50 € en efectivo ──
  for (const [cuantas, forma] of [
    [2, 'tarjeta'],
    [1, 'efectivo'],
  ] as const) {
    const cuenta = randomUUID();
    await ejecutarEnLaApi(request, enLaCaja, 'abrir_mesa', {
      cuenta_id: cuenta,
      tipo: 'barra',
      por_pases: false,
      nombre: 'Barra',
    });
    await ejecutarEnLaApi(request, enLaCaja, 'mandar_a_cocina', {
      cuenta_id: cuenta,
      platos: Array.from({ length: cuantas }, () => ({
        id: randomUUID(),
        plato_id: margarita,
        pase: 1,
      })),
    });
    await ejecutarEnLaApi(request, enLaCaja, 'cobrar', {
      cobro_id: randomUUID(),
      cuenta_id: cuenta,
      que: 'toda',
      importe: 950 * cuantas,
      pagos: [{ forma, importe: 950 * cuantas }],
    });
  }

  // ── Uber Eats: dos recogidos y uno que Uber cancela ──
  const deUber: string[] = [];
  for (let i = 0; i < 3; i += 1) {
    const pedido = `pedido-${localId}-${randomUUID()}`;
    await avisoDeUber(request, 'orders.notification', pedido);
    const { cuentaId } = await ejecutarEnLaApi<{ cuentaId: string }>(
      request,
      enLaCaja,
      'aceptar_pedido_de_uber',
      { pedido_id: pedido },
    );
    deUber.push(pedido);
    if (i < 2) {
      await ejecutarEnLaApi(request, enLaCaja, 'listo_para_llevar', { cuenta_id: cuentaId });
      await ejecutarEnLaApi(request, enLaCaja, 'recogido_por_uber', { cuenta_id: cuentaId });
    } else {
      await avisoDeUber(request, 'orders.failure', pedido);
    }
  }

  // ── Glovo: uno que sale ──
  const id = String(Date.now()) + String(Math.floor(Math.random() * 1000)).padStart(3, '0');
  const glovo = await request.post(`${API}/glovo/pedido`, {
    headers: { 'content-type': 'application/json', authorization: CLAVE_DE_GLOVO_DE_MENTIRA },
    data: JSON.stringify(
      unPedidoDeGlovo(id, deGlovo, {
        utc_offset_minutes: '60',
        estimated_pickup_time: laHoraDeGlovo(20),
        preparation_time_adjustments: {
          min_preparation_time: laHoraDeGlovo(10),
          max_preparation_time: laHoraDeGlovo(40),
        },
      }),
    ),
  });
  expect(glovo.status()).toBe(200);
  const { cuentaId: deLaCuentaDeGlovo } = await ejecutarEnLaApi<{ cuentaId: string }>(
    request,
    enLaCaja,
    'aceptar_pedido_de_glovo',
    { pedido_id: id },
  );
  await ejecutarEnLaApi(request, enLaCaja, 'listo_para_llevar', { cuenta_id: deLaCuentaDeGlovo });
  await ejecutarEnLaApi(request, enLaCaja, 'salio_el_pedido_de_glovo', {
    cuenta_id: deLaCuentaDeGlovo,
  });

  // Sin animaciones: las barras crecen al entrar, y una foto a medias engaña.
  await page.emulateMedia({ reducedMotion: 'reduce' });

  // ── Servicio › Cierres de caja, con la caja abierta ──
  await abrirSinQueSeCaiga(page, `${APP}#/servicio/cierres`);
  const enVivo = page.getByRole('region', { name: 'La caja de hoy' });
  await expect(enVivo).toContainText('Caja de hoy, abierta', { timeout: 20_000 });
  await expect(enVivo).toContainText('vendido hasta ahora');
  await expect(enVivo).toContainText('109,50 €');
  await expect(enVivo).toContainText('en el cajón, con 100,00 € de fondo');
  const deHoy = page.locator('section[aria-live=polite]');
  await expect(deHoy).toContainText(/Sala y barra.*28,50 €/s);
  await expect(deHoy).toContainText(/Uber Eats.*49,00 €/s);
  await expect(deHoy).toContainText('Glovo');
  for (const ancho of ANCHOS) {
    await page.setViewportSize({ width: ancho, height: 900 });
    expect(await loQueSeSale(page), `la lista a ${String(ancho)} px`).toEqual([]);
    if (fotos) {
      await page.screenshot({
        path: info.outputPath(`1-cierres-${String(ancho)}.png`),
        fullPage: true,
      });
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 });

  // ── Se cierra la caja, cuadrada: 100 € de fondo y 9,50 € cobrados en efectivo ──
  await ejecutarEnLaApi(request, enLaCaja, 'cerrar_caja', {
    turno_id: turno,
    contado: { '5000': 2, '500': 1, '200': 2, '50': 1 },
    datafono: null,
    para_manana: 10000,
  });
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('button', { name: /, cuadra$/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /^Ver el \S+ entero$/ }).click();

  // ── El día: lo vendido, el cuadre sin las plataformas, los gastos y los pedidos ──
  const vendido = page.locator('.kpi.destacado');
  await expect(vendido).toContainText('Vendido', { timeout: 20_000 });
  await expect(page.locator('.origen')).toContainText('Caja');
  await expect(page.locator('.origen')).toContainText('2 pedidos · pedido medio 24,50 €');
  await expect(page.locator('.origen')).toContainText('1 cancelado, que no cuenta');
  await expect(page.getByText('Lo de Uber Eats y Glovo lo cobran ellas')).toBeVisible();
  const cuadre = page.locator('section.tarjeta').filter({ hasText: /^El cuadre de la caja/ });
  await expect(cuadre).toContainText('Debería haber');
  await expect(cuadre).toContainText('109,50 €');
  const gastos = page.locator('section.tarjeta').filter({ hasText: /^Gastos de las plataformas/ });
  // El 30 % de 49,00 € y dos envases de 0,40 €.
  await expect(gastos).toContainText('14,70 €');
  await expect(gastos).toContainText('0,80 €');
  await expect(gastos.getByRole('link', { name: 'Ajustes' })).toHaveAttribute(
    'href',
    /#\/ajustes\/integraciones$/,
  );
  const pedidos = page.locator('table.pedidos');
  await expect(pedidos.locator('tbody tr.cancelado')).toHaveCount(1);
  await expect(pedidos).toContainText('Total del día · 3 pedidos');
  for (const ancho of ANCHOS) {
    await page.setViewportSize({ width: ancho, height: 900 });
    expect(await loQueSeSale(page), `el día a ${String(ancho)} px`).toEqual([]);
    if (fotos) {
      await page.screenshot({
        path: info.outputPath(`2-el-dia-${String(ancho)}.png`),
        fullPage: true,
      });
    }
  }
  // En el móvil, lo largo se pliega.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('details.plegado')).toHaveCount(2);
  await page.setViewportSize({ width: 1280, height: 900 });

  // ── Negocio › Dinero › Ventas: por dónde entra (0242) ──
  await abrirSinQueSeCaiga(page, `${APP}#/negocio/dinero/ventas?periodo=dia`);
  const porDonde = page.getByRole('region', { name: 'Por dónde entra' });
  await expect(porDonde).toContainText('Uber Eats', { timeout: 20_000 });
  await expect(porDonde).toContainText('Glovo');
  await expect(porDonde).toContainText('de lo vendido');
  for (const ancho of ANCHOS) {
    await page.setViewportSize({ width: ancho, height: 900 });
    expect(await loQueSeSale(page), `Ventas a ${String(ancho)} px`).toEqual([]);
    if (fotos) {
      await page.screenshot({
        path: info.outputPath(`3-ventas-${String(ancho)}.png`),
        fullPage: true,
      });
    }
  }
  expect(deUber).toHaveLength(3);
  await loDemasDeNegocio(page, info, fotos);
});

/** Negocio › Resumen, Dinero y Platos (0242), con lo que se acaba de vender. */
async function loDemasDeNegocio(page: Page, info: TestInfo, fotos: boolean): Promise<void> {
  const enTodosLosAnchos = async (nombre: string) => {
    for (const ancho of ANCHOS) {
      await page.setViewportSize({ width: ancho, height: 900 });
      // Al cambiar de ancho, el menú se pliega en un momento: se mira cuando ha terminado.
      await expect.poll(() => loQueSeSale(page), `${nombre} a ${String(ancho)} px`).toEqual([]);
      if (fotos) {
        await page.screenshot({
          path: info.outputPath(`4-${nombre}-${String(ancho)}.png`),
          fullPage: true,
        });
      }
    }
    await page.setViewportSize({ width: 1280, height: 900 });
  };

  // ── Resumen: a dónde va cada euro, y cada parte lleva a su línea en Dinero ──
  await abrirSinQueSeCaiga(page, `${APP}#/negocio/resumen?periodo=dia`);
  const loQueQueda = page.getByRole('region', { name: 'Lo que te queda' });
  await expect(loQueQueda).toContainText('los gastos fijos: no los has puesto', {
    timeout: 20_000,
  });
  await expect(page.getByRole('region', { name: 'Necesita atención' })).toBeVisible();
  await enTodosLosAnchos('resumen');

  // ── Lo que queda: una línea se abre y dice de qué se compone ──
  await abrirSinQueSeCaiga(page, `${APP}#/negocio/dinero/lo-que-queda?periodo=dia`);
  const cascada = page.getByRole('region', { name: 'De lo vendido a lo que queda' });
  await cascada.getByRole('button', { name: /^Uber Eats y Glovo/ }).click();
  await expect(cascada).toContainText('Comisión de Uber Eats');
  // Los gastos fijos: se ponen de una vez, y al volver siguen puestos.
  await cascada.getByRole('button', { name: 'Poner los gastos fijos' }).click();
  const fijos = page.getByRole('dialog', { name: 'Gastos fijos' });
  await fijos.getByLabel('Cuánto al mes, sin IVA, de Alquiler').fill('1.250');
  await fijos.getByRole('button', { name: 'Quitar Seguros' }).click();
  await fijos.getByLabel('Cuánto al mes, sin IVA, de Luz').fill('310,50');
  await fijos.getByRole('button', { name: 'Guardar' }).click();
  await expect(fijos).toHaveCount(0, { timeout: 15_000 });
  await cascada.getByRole('button', { name: /^Gastos fijos/ }).click();
  await expect(cascada).toContainText('Alquiler');
  await expect(cascada).toContainText(/1\.250\s€/);
  await enTodosLosAnchos('lo-que-queda');
  await cascada.getByRole('button', { name: 'Cambiar los gastos fijos' }).click();
  await expect(fijos.getByLabel('Cuánto al mes, sin IVA, de Luz')).toHaveValue('310,50');
  await fijos.getByRole('button', { name: 'Cancelar' }).click();

  // ── Cobros: uno a uno, y se busca ──
  await abrirSinQueSeCaiga(page, `${APP}#/negocio/dinero/cobros?periodo=dia`);
  const cobros = page.getByRole('list', { name: 'Los cobros' });
  await expect(cobros.getByRole('listitem')).toHaveCount(2, { timeout: 15_000 });
  await page.getByLabel('Buscar un cobro').fill('19,00');
  await expect(cobros.getByRole('listitem')).toHaveCount(1);
  await enTodosLosAnchos('cobros');

  // ── Platos: sin escandallo se dice, y su ficha se abre y se cierra ──
  await abrirSinQueSeCaiga(page, `${APP}#/negocio/platos?periodo=dia`);
  const platos = page.getByRole('region', { name: 'Todos los platos' });
  const margarita = platos.getByRole('row').filter({ hasText: 'Margarita' });
  await expect(margarita).toBeVisible({ timeout: 15_000 });
  await expect(platos).toContainText('sin escandallo: no se sabe lo que');
  await enTodosLosAnchos('platos');
  await margarita.click();
  const ficha = page.getByRole('dialog', { name: 'Margarita' });
  await expect(ficha).toContainText('Sin su escandallo no se sabe');
  await ficha.getByRole('button', { name: 'Cerrar' }).first().click();
  await expect(ficha).toHaveCount(0);
}
