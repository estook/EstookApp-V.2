import { expect, test, type Locator } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';
import { LA_PUERTA, verLasMesas } from './la-puerta-del-tpv.ts';

/**
 * **T2 · La sala** (decisión 0110; Anexo 11.8 a 11.10), en la pantalla y con una cuenta
 * nueva, como el primer día de un local:
 *
 *   · la caja, vinculada con el correo de quien crea el restaurante, que sale con su PIN
 *   · **en el ordenador, el plano se dibuja en el TPV**: «Dibujar la sala» → la sala vacía
 *     → dos mesas tocando la paleta, una de 6 plazas; «Listo» (en el móvil no se dibuja:
 *     «Edita la sala en una tablet o en la caja», y el plano se pone por la API)
 *   · el plano con **Todas · Mías**; abrir la mesa para dos y pedir con **los pases en
 *     pestañas**: Bebidas se marca solo, la comida va a P1 y P2 lo elige el camarero
 *   · **cuatro platos en diez toques o menos, desde el plano** (10.3), contados
 *   · lo que dice al mandar, marchar P2, y la mesa en el plano con sus iniciales
 */
const TPV = 'http://localhost:5178/';

test('la sala: dibujarla en el TPV, abrir la mesa, pedir con los pases en pestañas y mandar', async ({
  page,
  request,
}, info) => {
  test.slow();
  const enElOrdenador = info.project.name === 'escritorio';
  await cuentaNueva(page, request, `sala-${unico(info)}@correo-de-prueba.com`, 'Bar Sala');
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';

  // ── La carta, por la API: lo que se prueba aquí es la sala ──
  for (const [seccion, plato, precio] of [
    ['Entrantes', 'Croquetas', 900],
    ['Principales', 'Entrecot', 2200],
    ['Bebidas', 'Caña', 250],
    ['Cafés', 'Café solo', 150],
  ] as const) {
    const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
      request,
      token,
      'crear_seccion',
      { nombre: seccion },
    );
    await ejecutarEnLaApi(request, token, 'crear_platos', {
      seccion_id: seccionId,
      platos: [{ nombre: plato, precio_centimos: precio }],
    });
  }

  // ── La caja, vinculada con el correo: sale con el PIN de quien lleva el local (0109) ──
  const yo = await consultarEnLaApi<{ local: { id: string } }>(request, token, 'quien_soy');
  const { llave, tuPinNuevo } = await ejecutarEnLaApi<{ llave: string; tuPinNuevo: string }>(
    request,
    token,
    'vincular_el_primer_aparato',
    { local_id: yo.local.id, funcion: 'caja', nombre: 'Caja 1', cajon_nuevo: 'Cajón 1' },
  );
  const pin = tuPinNuevo;
  expect(pin).toMatch(/^\d{6}$/);

  if (!enElOrdenador) {
    // En el móvil no se dibuja: el plano, por la API, desde la caja.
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
      {
        nombre: 'Salón',
      },
    );
    await ejecutarEnLaApi(request, enLaCaja, 'crear_mesa', { zona_id: zonaId, x: 60, y: 60 });
    await ejecutarEnLaApi(request, enLaCaja, 'crear_mesa', {
      zona_id: zonaId,
      x: 300,
      y: 60,
      plazas: 6,
    });
  }

  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, llave);
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await page.keyboard.type(pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click();
  // Se cae en la sala, también sin mesas (0118): dice cómo dibujarla.

  if (enElOrdenador) {
    // ── Dibujar la sala en el TPV, a ojo ──
    await page.getByRole('button', { name: 'Dibujar la sala' }).click({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Empieza tu sala' })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: 'Empezar con la sala vacía' }).click();
    await page.getByRole('button', { name: 'Poner cuadrada' }).click();
    await expect(page.getByRole('button', { name: 'Mesa 1', exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: 'Poner cuadrada' }).click();
    await expect(page.getByRole('button', { name: 'Mesa 2', exact: true })).toBeVisible({
      timeout: 15_000,
    });
    // La 2, de 6 plazas: crece sola, sin escribir un número.
    await page.getByRole('radio', { name: '6', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible({
      timeout: 15_000,
    });
    // La mesa del editor es la de la sala (0170, «una copia literal»): libre, con sus plazas.
    await expect(page.getByText('Libre · 6')).toBeVisible({ timeout: 15_000 });
    // Ningún número de centímetros en la pantalla del editor (Anexo 11.15).
    await expect(page.getByText(/\bcm\b|centímetro/i)).toHaveCount(0);
    await page.getByRole('button', { name: 'Listo' }).click();
  }

  // ── El plano: todas las mesas, y «Mías» ──
  await expect(page.getByRole('button', { name: /^Mías/, pressed: false })).toBeVisible({
    timeout: 15_000,
  });

  if (enElOrdenador) {
    // **Arriba, simétrico** (Richi, 4-dic): los sitios, a la misma distancia del símbolo que de los
    // botones de la derecha, también en la caja.
    const laBarra = page.locator('header', {
      has: page.getByRole('navigation', { name: 'Estook TPV' }),
    });
    const huecos = await laBarra.evaluate((barra) => {
      const simbolo = barra.querySelector('button[aria-label="La sala"]');
      const sitios = barra.querySelector('nav');
      const derecha = barra.lastElementChild;
      if (simbolo === null || sitios === null || derecha === null) return null;
      return {
        izquierda: sitios.getBoundingClientRect().left - simbolo.getBoundingClientRect().right,
        derecha: derecha.getBoundingClientRect().left - sitios.getBoundingClientRect().right,
      };
    });
    expect(huecos, 'la barra de arriba, con el símbolo, los sitios y los botones').not.toBeNull();
    expect(Math.abs((huecos?.izquierda ?? 0) - (huecos?.derecha ?? 99))).toBeLessThanOrEqual(2);
  }

  // **Cuatro platos en diez toques o menos, desde el plano** (10.3): se cuentan.
  let toques = 0;
  const tocar = async (donde: Locator) => {
    toques += 1;
    await donde.click();
  };
  await verLasMesas(page);
  await tocar(page.getByRole('button', { name: /^Mesa 1: Libre/ }));
  await tocar(page.getByRole('button', { name: 'Siguiente', exact: true }));
  await tocar(page.getByRole('button', { name: /^Por pases/ }));
  // Una mesa recién abierta empieza en Bebidas: la pestaña y su página.
  await expect(page.getByRole('radio', { name: 'Bebidas', checked: true })).toBeVisible({
    timeout: 15_000,
  });
  await tocar(page.getByRole('button', { name: /^Caña, 2,50 €/ }));
  // **Al tocar una sección se marca su pase** (la maqueta de cristal, 0162): de Bebidas a la
  // comida, P1. Entre secciones de comida **el pase lo elige el camarero** (Richi, 28-oct):
  // cambiar de página no lo cambia.
  await tocar(page.getByRole('button', { name: 'Entrantes', exact: true }));
  await expect(page.getByRole('radio', { name: 'P1', checked: true })).toBeVisible();
  await tocar(page.getByRole('button', { name: /^Croquetas, 9,00 €/ }));
  await expect(page.getByRole('radio', { name: 'P1', checked: true })).toBeVisible();
  await tocar(page.getByRole('button', { name: /^Croquetas, 9,00 €/ }));
  await tocar(page.getByRole('button', { name: 'Principales', exact: true }));
  await expect(page.getByRole('radio', { name: 'P1', checked: true })).toBeVisible();
  // El entrecot, de segundo: un toque en su pestaña.
  await tocar(page.getByRole('radio', { name: 'P2', exact: true }));
  await tocar(page.getByRole('button', { name: /^Entrecot, 22,00 €/ }));
  await tocar(page.getByRole('button', { name: /^Mandar \d/ }));
  expect(
    toques,
    'una comanda de cuatro platos en diez toques, y uno por cada pase que elige el camarero (10.3)',
  ).toBeLessThanOrEqual(11);
  await expect(page.getByRole('status')).toHaveText(
    'Mandado: a cocina 2 y a la barra 1 · sale P1, P2 espera',
    { timeout: 15_000 },
  );
  // La pestaña de P2 dice cómo va.
  await expect(page.getByRole('radio', { name: /^P2, en espera/ })).toBeVisible({
    timeout: 15_000,
  });

  // Marcha el camarero, cuando quiera: la cocina no ve si la mesa va acabando.
  if (!enElOrdenador) {
    await page.getByRole('button', { name: /^Ver el pedido/ }).click();
  }
  // En la comanda, cada pase con su estado, y «Marchar» en el suyo (la maqueta de cristal, 0162).
  const elP2 = page.getByRole('region', { name: 'P2', exact: true });
  await expect(elP2.getByText('En espera', { exact: true })).toBeVisible();
  await elP2.getByRole('button', { name: 'Marchar ya P2' }).click();
  await page.getByRole('button', { name: 'Marchar P2' }).click();
  await expect(elP2.getByText('En marcha', { exact: true })).toBeVisible({ timeout: 15_000 });
  if (!enElOrdenador) {
    await page.getByRole('button', { name: 'Cerrar' }).first().click();
  }

  // **Los cafés y las copas, siempre los últimos** (0185, 5.4): el café se toca como una bebida, sale
  // al mandar sin esperar a nada, y en la cuenta va a su grupo, detrás de todos los pases.
  await page.getByRole('button', { name: 'Cafés', exact: true }).click();
  await page.getByRole('button', { name: /^Café solo, 1,50 €/ }).click();
  await page.getByRole('button', { name: /^Mandar \d/ }).click();
  await expect(page.getByRole('status')).toHaveText(/^Mandado: a la barra 1/, { timeout: 15_000 });
  if (!enElOrdenador) {
    await page.getByRole('button', { name: /^Ver el pedido/ }).click();
  }
  const losCafes = page.getByRole('region', { name: 'Cafés y copas', exact: true });
  await expect(losCafes.getByText('Café solo')).toBeVisible({ timeout: 15_000 });
  await expect(losCafes.getByText('En marcha', { exact: true })).toBeVisible();
  const bebidas = page.getByRole('region', { name: 'Bebidas', exact: true });
  await expect(bebidas.getByText('Caña')).toBeVisible();
  await expect(bebidas.getByText('Café solo')).toHaveCount(0);
  const arribaDe = async (donde: typeof losCafes) => (await donde.boundingBox())?.y ?? 0;
  expect(await arribaDe(losCafes)).toBeGreaterThan(await arribaDe(elP2));
  if (process.env['CAPTURAS_DE_LA_SALA'] !== undefined) {
    await page.screenshot({ path: info.outputPath('cafes-y-copas.png') });
  }
  if (!enElOrdenador) {
    await page.getByRole('button', { name: 'Cerrar' }).first().click();
  }

  // Y en el plano, la mesa 1 **en cocina** con los dos pases y lo hecho de cada uno (0163): P1
  // sin tachar y P2 recién marchado. Con mis iniciales, y «Mías» la enseña (0131).
  await page.getByRole('button', { name: 'Volver al plano' }).click();
  await expect(page.getByRole('button', { name: /^Mesa 1: P1 0\/2 · P2 0\/1/ })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('button', { name: /^Mesa 2: Libre · 6/ })).toBeVisible();
  await page.getByRole('button', { name: /^Mías/ }).click();
  await expect(page.getByRole('button', { name: /^Mías/, pressed: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Mesa 1: / })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Mesa 2: / })).toHaveCount(0);
  await page.getByRole('button', { name: /^Mías/ }).click();

  // **La mesa al tocarla** (0131): sus platos y su total, sin abrirla, y los botones de siempre.
  await page.getByRole('button', { name: /^Mesa 1: / }).click();
  const laMesa = page.getByRole('dialog', { name: 'Mesa 1' });
  await expect(laMesa.getByText('Croquetas')).toBeVisible({ timeout: 15_000 });
  await expect(laMesa.getByRole('button', { name: 'Pedir' })).toBeVisible();
  // «Cobrar» ya cobra (R3 · 1, 0144): encendido para quien puede. Lo que hace, en `la-caja.spec.ts`.
  await expect(laMesa.getByRole('button', { name: 'Cobrar', exact: true })).toBeEnabled();
  // Las tres de mover, juntas, detrás de su icono.
  await laMesa.getByRole('button', { name: /^Mover la mesa/ }).click();
  await expect(laMesa.getByRole('button', { name: 'Cambiar de mesa' })).toBeVisible();
  await expect(laMesa.getByRole('button', { name: 'Juntar con otra mesa' })).toBeVisible();
  await expect(laMesa.getByRole('button', { name: 'Pasar a otro camarero' })).toBeVisible();
  await laMesa.getByRole('button', { name: 'Volver' }).click();

  // La nota para cocina se pone y se queda: el icono la dice.
  await laMesa.getByRole('button', { name: /^Nota para cocina/ }).click();
  await page.getByLabel('Nota para cocina').fill('Tienen prisa');
  await page.getByRole('button', { name: 'Guardar la nota' }).click();
  // Guardada, la mesa se cierra; en el PC no tapa el plano (0148): se espera a que se cierre.
  await expect(laMesa).toBeHidden({ timeout: 15_000 });
  await page.getByRole('button', { name: /^Mesa 1: / }).click();
  await expect(page.getByRole('button', { name: 'Nota para cocina: Tienen prisa' })).toBeVisible({
    timeout: 15_000,
  });
});
