import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import {
  abrirConTema,
  API,
  consultarEnLaApi,
  ejecutarEnLaApi,
  escribirLaContrasena,
  irA,
} from './en-la-app.ts';
import { LA_PUERTA, tocarEnElTpv } from './la-puerta-del-tpv.ts';

/**
 * **«¿Ya estaba hecho?»** (0199, apartado 27; maqueta aprobada el 22-dic), en la pantalla y con una cuenta
 * nueva:
 *
 *   · una camarera quita un plato en marcha: por qué, cuánto estaba hecho, y **el PIN del encargado, a la
 *     vista** (la hoja lo tapaba)
 *   · quien lleva el local anula la mesa: lo que salió viene encendido, y «Se fueron sin pagar» lo enciende todo
 *   · lo hecho sale en Almacén › Mermas, «Hecho y no cobrado»
 */
const TPV = 'http://localhost:5178/';

/** Nada se sale de la hoja, y todo se puede tocar con el dedo. */
async function nadaSeSale(page: Page, nombre: string) {
  const mal = await page.getByRole('dialog', { name: nombre }).evaluate((dialogo) => {
    const hoja = dialogo.querySelector('.cara-de-la-hoja')?.parentElement;
    if (hoja == null) return ['sin su cabecera'];
    const borde = hoja.getBoundingClientRect();
    return Array.from(hoja.querySelectorAll<HTMLElement>('button, h2')).flatMap((x) => {
      const suyo = x.getBoundingClientRect();
      const texto = (x.textContent || x.getAttribute('aria-label')) ?? '';
      return [
        ...(suyo.right > borde.right + 1 || suyo.left < borde.left - 1 ? [`${texto} se sale`] : []),
        ...(x.tagName === 'BUTTON' && Math.min(x.offsetWidth, x.offsetHeight) < 44
          ? [`${texto} es pequeño`]
          : []),
      ];
    });
  });
  expect(mal).toEqual([]);
}

test('quitar un plato y anular la mesa: lo que ya estaba hecho va a merma', async ({
  page,
  request,
}, info) => {
  test.slow();
  const correo = `hecho-${unico(info)}@correo-de-prueba.com`;
  await cuentaNueva(page, request, correo, 'Bar Hecho');
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';

  // ── La carta y lo que lleva la dorada, por la API ──
  const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
    request,
    token,
    'crear_seccion',
    { nombre: 'Principales' },
  );
  const { creados } = await ejecutarEnLaApi<{ creados: { platoId: string; nombre: string }[] }>(
    request,
    token,
    'crear_platos',
    {
      seccion_id: seccionId,
      platos: [
        { nombre: 'Dorada a la brasa', precio_centimos: 2150 },
        { nombre: 'Solomillo de ternera', precio_centimos: 2400 },
      ],
    },
  );
  const plato = Object.fromEntries(creados.map((p) => [p.nombre, p.platoId]));
  const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
    request,
    token,
    'crear_producto',
    {
      nombre: 'Dorada fresca',
      unidad_de_uso: 'ud',
      zona: 'cocina',
      cantidad_inicial: 10,
      precio_centimos: 600,
    },
  );
  await ejecutarEnLaApi(request, token, 'guardar_ficha', {
    plato_id: plato['Dorada a la brasa'],
    version: 0,
    lineas: [{ producto_id: productoId, cantidad: 1, unidad: 'ud' }],
    pasos: [],
  });

  // ── La caja, una camarera y la mesa 1, con lo mandado ──
  const yo = await consultarEnLaApi<{ local: { id: string }; organizacion: { id: string } }>(
    request,
    token,
    'quien_soy',
  );
  const { pin: elDeIris } = await ejecutarEnLaApi<{ pin: string }>(
    request,
    token,
    'invitar_persona',
    {
      correo: `iris-${unico(info)}@correo-de-prueba.com`,
      nombre: 'Iris',
      rol: 'camarero',
      organizacion_id: yo.organizacion.id,
      local_id: yo.local.id,
    },
  );
  const { llave, tuPinNuevo } = await ejecutarEnLaApi<{ llave: string; tuPinNuevo: string }>(
    request,
    token,
    'vincular_el_primer_aparato',
    { local_id: yo.local.id, funcion: 'caja', nombre: 'Caja 1', cajon_nuevo: 'Cajón 1' },
  );
  const dentro = (await (
    await request.post(`${API}/v1/comandos/entrar_con_pin`, {
      headers: { 'x-idempotencia': `pin-${unico(info)}` },
      data: { llave, pin: tuPinNuevo },
    })
  ).json()) as { datos: { turno: string } };
  const enLaCaja = `tpv.${dentro.datos.turno}.${llave}`;
  const { zonaId } = await ejecutarEnLaApi<{ zonaId: string }>(
    request,
    enLaCaja,
    'crear_zona_de_sala',
    { nombre: 'Salón' },
  );
  const { mesaId } = await ejecutarEnLaApi<{ mesaId: string }>(request, enLaCaja, 'crear_mesa', {
    zona_id: zonaId,
    x: 60,
    y: 60,
  });
  const cuentaId = crypto.randomUUID();
  await ejecutarEnLaApi(request, enLaCaja, 'abrir_mesa', {
    cuenta_id: cuentaId,
    tipo: 'mesa',
    mesa_id: mesaId,
    personas: 2,
  });
  const solomillo = crypto.randomUUID();
  await ejecutarEnLaApi(request, enLaCaja, 'mandar_a_cocina', {
    cuenta_id: cuentaId,
    platos: [
      { id: crypto.randomUUID(), plato_id: plato['Dorada a la brasa'], cantidad: 2, pase: 1 },
      { id: solomillo, plato_id: plato['Solomillo de ternera'], pase: 1 },
      { id: crypto.randomUUID(), plato_id: plato['Dorada a la brasa'], pase: 1, nota: 'sin sal' },
    ],
  });
  await ejecutarEnLaApi(request, enLaCaja, 'tachar', { linea_id: solomillo });

  const entrar = async (pin: string) => {
    await abrirSinQueSeCaiga(page, TPV);
    await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
    await page.keyboard.type(pin);
    await page.getByRole('button', { name: 'Entrar sin fichar' }).click({ timeout: 15_000 });
    await expect(page.getByRole('banner')).toBeVisible({ timeout: 15_000 });
    await abrirSinQueSeCaiga(page, `${TPV}#/mesa/${cuentaId}`);
    // En el móvil, lo pedido está en su hoja.
    const verElPedido = page.getByRole('button', { name: /Ver el pedido/ });
    const laPrimera = page.getByRole('button', { name: /Solomillo/ }).last();
    await expect(verElPedido.or(laPrimera).first()).toBeVisible({ timeout: 15_000 });
    if (await verElPedido.isVisible()) await verElPedido.click();
  };

  // ── Iris, camarera, quita dos doradas: una ya estaba hecha ──
  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, llave);
  await entrar(elDeIris);
  await page
    .getByRole('button', { name: /^2 ?Dorada a la brasa/ })
    .last()
    .click();
  const elPlato = page.getByRole('dialog', { name: '2 Dorada a la brasa' });
  await elPlato.getByRole('tab', { name: 'Quitar' }).click();
  const quitar = elPlato.getByRole('button', { name: /^Quitar/ });
  await expect(quitar).toBeDisabled();
  await expect(elPlato.getByRole('radio', { name: 'Nada' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  // De otra mesa no es merma, y no se pregunta.
  await elPlato.getByRole('button', { name: 'Era de otra mesa' }).click();
  await expect(elPlato.getByText('Apúntalo en la mesa buena')).toBeVisible();
  await expect(elPlato.getByRole('radiogroup')).toHaveCount(0);
  await elPlato.getByRole('button', { name: 'No lo quieren' }).click();
  await elPlato.getByRole('radio', { name: '1', exact: true }).click();
  await expect(quitar).toHaveText('Quitar1 a merma');
  await nadaSeSale(page, '2 Dorada a la brasa');
  await quitar.click();

  // El PIN del encargado se ve y se toca: antes quedaba debajo de la hoja.
  const elPin = page.getByRole('dialog', { name: 'Lo aprueba un encargado' });
  await expect(elPin.getByText('«No lo quieren»')).toBeVisible();
  for (const cifra of tuPinNuevo) {
    await elPin.getByRole('button', { name: cifra, exact: true }).click();
  }
  await expect(elPin).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByText('Hecho 1 de 2').last()).toBeVisible({ timeout: 15_000 });

  // ── La dueña anula la mesa ──
  await abrirSinQueSeCaiga(page, `${TPV}#/`);
  await tocarEnElTpv(page, /: bloquear$/);
  await entrar(tuPinNuevo);
  if ((page.viewportSize()?.width ?? 1280) < 1024) {
    await page.getByRole('button', { name: 'Cerrar' }).last().click();
  }
  await page.getByRole('button', { name: 'Más opciones de la mesa' }).click();
  await page.getByRole('button', { name: 'Anular la mesa' }).click();
  const anular = page.getByRole('dialog', { name: 'Anular la mesa 1' });
  const laDorada = anular.getByRole('checkbox', { name: '1 Dorada a la brasa' });
  await expect(anular.getByRole('checkbox')).toHaveCount(2, { timeout: 15_000 });
  await expect(anular.getByRole('checkbox', { name: '1 Solomillo de ternera' })).toBeChecked();
  await expect(laDorada).not.toBeChecked();
  await anular.getByRole('button', { name: 'Se fueron sin pagar' }).click();
  await expect(laDorada).toBeChecked();
  await expect(anular.getByRole('button', { name: /^Anular la mesa/ })).toHaveText(
    'Anular la mesa2 a merma',
  );
  await nadaSeSale(page, 'Anular la mesa 1');
  await anular.getByRole('button', { name: /^Anular la mesa/ }).click();
  await expect(anular).toHaveCount(0, { timeout: 15_000 });

  // ── En Almacén › Mermas, con su motivo ──
  // Vincular la caja le cambió el PIN, y con él se cierran sus sesiones: se vuelve a entrar.
  await abrirConTema(page, 'claro');
  await escribirLaContrasena(page, correo, 'Una frase que recuerdo, 1');
  await expect(page.locator('main.puerta')).toHaveCount(0, { timeout: 15_000 });
  await irA(page, 'almacen/mermas');
  await expect(page.getByRole('heading', { level: 1, name: 'Mermas' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('Hecho y no cobrado').filter({ visible: true }).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page.getByText('Mesa 1 · 1 Dorada a la brasa').filter({ visible: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByText('Mesa 1, anulada · 1 Dorada a la brasa').filter({ visible: true }).first(),
  ).toBeVisible();
});
