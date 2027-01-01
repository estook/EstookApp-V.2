import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';
import { LA_PUERTA } from './la-puerta-del-tpv.ts';
import { elAdmin } from './una-tienda-online.ts';

/**
 * **El TPV, fluido y cuadrado** (0206; Richi, 23-dic: «esto está descuadrado… al liberar una mesa
 * también va muy lento»):
 *
 *   · contar el cajón desde Cobrar: ningún importe se sale de su caja, en ningún ancho
 *   · el total de la mesa, entero y a la vista en la pantalla de un portátil
 *   · liberar una mesa: sale libre en cuanto el servidor dice que sí, sin esperar a releer el plano
 */
const TPV = 'http://localhost:5178/';

/** Cuántas cosas de las listas de billetes y monedas se salen de su lista, y si las tres van a la par. */
async function comoCuadra(page: Page): Promise<{ fuera: number; altos: number }> {
  return page.getByRole('dialog').evaluate((ventana) => {
    let fuera = 0;
    const listas = Array.from(ventana.querySelectorAll('ul'));
    for (const lista of listas) {
      const caja = lista.getBoundingClientRect();
      for (const cosa of Array.from(lista.querySelectorAll('span, button, input, label'))) {
        if (cosa.getBoundingClientRect().right > caja.right + 0.5) fuera += 1;
      }
    }
    const arriba = Array.from(ventana.querySelectorAll('ul, aside')).map(
      (x) => x.getBoundingClientRect().top,
    );
    // Menos de un píxel no se ve.
    return { fuera, altos: Math.max(...arriba) - Math.min(...arriba) < 1 ? 0 : 1 };
  });
}

test('contar el cajón cuadra, el total se ve entero y la mesa se libera al momento', async ({
  page,
  request,
}, info) => {
  test.skip(info.project.name !== 'escritorio', 'Es la caja, en el ordenador.');
  test.slow();
  await cuentaNueva(page, request, `fluido-${unico(info)}@correo-de-prueba.com`, 'Bar Fluido');
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  // De la casa, para tener su facturación de pruebas: sin ella la caja no se abre (0275).
  const { organizacion } = await consultarEnLaApi<{ organizacion: { id: string } }>(
    request,
    token,
    'quien_soy',
  );
  const admin = await elAdmin(request, info);
  await ejecutarEnLaApi(request, admin, 'admin_de_la_casa', {
    organizacion_id: organizacion.id,
    de_la_casa: true,
    motivo: 'La prueba del TPV fluido',
  });
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /¿Cómo te llamas\?|¿Qué tipo de local tienes\?|¿Dónde está tu local\?/,
    { timeout: 20_000 },
  );
  await sinElAlta(page);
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
      platos: ['Croquetas', 'Ensaladilla', 'Bravas', 'Gildas', 'Jamón', 'Queso'].map((nombre) => ({
        nombre,
        precio_centimos: 900,
      })),
    },
  );
  const yo = await consultarEnLaApi<{ local: { id: string } }>(request, token, 'quien_soy');
  await ejecutarEnLaApi(request, admin, 'admin_poner_la_empresa_de_pruebas', {
    local_id: yo.local.id,
  });
  await ejecutarEnLaApi(request, token, 'poner_las_series', {
    ticket: 'T-FL',
    factura: 'F-FL',
    rectificativa: 'R-FL',
    otro_programa: false,
  });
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
  const abiertas: string[] = [];
  for (const x of [60, 500]) {
    const { mesaId } = await ejecutarEnLaApi<{ mesaId: string }>(request, enLaCaja, 'crear_mesa', {
      zona_id: zonaId,
      x,
      y: 60,
    });
    const cuenta = crypto.randomUUID();
    await ejecutarEnLaApi(request, enLaCaja, 'abrir_mesa', {
      cuenta_id: cuenta,
      mesa_id: mesaId,
      personas: 2,
    });
    abiertas.push(cuenta);
  }
  // La mesa 1, con una comanda larga; la 2, sin pedir nada: se libera sin cobrar.
  await ejecutarEnLaApi(request, enLaCaja, 'pedir', {
    cuenta_id: abiertas[0],
    platos: creados.map((p) => ({
      id: crypto.randomUUID(),
      plato_id: p.platoId,
      pase: 1,
      cantidad: 1,
    })),
  });

  await page.setViewportSize({ width: 1366, height: 700 });
  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, llave);
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await page.keyboard.type(pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click();

  // ── El total, entero: nada lo tapa ni lo corta ──
  await page.getByRole('button', { name: /^Mesa 1:/ }).click({ timeout: 15_000 });
  const total = page.getByRole('dialog').getByText('54,00 €', { exact: true });
  await expect(total).toBeVisible();
  await expect(total).toBeInViewport({ ratio: 1 });
  const tapado = await total.evaluate((e) => {
    const r = e.getBoundingClientRect();
    const encima = document.elementFromPoint(r.left + r.width / 2, r.bottom - 4);
    return encima !== e;
  });
  expect(tapado).toBe(false);
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();

  // ── Liberar: con el plano sin contestar, la mesa sale libre igual ──
  await page.getByRole('button', { name: /^Mesa 2:/ }).click();
  await page.getByRole('button', { name: 'Más opciones de la mesa' }).click();
  await page.getByRole('button', { name: /^Liberar/ }).click();
  let soltar: () => void = () => undefined;
  const parado = new Promise<void>((listo) => {
    soltar = listo;
  });
  await page.route(/\/v1\/(consultas|varias)/, async (ruta) => {
    await parado;
    await ruta.continue().catch(() => undefined);
  });
  await page.getByRole('button', { name: 'Liberar la mesa', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Mesa 2: Libre/ })).toBeVisible();
  soltar();
  await page.unroute(/\/v1\/(consultas|varias)/);
  await expect(page.getByRole('button', { name: /^Mesa 2: Libre/ })).toBeVisible();

  // ── Contar el cajón, desde Cobrar, con la caja cerrada ──
  await page
    .getByRole('navigation', { name: 'Estook TPV' })
    .getByRole('button', { name: /rápida/i })
    .click();
  await page.locator('.plato-de-cristal').first().click();
  await page.getByRole('button', { name: /efectivo/i }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Abrir caja' }).click();
  await expect(page.getByRole('region', { name: 'Billetes' })).toBeVisible();
  for (const width of [2000, 1366, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => comoCuadra(page), { message: `a ${width} px` })
      .toEqual({
        fuera: 0,
        altos: 0,
      });
  }
});
