import { expect, test } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { unico } from './cuenta-nueva.ts';
import { boton, configurar, mirar, teclear, unLocalPropio } from './el-appcc.ts';
import { API, APP, ejecutarEnLaApi, irA } from './en-la-app.ts';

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
  const elFondo = page
    .getByRole('button', { name: /fondo de pescado/i })
    .filter({ visible: true })
    .first();
  await expect(elFondo).toBeVisible();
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
