import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';
import { LA_PUERTA, verLasMesas } from './la-puerta-del-tpv.ts';

/**
 * **T5 · 1 · Imprimir y el cajón** (decisión 0119; maquetas de T5), en la pantalla y con una
 * cuenta nueva:
 *
 *   · **sin la caja para Windows**, Ajustes › Impresoras y cajón dice que se descargue, y no
 *     ofrece buscar (la web no puede hablar con una impresora)
 *   · **dentro del programa** (aquí, con un puente de mentira): la caja se conecta con su llave,
 *     «Añadir» (0179): la encuentra, la prueba, su nombre y qué imprime; y la cocina en papel
 *   · en la mesa, **«Imprimir la cuenta»**, y **marchar va directo** con la cocina en papel
 *   · si una impresora se queda **sin papel**, la sala lo dice arriba
 */
const TPV = 'http://localhost:5178/';

/** Lo que deja el programa en la ventana, de mentira: encuentra una Epson y la prueba sale. */
function elPuenteDeMentira() {
  const ventana = window as unknown as Record<string, unknown>;
  ventana['estookCaja'] = {
    version: '1.0.0',
    conectar: (datos: { llave: string }) => {
      ventana['__conectadaCon'] = datos.llave;
    },
    desconectar: () => undefined,
    buscarImpresoras: () =>
      Promise.resolve([
        { direccion: '192.168.1.50:9100', modelo: 'Epson TM-T20III', yaDadaDeAlta: null },
      ]),
    imprimirDirecto: () => Promise.resolve({ salio: true, porque: null }),
    comoVa: () => Promise.resolve({ conectada: true, porSalir: 0, porCable: null }),
    arrancaConWindows: () => Promise.resolve(false),
    ponerArrancaConWindows: () => Promise.resolve(),
  };
}

async function entrarEnLaCaja(page: Page, llave: string, pin: string) {
  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
    // Como una pestaña nueva: en la misma, recargar ya no pide el PIN (la Ampliación, 0153, fallo 4).
    window.sessionStorage.clear();
  }, llave);
  await abrirSinQueSeCaiga(page, TPV);
  // Al recargar en la misma pestaña se sigue dentro mientras no salte el bloqueo (0153, fallo 4): si
  // sale el PIN se teclea, y si ya está dentro, se sigue.
  const puerta = page.getByText(LA_PUERTA).first();
  // Arriba, la «E» que vuelve a la sala: está en el móvil también, con las mesas en su pestaña.
  const laSala = page.getByRole('button', { name: 'La sala', exact: true });
  await expect(puerta.or(laSala).first()).toBeVisible({ timeout: 15_000 });
  if (await puerta.isVisible()) {
    await page.keyboard.type(pin);
    await page.getByRole('button', { name: 'Entrar sin fichar' }).click();
  }
  await expect(laSala).toBeVisible({ timeout: 15_000 });
  await verLasMesas(page);
}

/** «Añadir» (0179): con una caja de antes de la 1.10.0, la prueba de siempre y sin probar el cajón. */
async function darDeAlta(page: Page, nombre: string, imprime: 'Cocina' | 'Caja') {
  await page.getByRole('button', { name: 'Añadir', exact: true }).click();
  const alta = page.getByRole('dialog', { name: 'Añadir una impresora o un cajón' });
  await expect(alta.getByText('Encontradas · toca la que quieres añadir')).toBeVisible({
    timeout: 15_000,
  });
  await alta.getByRole('button', { name: 'Añadir', exact: true }).click();
  await alta.getByRole('button', { name: 'Sí, se lee bien' }).click();
  await alta.getByRole('textbox', { name: 'Nombre' }).fill(nombre);
  for (const [sitio, texto] of [
    ['Cocina', 'Comandas de cocina'],
    ['Barra', 'Lo de la barra'],
    ['Caja', 'Cuenta y ticket'],
  ] as const) {
    const boton = alta.getByRole('button', { name: texto, exact: true });
    const puesto = (await boton.getAttribute('aria-pressed')) === 'true';
    if (puesto !== (sitio === imprime)) await boton.click();
  }
  const cajon = alta.getByRole('button', { name: /^(Sí|No)$/ });
  if (((await cajon.getAttribute('aria-pressed')) === 'true') !== (imprime === 'Caja')) {
    await cajon.click();
  }
  await alta.getByRole('button', { name: 'Seguir' }).click();
  await expect(alta.getByRole('heading', { name: `${nombre}, lista` })).toBeVisible({
    timeout: 15_000,
  });
  await alta.getByRole('button', { name: 'Listo', exact: true }).click();
  await expect(alta).toHaveCount(0);
}

test('la caja para Windows: impresoras, la cuenta, marchar en papel y sin papel', async ({
  page,
  request,
}, info) => {
  test.slow();
  await cuentaNueva(page, request, `caja-${unico(info)}@correo-de-prueba.com`, 'Bar Caja');
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';

  const plato: Record<string, string> = {};
  for (const [seccion, nombre, precio] of [
    ['Entrantes', 'Croquetas', 900],
    ['Principales', 'Entrecot', 2200],
  ] as const) {
    const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
      request,
      token,
      'crear_seccion',
      {
        nombre: seccion,
      },
    );
    const hechos = await ejecutarEnLaApi<{ creados: { platoId: string }[] }>(
      request,
      token,
      'crear_platos',
      {
        seccion_id: seccionId,
        platos: [{ nombre, precio_centimos: precio }],
      },
    );
    plato[nombre] = hechos.creados[0]?.platoId ?? '';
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
  const { zonaId } = await ejecutarEnLaApi<{ zonaId: string }>(
    request,
    enLaCaja,
    'crear_zona_de_sala',
    {
      nombre: 'Salón',
    },
  );
  const { mesaId } = await ejecutarEnLaApi<{ mesaId: string }>(request, enLaCaja, 'crear_mesa', {
    zona_id: zonaId,
    x: 60,
    y: 60,
  });
  // La mesa 1, con P1 en marcha y P2 esperando (antes de que la caja entre en la pantalla).
  const cuenta = crypto.randomUUID();
  await ejecutarEnLaApi(request, enLaCaja, 'abrir_mesa', {
    cuenta_id: cuenta,
    mesa_id: mesaId,
    personas: 2,
  });
  await ejecutarEnLaApi(request, enLaCaja, 'pedir', {
    cuenta_id: cuenta,
    platos: [
      { id: crypto.randomUUID(), plato_id: plato['Croquetas'], pase: 1 },
      { id: crypto.randomUUID(), plato_id: plato['Entrecot'], pase: 2 },
    ],
  });
  await ejecutarEnLaApi(request, enLaCaja, 'mandar_a_cocina', { cuenta_id: cuenta });

  // ── Sin el programa: que se descargue, y sin «Añadir» ──
  await entrarEnLaCaja(page, llave, pin);
  await page.evaluate(() => {
    window.location.hash = '/ajustes/impresoras';
  });
  await expect(page.getByText('Para imprimir, descarga la caja para Windows')).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('link', { name: 'Descargar' })).toHaveAttribute(
    'href',
    /Estook-TPV-caja-para-Windows\.exe$/,
  );
  await expect(page.getByRole('button', { name: 'Añadir', exact: true })).toHaveCount(0);

  // ── Dentro del programa: se conecta con su llave, y se dan de alta las dos ──
  await page.addInitScript(elPuenteDeMentira);
  await entrarEnLaCaja(page, llave, pin);
  expect(
    await page.evaluate(() => (window as unknown as Record<string, unknown>)['__conectadaCon']),
  ).toBe(llave);
  await page.evaluate(() => {
    window.location.hash = '/ajustes/impresoras';
  });
  await darDeAlta(page, 'Cocina', 'Cocina');
  await darDeAlta(page, 'Caja', 'Caja');
  const lista = page.getByRole('region', { name: 'Las impresoras' });
  await expect(lista.getByText('Cocina', { exact: true })).toBeVisible();
  await expect(lista.getByText(/la cuenta y el ticket/)).toBeVisible();
  await expect(lista.getByText(/enchufado a Caja/)).toBeVisible();
  await expect(page.locator('body')).not.toContainText('192.168');

  // La cocina trabaja en papel.
  await page
    .getByRole('radiogroup', { name: 'Dónde sale lo de cocina' })
    .getByRole('radio', { name: 'Papel' })
    .click();
  await expect(
    page
      .getByRole('radiogroup', { name: 'Dónde sale lo de cocina' })
      .getByRole('radio', { name: 'Papel' }),
  ).toHaveAttribute('aria-checked', 'true', { timeout: 15_000 });

  // ── En la mesa: la cuenta sale por la de la caja, y dice cuál (0170) ──
  await page.evaluate(() => {
    window.location.hash = '/';
  });
  await verLasMesas(page);
  await page.getByRole('button', { name: /^Mesa 1: / }).click({ timeout: 15_000 });
  const opciones = page.getByRole('dialog', { name: 'Mesa 1' });
  await opciones.getByRole('button', { name: /Imprimir la cuenta/ }).click({ timeout: 15_000 });
  await expect(opciones.getByRole('status')).toHaveText('La cuenta sale por la impresora «Caja».', {
    timeout: 15_000,
  });

  // ── Con la cocina en papel, «Marchar ya» va directo, sin preguntar ──
  await opciones.getByRole('button', { name: 'Pedir' }).click();
  // En el móvil, la cuenta va detrás de «Ver el pedido».
  const verLaCuenta = page.getByRole('button', { name: /^Ver el pedido/ });
  // Sin nada marcado no sale «Lo más pedido» (R3, 0133): el Entrecot está en su sección.
  await page.getByRole('button', { name: 'Principales', exact: true }).click({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: /^Entrecot/ })).toBeVisible({ timeout: 15_000 });
  if (await verLaCuenta.isVisible()) await verLaCuenta.click();
  await page.getByRole('button', { name: 'Marchar ya' }).click({ timeout: 15_000 });
  await expect(page.getByRole('dialog', { name: /¿Marchar ya P2\?/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Marchar ya' })).toHaveCount(0, {
    timeout: 15_000,
  });
  // El botón se va al tocarlo (0215); la cocina lo tiene cuando la mesa deja de decir «Enviando».
  await expect(
    page.getByRole('region', { name: 'P2', exact: true }).getByText('En marcha', { exact: true }),
  ).toBeVisible({ timeout: 15_000 });

  // Y en la cola de la caja: la cuenta y «¡MARCHA P2!», cada una por su impresora.
  const cola = (await (
    await request.post(`${API}/v1/comandos/la_cola_de_la_caja`, {
      headers: { 'x-idempotencia': `cola-${unico(info)}` },
      data: { llave },
    })
  ).json()) as {
    datos: {
      trabajos: {
        tipo: string;
        impresora: { id: string; nombre: string };
        papel: { piezas: { texto?: string }[] };
      }[];
    };
  };
  const trabajos = cola.datos.trabajos;
  expect(trabajos.map((t) => [t.tipo, t.impresora.nombre])).toEqual(
    expect.arrayContaining([
      ['precuenta', 'Caja'],
      ['comanda', 'Cocina'],
    ]),
  );
  expect(JSON.stringify(trabajos)).toContain('¡MARCHA P2!');

  // ── La de cocina se queda sin papel: la sala lo ve en la campana (desde el 6-dic, solo en ella) ──
  const cocina = trabajos.find((t) => t.impresora.nombre === 'Cocina')?.impresora.id ?? '';
  await request.post(`${API}/v1/comandos/apuntar_lo_impreso`, {
    headers: { 'x-idempotencia': `papel-${unico(info)}` },
    data: { llave, trabajos: [], impresoras: [{ id: cocina, estado: 'sin_papel' }] },
  });
  await page.evaluate(() => {
    window.location.hash = '/';
  });
  const campana = page.getByRole('banner').getByRole('button', { name: /^Avisos/ });
  await expect(campana).toHaveAccessibleName(/^Avisos: /, { timeout: 20_000 });
  await campana.click();
  await expect(
    page.getByRole('dialog', { name: 'Avisos' }).getByText('Sin papel · Cocina'),
  ).toBeVisible();
});
