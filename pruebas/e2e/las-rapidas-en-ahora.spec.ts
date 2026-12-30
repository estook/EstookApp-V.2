import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { comoPaga } from './cobrar-en-el-tpv.ts';
import { cuentaNueva, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, consultasSueltas, ejecutarEnLaApi } from './en-la-app.ts';
import { codigoAhora } from './entrar-en-el-admin.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
} from '../../base-de-datos/semillas/claves-de-ejemplo.ts';
import { LA_PUERTA } from './la-puerta-del-tpv.ts';

/**
 * **Las ventas rápidas en «Ahora»** (0260; Richi, 30-dic: «confunde porque lo llamas barra»):
 *
 *   · cada una se llama **«Rápida» y su número del día**, el mismo contador que lo de llevar, sin repetir
 *   · **cada cuenta sale una vez**, en «Por hacer» o «En cocina», con su botón
 *   · **«Todo · Mesas · Rápidas»** las separa, y lo de llevar sigue en su tablero
 *   · al tocarla, su hora, quién la tomó y por dónde va; al pie, «Entregado» si está pagada
 *   · «Cobrar» lleva derecho a cobrarla, sin pasar por ninguna otra pantalla
 *   · **lo que se quedó sin cerrar otro día** no se mezcla: una línea al pie, y se cierra desde ahí
 *   · y nada se sale de su sitio, en ningún ancho
 */
const TPV = 'http://localhost:5178/';

// Si algo no está, que lo diga pronto y no a los tres minutos.
test.use({ actionTimeout: 15_000 });

async function comoAdmin(request: APIRequestContext): Promise<string> {
  const entrada = await request.post(`${API}/v1/comandos/entrar_en_admin`, {
    headers: { 'x-idempotencia': `admin-${String(Date.now())}-${String(Math.random())}` },
    data: { correo: ADMIN_DE_EJEMPLO, contrasena: CLAVE_DE_EJEMPLO },
  });
  const { datos } = (await entrada.json()) as { datos: { token: string } };
  await ejecutarEnLaApi(request, datos.token, 'superar_doble_factor', { codigo: codigoAhora() });
  return datos.token;
}

test('las rápidas en «Ahora»: su número, una vez cada una, entregar, cobrar y lo de otro día', async ({
  page,
  request,
}, info) => {
  // Recorre ella sola todos los anchos, de 360 a 1920: en un móvil de verdad, la caja pide girarlo.
  test.skip(info.project.name !== 'escritorio', 'Ya mide todos los anchos');
  test.setTimeout(180_000);
  // Con CAPTURAS_DE_AHORA=1 deja una foto de cada pantalla.
  const foto = async (paso: string) => {
    if (process.env['CAPTURAS_DE_AHORA'] === undefined) return;
    await page.screenshot({ path: info.outputPath(`${paso}.png`) });
  };

  // ── Un local de la casa, con su carta, su caja abierta y tres mesas ──
  await cuentaNueva(page, request, `ahora-${unico(info)}@correo-de-prueba.com`, 'Bar Ahora');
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
    motivo: 'La prueba de las rápidas en Ahora',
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
    ticket: 'T-AH',
    factura: 'F-AH',
    rectificativa: 'R-AH',
    otro_programa: false,
  });
  const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
    request,
    token,
    'crear_seccion',
    { nombre: 'Pizzas' },
  );
  const { creados } = await ejecutarEnLaApi<{ creados: { platoId: string }[] }>(
    request,
    token,
    'crear_platos',
    { seccion_id: seccionId, platos: [{ nombre: 'Margarita', precio_centimos: 950 }] },
  );
  const margarita = creados[0]?.platoId ?? '';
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
  const hacer = <T>(comando: string, datos: Record<string, unknown>) =>
    ejecutarEnLaApi<T>(request, enLaCaja, comando, datos);
  await hacer('abrir_caja', { turno_id: crypto.randomUUID(), contado: { '5000': 2 } });
  const { zonaId } = await hacer<{ zonaId: string }>('crear_zona_de_sala', { nombre: 'Salón' });

  /** Una venta con sus pizzas, ya mandada; y si se pide, cobrada con tarjeta o acabada en cocina. */
  const unaVenta = async (
    tipo: 'barra' | 'para_llevar' | 'mesa',
    como: { nombre?: string; mesaId?: string; pagada?: boolean; lista?: boolean; pizzas?: number },
  ): Promise<string> => {
    const cuenta = crypto.randomUUID();
    const pizzas = como.pizzas ?? 1;
    await hacer(
      'abrir_mesa',
      tipo === 'mesa'
        ? { cuenta_id: cuenta, mesa_id: como.mesaId, personas: 2 }
        : {
            cuenta_id: cuenta,
            tipo,
            por_pases: false,
            ...(como.nombre === undefined ? {} : { nombre: como.nombre }),
          },
    );
    await hacer('mandar_a_cocina', {
      cuenta_id: cuenta,
      platos: [{ id: crypto.randomUUID(), plato_id: margarita, pase: 1, cantidad: pizzas }],
    });
    if (como.pagada === true) {
      await hacer('cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: cuenta,
        que: 'toda',
        importe: 950 * pizzas,
        pagos: [{ forma: 'tarjeta', importe: 950 * pizzas }],
      });
    }
    if (como.lista === true) await hacer('todo_fuera', { cuenta_id: cuenta });
    return cuenta;
  };
  const mesas: string[] = [];
  for (const x of [60, 300]) {
    const { mesaId } = await hacer<{ mesaId: string }>('crear_mesa', { zona_id: zonaId, x, y: 60 });
    mesas.push(mesaId);
  }
  // La 1, la 2, la 3 y la 4 del día: rápidas y lo de llevar cuentan juntas.
  await unaVenta('barra', { nombre: 'Laura', pagada: true, lista: true });
  await unaVenta('para_llevar', { nombre: 'Ane' });
  await unaVenta('barra', { pagada: true, pizzas: 2 });
  await unaVenta('barra', { lista: true });
  const laDeOtroDia = await unaVenta('barra', { nombre: 'Iker', lista: true });
  await unaVenta('mesa', { ...(mesas[0] === undefined ? {} : { mesaId: mesas[0] }) });
  const laMesa2 = await unaVenta('mesa', {
    ...(mesas[1] === undefined ? {} : { mesaId: mesas[1] }),
    lista: true,
    pizzas: 2,
  });
  await hacer('guardar_impresora', {
    nombre: 'Caja',
    modelo: 'Epson TM-T20III',
    direccion: '192.168.77.32:9100',
    imprime: ['caja'],
    tiene_cajon: true,
  });
  await hacer('imprimir_la_cuenta', { cuenta_id: laMesa2 });

  // La quinta se quedó sin cerrar otro día: aquí no se puede esperar a mañana, así que lo dice la respuesta.
  await consultasSueltas(page);
  await page.route('**/v1/consultas/el_plano*', async (ruta) => {
    const suya = await ruta.fetch();
    const cuerpo = (await suya.json()) as {
      datos: { sinMesa: { cuentaId: string; deOtroDia?: string | null }[] };
    };
    for (const c of cuerpo.datos.sinMesa) {
      if (c.cuentaId === laDeOtroDia) c.deOtroDia = '2026-12-24';
    }
    await ruta.fulfill({ response: suya, json: cuerpo });
  });

  // ── La caja, en la sala ──
  await page.setViewportSize({ width: 1366, height: 768 });
  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, llave);
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await page.keyboard.type(pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click({ timeout: 15_000 });

  const porHacer = page.getByRole('region', { name: 'Por hacer' });
  const enCocina = page.getByRole('region', { name: 'En cocina' });
  await expect(porHacer).toBeVisible({ timeout: 15_000 });
  // La pagada y acabada, a entregar; la que no se ha pagado y la mesa que pidió la cuenta, a cobrar.
  await expect(porHacer.getByRole('listitem')).toHaveCount(2);
  await expect(porHacer).toContainText('Rápida 1');
  await expect(porHacer).toContainText('Laura');
  await expect(porHacer).toContainText('Lista para entregar');
  await expect(porHacer).toContainText('Mesa 2');
  await expect(porHacer).toContainText(/Cuenta pedida · 19,00\s€/);
  await expect(enCocina).toContainText('Rápida 3');
  await expect(enCocina).toContainText('Mesa 1');
  await expect(page.getByRole('region', { name: 'En marcha' })).toContainText('Rápida 4');
  // Lo de llevar es el 2, y va en su tablero; y la rápida ya no se llama «Barra» en ningún sitio.
  await expect(page.getByText('Rápida 2')).toHaveCount(0);
  await expect(page.getByText(/^Barra( ·|$)/)).toHaveCount(0);
  await expect(page.getByText('1 pedido sin cerrar de otro día')).toBeVisible();
  await foto('01-ahora');

  // ── «Rápidas» y «Mesas» ──
  const queSeVe = page.getByRole('group', { name: 'Qué se ve' });
  await queSeVe.getByRole('button', { name: /^Rápidas 3/ }).click();
  await expect(page.getByRole('region', { name: 'En cocina' })).not.toContainText('Mesa 1');
  await expect(porHacer).not.toContainText('Mesa 2');
  await foto('02-solo-rapidas');
  await queSeVe.getByRole('button', { name: /^Todo/ }).click();

  // ── Al tocar la 1: su hora, por dónde va y «Entregado» ──
  await porHacer.getByRole('button', { name: /^Ver Rápida 1/ }).click();
  const suCamino = page.getByRole('list', { name: 'Por dónde va' });
  await expect(suCamino).toBeVisible({ timeout: 15_000 });
  await expect(suCamino.locator('[aria-current="step"]')).toHaveText('Lista');
  await expect(page.getByText(/^La tomó /)).toBeVisible();
  await foto('03-una-rapida');
  await page.getByRole('button', { name: 'Entregado', exact: true }).last().click();
  await expect(porHacer).not.toContainText('Rápida 1', { timeout: 15_000 });

  // ── La mesa, derecho a cobrarla ──
  await porHacer.getByRole('button', { name: /^Cobrar/ }).click();
  await expect(page.getByRole('dialog', { name: 'Cobrar · Mesa 2' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('¿Cómo paga?')).toBeVisible();
  await foto('04-derecho-a-cobrar');
  await comoPaga(page, 'Tarjeta');
  await page.getByRole('button', { name: 'Cobrado con tarjeta' }).click();
  await expect(page.getByText(/T-AH-\d{4}-000003/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Volver a la mesa' }).click();

  // ── Todos los anchos: nada se sale de su sitio ──
  for (const [width, height] of [
    [1920, 1080],
    [1024, 768],
    [820, 1180],
    [390, 844],
    [360, 740],
  ] as const) {
    await page.setViewportSize({ width, height });
    // En la tablet de pie, en su botón; en el móvil, en su pestaña, que se queda puesta.
    if (width === 820) await page.getByRole('button', { name: /^Ahora( \d+)?$/ }).click();
    if (width === 390) await page.getByRole('tab', { name: /^Ahora/ }).click();
    await expect(enCocina).toBeVisible({ timeout: 15_000 });
    await foto(`05-ahora-${String(width)}`);
    await expect.poll(() => loQueSeSale(page), { message: `a ${String(width)} px` }).toEqual([]);
    if (width === 820) await page.keyboard.press('Escape');
  }

  // ── Lo de otro día: su día, y se cierra desde ahí ──
  await page.getByRole('button', { name: /1 pedido sin cerrar de otro día/ }).click();
  const deOtroDia = page.getByRole('dialog', { name: 'Sin cerrar de otro día' });
  await expect(deOtroDia).toContainText('Rápida 5');
  await expect(deOtroDia).toContainText(/9,50\s€ sin cobrar/);
  await expect(deOtroDia).toContainText(/Del jueves 24/);
  await expect(deOtroDia.getByRole('button', { name: /^Cobrar: Rápida 5/ })).toBeInViewport({
    ratio: 1,
  });
  await foto('06-otro-dia-movil');
  await page.setViewportSize({ width: 1366, height: 768 });
  await foto('06-otro-dia');
  await deOtroDia.getByRole('button', { name: /^Anular: Rápida 5/ }).click();
  // Lo que estaba hecho va a merma: se pregunta, y con lo que salió ya marcado (0199, 27).
  const anular = page.getByRole('dialog', { name: 'Anular Rápida 5 · Iker' });
  await expect(anular.getByText('Toca lo que estaba hecho')).toBeVisible({ timeout: 15_000 });
  await foto('07-anularla');
  await anular.getByRole('button', { name: 'Se fueron sin pagar' }).click();
  await anular.getByRole('button', { name: /^Anular el pedido/ }).click();
  await expect(page.getByText('1 pedido sin cerrar de otro día')).toHaveCount(0, {
    timeout: 15_000,
  });
});

/** Lo que se sale de la pantalla o de su tarjeta en «Ahora»: una lista vacía si todo cabe. */
async function loQueSeSale(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const fuera: string[] = [];
    const ancho = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > ancho + 1) fuera.push('la página');
    for (const nombre of ['Por hacer', 'En cocina', 'En marcha']) {
      for (const parte of Array.from(
        document.querySelectorAll(`section[aria-label="${nombre}"] li`),
      )) {
        const suya = parte.getBoundingClientRect();
        if (suya.width === 0) continue;
        for (const cosa of Array.from(parte.querySelectorAll('button, b, span, small, em'))) {
          const c = cosa.getBoundingClientRect();
          if (c.width === 0) continue;
          if (c.left < suya.left - 1 || c.right > suya.right + 1 || c.right > ancho + 1) {
            fuera.push(`${nombre}: ${cosa.textContent.slice(0, 30)}`);
          }
        }
      }
    }
    return fuera;
  });
}
