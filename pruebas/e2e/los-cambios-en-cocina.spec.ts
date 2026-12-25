import { expect, test } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';

/**
 * **Los cambios, en la pantalla de cocina** (0218; la maqueta `los-cambios-en-cocina.html`), con una cuenta
 * nueva y sus cuatro casos: la nota de un plato, un plato por otro, una alergia dicha después de pedir y
 * una mesa que cambia de sitio.
 *
 *   · la franja con su color, quién y «ahora»; lo de antes tachado y lo nuevo
 *   · **la tarjeta late**, y al salir lo que cambió la franja se va sola: la cocina no toca nada
 *   · nada se sale de su tarjeta, en el escritorio y en el móvil
 */
const TPV = 'http://localhost:5178/';
/** Aquí no hay toque al segundo: la pantalla vuelve a preguntar cada treinta segundos. */
const LO_QUE_TARDA = 45_000;

test('la cocina ve lo que cambia, con lo de antes tachado', async ({ page, request }, info) => {
  test.slow();
  await cuentaNueva(page, request, `cambios-${unico(info)}@correo-de-prueba.com`, 'Bar Cambios');
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';

  // ── La carta y la sala, por la API ──
  const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
    request,
    token,
    'crear_seccion',
    { nombre: 'Principales' },
  );
  const nombres = ['Entrecot', 'Lubina', 'Croquetas', 'Bravas', 'Ensalada'] as const;
  const { creados } = await ejecutarEnLaApi<{ creados: { platoId: string }[] }>(
    request,
    token,
    'crear_platos',
    {
      seccion_id: seccionId,
      platos: nombres.map((nombre) => ({ nombre, precio_centimos: 1200 })),
    },
  );
  const plato = Object.fromEntries(nombres.map((n, i) => [n, creados[i]?.platoId ?? '']));
  await ejecutarEnLaApi(request, token, 'cambiar_plato', {
    plato_id: plato['Ensalada'],
    version: 1,
    alergenos: ['frutos_de_cascara'],
  });
  const yo = await consultarEnLaApi<{ local: { id: string } }>(request, token, 'quien_soy');
  const { llave, tuPinNuevo: pin } = await ejecutarEnLaApi<{ llave: string; tuPinNuevo: string }>(
    request,
    token,
    'vincular_el_primer_aparato',
    { local_id: yo.local.id, funcion: 'caja', nombre: 'Caja 1', cajon_nuevo: 'Cajón 1' },
  );
  const sinSesion = async <T>(orden: string, data: Record<string, unknown>) =>
    (
      (await (
        await request.post(`${API}/v1/comandos/${orden}`, {
          headers: { 'x-idempotencia': `${orden}-${crypto.randomUUID()}` },
          data,
        })
      ).json()) as { datos: T }
    ).datos;
  const { turno } = await sinSesion<{ turno: string }>('entrar_con_pin', { llave, pin });
  const caja = `tpv.${turno}.${llave}`;
  const hacer = <T = unknown>(orden: string, entrada: Record<string, unknown>) =>
    ejecutarEnLaApi<T>(request, caja, orden, entrada);
  const { zonaId } = await hacer<{ zonaId: string }>('crear_zona_de_sala', { nombre: 'Salón' });
  const mesa = async (nombre: string) =>
    (await hacer<{ mesaId: string }>('crear_mesa', { zona_id: zonaId, nombre, plazas: 4 })).mesaId;
  const mandar = async (
    enLaMesa: string,
    que: readonly { plato: (typeof nombres)[number]; cantidad?: number; nota?: string }[],
  ) => {
    const cuenta = crypto.randomUUID();
    await hacer('abrir_mesa', { cuenta_id: cuenta, mesa_id: await mesa(enLaMesa), personas: 2 });
    const lineas = que.map(({ plato: p, ...lo }) => ({
      id: crypto.randomUUID(),
      plato_id: plato[p],
      pase: 1,
      ...lo,
    }));
    await hacer('mandar_a_cocina', { cuenta_id: cuenta, platos: lineas });
    return { cuenta, lineas: lineas.map((l) => l.id) };
  };
  const cuatro = await mandar('4', [
    { plato: 'Entrecot', nota: 'poco hecho' },
    { plato: 'Lubina' },
  ]);
  const nueve = await mandar('9', [{ plato: 'Croquetas' }, { plato: 'Ensalada', cantidad: 2 }]);
  const dos = await mandar('2', [{ plato: 'Ensalada' }, { plato: 'Entrecot' }]);
  const cinco = await mandar('5', [{ plato: 'Entrecot', cantidad: 2 }, { plato: 'Lubina' }]);
  const terraza = await mesa('Terraza 12');

  // ── La pantalla de cocina ──
  const { codigo } = await hacer<{ codigo: string }>('sacar_codigo_para_vincular', {
    funcion: 'cocina',
    nombre: 'Pantalla de cocina',
  });
  const pantalla = await sinSesion<{ llave: string }>('vincular_con_codigo', { codigo });
  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((suLlave) => {
    window.localStorage.setItem('estook.tpv.llave', suLlave);
  }, pantalla.llave);
  await abrirSinQueSeCaiga(page, TPV);
  const laTarjeta = (nombre: string) => page.getByRole('article', { name: nombre, exact: true });
  await expect(laTarjeta('Mesa 4').getByText('poco hecho')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/^CAMBIO/)).toHaveCount(0);

  // ── Los cuatro cambios ──
  await hacer('cambiar_plato_de_la_mesa', { linea_id: cuatro.lineas[0], nota: 'muy hecho' });
  await hacer('cambiar_un_plato', {
    linea_id: nueve.lineas[0],
    por: { id: crypto.randomUUID(), plato_id: plato['Bravas'] },
    estaba_hecho: false,
  });
  await hacer('cambiar_las_alergias', {
    cuenta_id: dos.cuenta,
    alergenos: ['frutos_de_cascara'],
  });
  await hacer('cambiar_de_mesa', { cuenta_id: cinco.cuenta, mesa_id: terraza });

  const tachado = (nombre: string, texto: string) =>
    laTarjeta(nombre).locator('s').filter({ hasText: texto });
  await expect(laTarjeta('Mesa Terraza 12').getByText(/^CAMBIO DE MESA/)).toBeVisible({
    timeout: LO_QUE_TARDA,
  });
  await expect(tachado('Mesa Terraza 12', '5')).toBeVisible();
  await expect(laTarjeta('Mesa 4').getByText(/· ahora$/)).toBeVisible();
  await expect(tachado('Mesa 4', 'poco hecho')).toBeVisible();
  await expect(laTarjeta('Mesa 4').getByText('muy hecho')).toBeVisible();
  // Un plato por otro, en una sola fila.
  await expect(tachado('Mesa 9', 'Croquetas')).toBeVisible();
  await expect(laTarjeta('Mesa 9').getByRole('button', { name: /Bravas/ })).toBeVisible();
  await expect(laTarjeta('Mesa 9').getByRole('button', { name: /^1\s*Croquetas$/ })).toHaveCount(0);
  await expect(laTarjeta('Mesa 2').getByText(/^ALERGIA NUEVA/)).toBeVisible();
  await expect(laTarjeta('Mesa 2').getByText('LLEVA FRUTOS SECOS')).toBeVisible();
  // Las cuatro laten, y nada se sale de su tarjeta ni de la pantalla.
  await expect(page.locator('.late-el-cambio')).toHaveCount(4);
  expect(
    await page.evaluate(() => {
      const seSale = Array.from(document.querySelectorAll('article')).some((a) =>
        Array.from(a.querySelectorAll('p, h2, s, span')).some((x) => {
          const c = x.getBoundingClientRect();
          const t = a.getBoundingClientRect();
          return c.width > 0 && (c.right > t.right + 1 || c.left < t.left - 1);
        }),
      );
      return seSale || document.documentElement.scrollWidth > window.innerWidth;
    }),
  ).toBe(false);
  const fotos = process.env['FOTOS_DE_LOS_CAMBIOS'];
  if (fotos !== undefined) {
    await page.screenshot({ path: `${fotos}/cocina-${info.project.name}.png`, fullPage: true });
  }

  // Sale lo que cambió, y su aviso se va solo; lo demás sigue en marcha.
  await laTarjeta('Mesa 4')
    .getByRole('button', { name: /Entrecot/ })
    .click();
  await expect(laTarjeta('Mesa 4').getByText(/^CAMBIO/)).toHaveCount(0, { timeout: LO_QUE_TARDA });
  await expect(laTarjeta('Mesa 4').getByRole('button', { name: /Lubina/ })).toBeVisible();
});
