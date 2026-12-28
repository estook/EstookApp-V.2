import { expect, test } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { unico } from './cuenta-nueva.ts';
import { boton, configurar, mirar, teclear, unLocalPropio } from './el-appcc.ts';
import { API, APP, CLAVE_PROPIA, consultarEnLaApi, ejecutarEnLaApi, irA } from './en-la-app.ts';
import { LA_PUERTA } from './la-puerta-del-tpv.ts';

/**
 * El APPCC, la cocina (0236, entrega 2; 0238), con la pantalla delante: enfriar y etiquetar, el aceite, los
 * alérgenos revisados y la tablet de la pared, donde no hay sesión de nadie y cada uno toca su cara.
 */

test('se enfría, se etiqueta y se mira el aceite, y queda en el historial', async ({
  page,
  request,
}, info) => {
  test.slow();
  await unLocalPropio(page, request, unico(info), 'gestion');
  await irA(page, 'servicio/appcc/hoy');
  await configurar(page, { friendo: true });

  // Enfriar: qué es, y a contar.
  await boton(page, 'Apuntar').click();
  await mirar(page, '17-apuntar');
  await page.getByRole('button', { name: /^Enfriar/ }).click();
  await page.getByLabel('Buscar o escribir qué es').fill('Fondo de pescado');
  await page.getByRole('radio', { name: /^Fondo de pescado/ }).click();
  await mirar(page, '04-1-empezar');
  await boton(page, 'Empezar a contar').click();
  // En el ordenador es una fila que se toca; en el móvil, su tarjeta con «Ya está frío».
  await expect(
    page
      .getByText(/^Fondo de pescado/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  const elFondo = page
    .getByRole('button', { name: /fondo de pescado|^Ya está frío$/i })
    .filter({ visible: true })
    .first();
  await mirar(page, '04-2-en-marcha');

  // A 40 °C todavía no está; a 8, sí, y se etiqueta.
  await elFondo.click();
  await teclear(page, '40');
  await expect(page.getByText(/^Todavía no\. Le quedan/)).toBeVisible();
  await mirar(page, '04-3-todavia-no');
  await boton(page, 'Borrar').click();
  await boton(page, 'Borrar').click();
  await teclear(page, '8');
  await boton(page, 'Guardar y etiquetar').click();
  await expect(page.getByRole('heading', { name: 'Etiqueta', exact: true })).toBeVisible();
  await page.getByRole('radio', { name: '3 días' }).click();
  await page.getByRole('checkbox', { name: 'Pescado', exact: true }).click();
  await boton(page, 'Una pegatina más').click();
  await mirar(page, '05-1-etiqueta');
  // Sin impresora, se enseña para copiarla.
  await boton(page, 'Guardar y ver').click();
  await expect(page.getByRole('article', { name: 'Etiqueta de Fondo de pescado' })).toBeVisible();
  await mirar(page, '05-2-copiarla');
  await boton(page, 'Listo').click();
  await expect(page.getByText('1 etiqueta').filter({ visible: true }).first()).toBeVisible();

  // El aceite: con la tira por encima de 25 hay que cambiarlo.
  await page
    .getByRole('button', { name: /^Freidora/ })
    .filter({ visible: true })
    .first()
    .click();
  await page.getByRole('radio', { name: /tira/i }).click();
  await page.getByLabel('Lo que marca la tira, en tanto por ciento').fill('27');
  await mirar(page, '04-4-aceite');
  await boton(page, 'Guardar').click();
  await expect(page.getByText(/^Está al 27 %: hay que cambiarlo/)).toBeVisible();
  await boton(page, 'Guardar').click();
  await expect(page.getByText('Cambiado hoy').filter({ visible: true }).first()).toBeVisible();
  await mirar(page, '17-hoy-con-la-cocina');

  await page.getByRole('tab', { name: 'Historial' }).click();
  await expect(page.getByText(/^Medido: 27 % de compuestos polares|Aceite/).first()).toBeVisible();
  await expect(page.getByText('Enfriar fondo de pescado').first()).toBeVisible();
  await page.getByRole('button', { name: /^1 etiqueta/ }).click();
  await expect(page.getByText(/^Elaborado · hasta el/)).toBeVisible();
  await mirar(page, '11-historial-de-la-cocina');
  // Cada una se abre entera, para copiarla otra vez o sacarla en una hoja.
  await page.getByRole('button', { name: /^Fondo de pescado Elaborado/ }).click();
  await expect(page.getByRole('article', { name: 'Etiqueta de Fondo de pescado' })).toBeVisible();
  await expect(page.getByText('O en una hoja de pegatinas A4')).toBeVisible();
  await mirar(page, '11-1-la-etiqueta');
});

test('los alérgenos los revisa quien lleva el APPCC, con sus trazas', async ({
  page,
  request,
}, info) => {
  test.slow();
  const token = await unLocalPropio(page, request, unico(info), 'pro');
  await irA(page, 'servicio/appcc/hoy');
  await configurar(page);
  await page.getByRole('tab', { name: 'Alérgenos' }).click();
  await expect(page.getByRole('heading', { name: 'Aún no hay platos' })).toBeVisible();
  await mirar(page, '08-0-sin-platos');
  const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
    request,
    token,
    'crear_seccion',
    { nombre: 'Entrantes' },
  );
  const { creados } = await ejecutarEnLaApi<{ creados: { platoId: string }[] }>(
    request,
    token,
    'crear_platos',
    {
      seccion_id: seccionId,
      platos: [
        { nombre: 'Croquetas de jamón', precio_centimos: 900 },
        { nombre: 'Mejillones al vapor', precio_centimos: 1100 },
      ],
    },
  );
  const lleva = (cual: number, version: number, alergenos: readonly string[]) =>
    ejecutarEnLaApi(request, token, 'cambiar_plato', {
      plato_id: creados[cual]?.platoId,
      version,
      alergenos,
    });
  await lleva(0, 1, ['gluten', 'huevos', 'lacteos']);
  await lleva(1, 1, ['moluscos']);
  await recargarSinQueSeCaiga(page);
  await expect(page.getByText('2 platos por revisar')).toBeVisible();
  await mirar(page, '08-1-por-revisar');
  await boton(page, 'Revisar los 2').click();
  await expect(page.getByRole('heading', { name: 'Croquetas de jamón' }).last()).toBeVisible();
  await page.getByRole('checkbox', { name: 'Pescado', exact: true }).click();
  await mirar(page, '08-2-revisar');
  await boton(page, 'Es correcto, siguiente').click();
  await boton(page, 'Es correcto').click();
  await expect(page.getByText('2 platos al día')).toBeVisible();
  await mirar(page, '08-3-al-dia');

  // Cambia la ficha de un plato: vuelve a pedir que se mire.
  await lleva(1, 2, ['moluscos', 'sulfitos']);
  await recargarSinQueSeCaiga(page);
  await expect(page.getByText('Mejillones al vapor: falta revisarlo')).toBeVisible();
  await mirar(page, '08-4-ha-cambiado');

  // Desde aquí también se apunta: va a Hoy, que es donde queda.
  await boton(page, 'Apuntar').click();
  await page.getByRole('button', { name: /^Enfriar/ }).click();
  await expect(page.getByLabel('Buscar o escribir qué es')).toBeVisible();
});

test('la tablet de la pared: sin sesión, con las caras, y también sin internet', async ({
  page,
  request,
}, info) => {
  test.slow();
  await unLocalPropio(page, request, unico(info), 'gestion');
  await irA(page, 'servicio/appcc/hoy');
  await configurar(page, { friendo: true, completo: true });
  await boton(page, 'Apuntar').click();
  await page.getByRole('button', { name: /^Tablet de cocina/ }).click();
  await mirar(page, '18-0-ponerla');
  await boton(page, 'Usar esta tablet').click();

  // El día, en tres columnas, y en la tablet no queda la sesión de nadie.
  await expect(page).toHaveURL(/tablet-de-cocina/, { timeout: 20_000 });
  await page.waitForFunction(() => window.localStorage.getItem('estook.sesion') === null);
  await expect(page.getByRole('heading', { name: 'APPCC', exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole('heading', { name: 'Apertura' })).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem('estook.sesion'))).toBeNull();
  await mirar(page, '18-1-el-dia');

  // Las neveras: la cara, y un número por nevera.
  await page.getByRole('button', { name: /^Cocina/ }).click();
  await expect(page.getByRole('heading', { name: '¿Quién abre la cocina?' })).toBeVisible();
  await mirar(page, '02-1-quien');
  const alguien = page.getByRole('main').getByRole('button').first();
  await alguien.click();
  await expect(page.getByRole('heading', { name: 'Temperaturas' })).toBeVisible();
  await teclear(page, '3');
  await expect(page.getByText('Bien', { exact: true })).toBeVisible();
  await mirar(page, '02-2-un-numero');
  await boton(page, 'Siguiente').click();
  await teclear(page, '9');
  await expect(page.getByText('Alta', { exact: true })).toBeVisible();
  await mirar(page, '02-3-alta');
  await boton(page, 'Borrar').click();
  await teclear(page, '18');
  await boton(page, 'Guardar').click();
  // Quien mira las neveras echa el vistazo de paso.
  await boton(page, 'Todo bien').click();
  await expect(page.getByRole('heading', { name: 'Apertura' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Limpieza y plagas/ })).toHaveCount(0);

  // Sin internet se sigue: la limpieza, y sube sola al volver.
  await page.context().setOffline(true);
  await page.getByRole('button', { name: /^Limpieza/ }).click();
  await alguien.click();
  await mirar(page, '07-1-la-limpieza');
  await page
    .getByRole('button', { name: /, hecho$/ })
    .first()
    .click();
  await expect(page.getByText('Por subir').first()).toBeVisible();
  await mirar(page, '07-2-sin-internet');
  await boton(page, 'Atrás').click();
  await page.context().setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByText(/^Sin internet/)).toHaveCount(0, { timeout: 45_000 });
  // En Estook, y no solo en su pantalla: se pregunta con la llave de la tablet.
  const llave = await page.evaluate(() => window.localStorage.getItem('estook.tablet-del-appcc'));
  const enEstook = async () => {
    const respuesta = await request.post(`${API}/v1/comandos/la_tablet_del_appcc`, {
      headers: { 'x-idempotencia': crypto.randomUUID() },
      data: { llave },
    });
    const { datos } = (await respuesta.json()) as {
      datos: { hoy: { tareas: { tipo: string; hizo: unknown }[] } };
    };
    return datos.hoy.tareas.filter((t) => t.tipo === 'limpieza' && t.hizo !== null).length;
  };
  await expect.poll(enEstook, { timeout: 20_000 }).toBe(1);

  await boton(page, 'Apuntar').click();
  await mirar(page, '18-2-apuntar');
  await boton(page, 'Atrás').click();

  // Al recargar sigue puesta: es de la pared, no de una pestaña.
  await abrirSinQueSeCaiga(page, `${APP}#/tablet-de-cocina`);
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('heading', { name: 'Apertura' })).toBeVisible({ timeout: 20_000 });
});

/** El programa de la caja, de mentira: encuentra una de pegatinas y la prueba sale. */
function laCajaConUnaDePegatinas() {
  (window as unknown as Record<string, unknown>)['estookCaja'] = {
    version: '1.18.0',
    conectar: () => undefined,
    desconectar: () => undefined,
    buscarImpresoras: () =>
      Promise.resolve([
        {
          direccion: 'Brother QL-820NWB',
          modelo: 'Brother QL-820NWB',
          yaDadaDeAlta: null,
          camino: 'windows',
          idioma: 'brother_ql',
          clase: 'impresora',
        },
      ]),
    imprimirDirecto: () => Promise.resolve({ salio: true, porque: null }),
    imprimirCon: () => Promise.resolve({ salio: true, porque: null }),
    probarLasLetras: () => Promise.resolve({ salio: true, porque: null }),
    comoVa: () => Promise.resolve({ conectada: true, porSalir: 0, porCable: null }),
    arrancaConWindows: () => Promise.resolve(false),
    ponerArrancaConWindows: () => Promise.resolve(),
  };
}

test('con Estook TPV: la impresora de pegatinas, y el APPCC en la pantalla de cocina', async ({
  page,
  browser,
  request,
}, info) => {
  test.slow();
  const TPV = 'http://localhost:5178/';
  const cual = unico(info);
  const token = await unLocalPropio(page, request, cual, 'pro');
  await irA(page, 'servicio/appcc/hoy');
  await configurar(page);
  const sinSesion = async <T>(nombre: string, data: unknown) => {
    const respuesta = await request.post(`${API}/v1/comandos/${nombre}`, {
      headers: { 'x-idempotencia': crypto.randomUUID() },
      data,
    });
    expect(respuesta.status(), await respuesta.text()).toBe(200);
    return ((await respuesta.json()) as { datos: T }).datos;
  };
  const yo = await consultarEnLaApi<{ local: { id: string } }>(request, token, 'quien_soy');
  // Con otra sesión: la que vincula una caja se cierra, para que no se quede en ella.
  const paraLaCaja = await sinSesion<{ token: string }>('entrar', {
    correo: `appcc-${cual}@ejemplo.estook.com`,
    contrasena: CLAVE_PROPIA,
  });
  const caja = await ejecutarEnLaApi<{ llave: string; tuPinNuevo: string }>(
    request,
    paraLaCaja.token,
    'vincular_el_primer_aparato',
    { local_id: yo.local.id, funcion: 'caja', nombre: 'Caja 1', cajon_nuevo: 'Cajón 1' },
  );

  // ── La impresora, en Ajustes del TPV: el tamaño del rollo, una de prueba y lista ──
  const otro = await browser.newContext();
  const enLaCaja = await otro.newPage();
  await enLaCaja.addInitScript(laCajaConUnaDePegatinas);
  await abrirSinQueSeCaiga(enLaCaja, TPV);
  await enLaCaja.evaluate((llave) => {
    window.localStorage.setItem('estook.tpv.llave', llave);
  }, caja.llave);
  await abrirSinQueSeCaiga(enLaCaja, TPV);
  await expect(enLaCaja.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await enLaCaja.keyboard.type(caja.tuPinNuevo);
  await enLaCaja.getByRole('button', { name: 'Entrar sin fichar' }).click({ timeout: 15_000 });
  await expect(enLaCaja.getByRole('button', { name: 'La sala', exact: true })).toBeVisible();
  await enLaCaja.evaluate(() => {
    window.location.hash = '/ajustes/impresoras';
  });
  await enLaCaja.getByRole('button', { name: 'Añadir', exact: true }).click();
  const alta = enLaCaja.getByRole('dialog', { name: 'Añadir una impresora o un cajón' });
  await alta.getByRole('button', { name: 'Añadir', exact: true }).click();
  await expect(alta.getByRole('heading', { name: 'Impresora de pegatinas' })).toBeVisible();
  await expect(alta.getByRole('button', { name: '62 × 40 mm' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await mirar(enLaCaja, '05-3-la-impresora');
  await alta.getByRole('button', { name: 'Imprimir una de prueba' }).click();
  await alta.getByRole('button', { name: 'Sí, usarla' }).click();
  await expect(alta.getByRole('heading', { name: 'Impresora de pegatinas, lista' })).toBeVisible();
  await alta.getByRole('button', { name: 'Listo', exact: true }).click();
  await expect(enLaCaja.getByText('Pegatinas').first()).toBeVisible();
  await mirar(enLaCaja, '05-4-las-impresoras');

  // ── La etiqueta sale por ella, y si se atasca, otra igual sin apuntarla dos veces ──
  await recargarSinQueSeCaiga(page);
  await boton(page, 'Apuntar').click();
  await page.getByRole('button', { name: /^Etiqueta/ }).click();
  await page.getByLabel('Buscar o escribir qué es').fill('Salsa brava');
  await page.getByRole('radio', { name: /^Salsa brava/ }).click();
  await page.getByRole('radio', { name: '3 días' }).click();
  await boton(page, 'Imprimir 1').click();
  await expect(page.getByRole('heading', { name: 'Sale una pegatina' })).toBeVisible();
  await mirar(page, '05-5-sale-una');
  await boton(page, 'Imprimir otra igual').click();
  await expect(boton(page, 'Ha salido otra · 1')).toBeVisible();
  await boton(page, 'Listo').click();
  await expect(page.getByText('1 etiqueta').filter({ visible: true }).first()).toBeVisible();

  // ── Y en la pantalla de cocina, el botón «APPCC», sin salir de las comandas ──
  const dentro = await sinSesion<{ turno: string }>('entrar_con_pin', {
    llave: caja.llave,
    pin: caja.tuPinNuevo,
  });
  const { codigo } = await ejecutarEnLaApi<{ codigo: string }>(
    request,
    `tpv.${dentro.turno}.${caja.llave}`,
    'sacar_codigo_para_vincular',
    { funcion: 'cocina', nombre: 'Cocina' },
  );
  const pantalla = await sinSesion<{ llave: string }>('vincular_con_codigo', { codigo });
  const enLaCocina = await (await browser.newContext()).newPage();
  await abrirSinQueSeCaiga(enLaCocina, TPV);
  await enLaCocina.evaluate((llave) => {
    window.localStorage.setItem('estook.tpv.llave', llave);
  }, pantalla.llave);
  await abrirSinQueSeCaiga(enLaCocina, TPV);
  await expect(enLaCocina.getByText('Nada que sacar')).toBeVisible({ timeout: 15_000 });
  await boton(enLaCocina, 'APPCC').click();
  await expect(enLaCocina.getByRole('heading', { name: 'Apertura' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(enLaCocina.getByText('1 impresa').or(enLaCocina.getByText('1 hoy'))).toBeVisible();
  await mirar(enLaCocina, '18-3-en-el-tpv');
  await boton(enLaCocina, 'Volver a las comandas').click();
  await expect(enLaCocina.getByText('Nada que sacar')).toBeVisible();
});
