import { expect, test } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';
import { LA_PUERTA, verLasMesas } from './la-puerta-del-tpv.ts';

/**
 * **«Añadir bebida»** en Ajustes del TPV › Productos › Bebidas (0190, la parte 3; antes «Monta tus
 * bebidas», 0114): la misma pantalla que Carta › Bebidas en Estook, con una cuenta nueva que tiene sus
 * bebidas en el almacén:
 *
 *   · Del almacén: la caña del barril, con su precio
 *   · Combinado: el ron, con la dosis de la casa y el «¿Con qué?» con la Coca-Cola
 *   · **la hoja de la copa** (0199, parte 2): su dosis y sus refrescos, sin lo de un plato cualquiera
 *   · **en Secciones**, las de bebidas llevan a «Bebidas», y su lápiz vuelve a la sección
 *   · y pedirlas: la caña de un toque; **el ron con Coca-Cola en dos**, y en la mesa sale la copa
 *     de «bebidas sin servir»
 */
const TPV = 'http://localhost:5178/';

test('añadir bebida: la caña del almacén y un combinado, y pedirlas', async ({
  page,
  request,
}, info) => {
  test.slow();
  const enElOrdenador = info.project.name === 'escritorio';
  await cuentaNueva(page, request, `bebidas-${unico(info)}@correo-de-prueba.com`, 'Bar Bebidas');
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';

  // ── El almacén, por la API: lo que se prueba aquí es montarlo en el TPV ──
  // «crear_categoria» devuelve la familia si ya la tiene el local sembrado.
  const familia = async (nombre: string) =>
    (
      await ejecutarEnLaApi<{ categoriaId: string }>(request, token, 'crear_categoria', {
        nombre,
      })
    ).categoriaId;
  for (const [nombre, categoria, unidad, factor] of [
    ['Cerveza de barril', 'Bebidas con alcohol', 'ml', 30000],
    ['Ron Havana 7', 'Bebidas con alcohol', 'ml', 700],
    ['Coca-Cola', 'Bebidas sin alcohol', 'ud', 24],
  ] as const) {
    await ejecutarEnLaApi(request, token, 'crear_producto', {
      nombre,
      formato: 'Caja',
      factor,
      unidad_de_uso: unidad,
      precio_centimos: 3000,
      categoria_id: await familia(categoria),
    });
  }

  const yo = await consultarEnLaApi<{ local: { id: string } }>(request, token, 'quien_soy');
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
  await ejecutarEnLaApi(request, enLaCaja, 'montar_la_botonera', { camino: 'de_cero' });
  const { zonaId } = await ejecutarEnLaApi<{ zonaId: string }>(
    request,
    enLaCaja,
    'crear_zona_de_sala',
    { nombre: 'Salón' },
  );
  await ejecutarEnLaApi(request, enLaCaja, 'crear_mesa', { zona_id: zonaId, x: 60, y: 60 });

  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, llave);
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await page.keyboard.type(pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click();
  await page.evaluate(() => {
    window.location.hash = '/ajustes/productos';
  });
  await page.getByRole('button', { name: 'Bebidas', exact: true }).click({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Dosis de las copas · 50 ml' })).toBeVisible({
    timeout: 15_000,
  });

  // ── Del almacén: la caña del barril ──
  await page.getByRole('button', { name: 'Añadir bebida' }).first().click();
  const hoja = page.getByRole('dialog');
  await hoja.getByRole('button', { name: /^Del almacén/ }).click({ timeout: 15_000 });
  await hoja.getByRole('button', { name: /^Cerveza de barril/ }).click();
  await expect(hoja.getByRole('button', { name: 'Caña · 200 ml' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await hoja.getByLabel('Precio en sala').fill('1,80');
  await hoja.getByRole('button', { name: 'Guardar bebida' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByText('Caña', { exact: true }).first()).toBeVisible();

  // ── Combinado: el ron, con la dosis de la casa y el «¿Con qué?» ──
  await page.getByRole('button', { name: 'Añadir bebida' }).first().click();
  await hoja.getByRole('button', { name: /^Combinado/ }).click({ timeout: 15_000 });
  await hoja.getByRole('button', { name: /^Ron Havana 7/ }).click();
  await hoja.getByLabel('Precio en sala').fill('8');
  await expect(hoja.getByRole('button', { name: 'Coca-Cola' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await hoja.getByRole('button', { name: 'Guardar bebida' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 15_000 });

  // ── La hoja de la copa (0199, parte 2): su precio, su dosis y sus refrescos ──
  await page.getByRole('button', { name: /^Ron Havana 7/ }).click();
  const copa = page.getByRole('dialog', { name: 'Ron Havana 7' });
  await expect(copa.getByRole('region', { name: 'Sus refrescos' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(copa.getByText('Se vende a peso')).toHaveCount(0);
  await expect(copa.getByRole('button', { name: 'Coca-Cola' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await copa.getByRole('radio', { name: 'Otra' }).click();
  await copa.getByLabel('Mililitros').fill('40');
  await expect(copa.getByText(/el almacén baja 40 ml de Ron Havana 7/)).toBeVisible();
  await copa.getByRole('button', { name: 'Solo, con hielo' }).click();
  await copa.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 15_000 });
  await page.getByRole('button', { name: /^Ron Havana 7/ }).click();
  await expect(copa.getByLabel('Mililitros')).toHaveValue('40', { timeout: 15_000 });
  await expect(copa.getByRole('button', { name: 'Solo, con hielo' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await copa.getByRole('button', { name: 'Listo' }).click();

  // ── En Secciones: la de cervezas lleva a «Bebidas», y su lápiz, a la sección ──
  await page.evaluate(() => {
    window.location.hash = '/ajustes/productos';
  });
  await page
    .getByRole('button', { name: 'Cervezas: 1 producto · en Bebidas' })
    .click({ timeout: 15_000 });
  await expect(page).toHaveURL(/#\/ajustes\/productos\/bebidas\/.+/);
  await expect(page.getByRole('button', { name: 'Cervezas', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Cambiar el tipo Cervezas' }).click();
  await expect(page.getByRole('region', { name: 'Sección Cervezas' })).toBeVisible();

  // ── Pedirlas ──
  await page.evaluate(() => {
    window.location.hash = '/';
  });
  await verLasMesas(page);
  await page.getByRole('button', { name: /^Mesa 1: Libre/ }).click({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await page.getByRole('button', { name: /^Por pases/ }).click();
  await page.getByRole('button', { name: 'Cervezas', exact: true }).click({ timeout: 15_000 });
  await page.getByRole('button', { name: /^Caña, 1,80 €/ }).click();
  await page.getByRole('button', { name: 'Copas y cócteles', exact: true }).click();
  await page.getByRole('button', { name: /^Ron Havana 7, 8,00 €/ }).click();
  await page
    .getByRole('dialog', { name: 'Ron Havana 7' })
    .getByRole('radio', { name: 'Coca-Cola' })
    .click();
  await expect(page.getByRole('dialog', { name: 'Ron Havana 7' })).toHaveCount(0);
  if (!enElOrdenador) await page.getByRole('button', { name: /^Ver el pedido/ }).click();
  await expect(page.locator('text="Coca-Cola" >> visible=true').first()).toBeVisible();
  if (!enElOrdenador) await page.getByRole('button', { name: 'Cerrar' }).first().click();
  await page.getByRole('button', { name: /^Mandar \d/ }).click();
  await expect(page.getByRole('status')).toHaveText('Mandado: a la barra 2', { timeout: 15_000 });

  // ── En la mesa, la copa pequeña: quedan bebidas por servir (0199, punto 3) ──
  await page.evaluate(() => {
    window.location.hash = '/';
  });
  await verLasMesas(page);
  await expect(page.getByRole('button', { name: /^Mesa 1: .*bebidas sin servir/ })).toBeVisible({
    timeout: 15_000,
  });
});
