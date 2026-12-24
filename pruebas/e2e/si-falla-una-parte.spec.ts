import { expect, test } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';
import { LA_PUERTA, verLasMesas } from './la-puerta-del-tpv.ts';

/**
 * **Si falla una parte, las demás siguen** (la parte 4 de la auditoría, 4.18; 0216). Se hace fallar cada
 * lectura del TPV por separado: su pantalla lo dice, ninguna se queda «Cargando» para siempre, y la barra
 * de arriba sigue ahí para ir a otro sitio.
 */

const TPV = 'http://localhost:5178/';
const EL_FALLO = {
  codigo: 'fallo_nuestro',
  quePasa: 'Ha fallado algo nuestro.',
  queSePuedeHacer: 'Prueba otra vez.',
  boton: null,
};

test('si falla una lectura, su pantalla lo dice y lo demás del TPV sigue (0216)', async ({
  page,
  request,
}, info) => {
  test.slow();
  await cuentaNueva(page, request, `falla-${unico(info)}@correo-de-prueba.com`, 'Bar Aguanta');
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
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
    mesa_id: mesaId,
    personas: 2,
  });

  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, llave);
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  await page.keyboard.type(pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click();
  await verLasMesas(page);

  // Las lecturas viajan juntas, menos la primera: se cambia solo la contestación de la que tiene que fallar.
  let falla = '';
  await page.route('**/v1/consultas/**', (ruta) =>
    falla !== '' && ruta.request().url().includes(`/consultas/${falla}`)
      ? ruta.fulfill({
          status: 500,
          headers: { 'access-control-allow-origin': '*' },
          json: { error: EL_FALLO },
        })
      : ruta.fallback(),
  );
  await page.route('**/v1/consultas/varias', async (ruta) => {
    const { consultas } = ruta.request().postDataJSON() as {
      consultas: readonly { nombre: string }[];
    };
    if (!consultas.some((c) => c.nombre === falla)) return ruta.continue();
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.json()) as { datos: unknown[] };
    return ruta.fulfill({
      response: respuesta,
      json: {
        ...cuerpo,
        datos: cuerpo.datos.map((d, i) =>
          consultas[i]?.nombre === falla ? { error: EL_FALLO } : d,
        ),
      },
    });
  });

  const LO_DICE = /Ha fallado algo nuestro|No se ha podido leer la caja/;
  for (const [donde, lectura] of [
    [`mesa/${cuentaId}`, 'la_carta_de_la_sala'],
    ['caja/retirar', 'la_caja'],
    ['ajustes/caja', 'la_caja'],
    ['ajustes/cobros', 'la_caja'],
    ['ajustes/cocina', 'la_cocina_y_la_barra'],
    ['ajustes/integraciones', 'las_integraciones'],
    ['ajustes/reservas', 'los_ajustes_de_reservas'],
  ] as const) {
    await test.step(`${donde} sin ${lectura}`, async () => {
      falla = lectura;
      // Sin la copia de otra vez: con ella ni se nota.
      await page.evaluate(() => {
        for (const clave of Object.keys(window.localStorage)) {
          if (clave.startsWith('estook.tpv.copia')) window.localStorage.removeItem(clave);
        }
      });
      await abrirSinQueSeCaiga(page, `${TPV}#/${donde}`);
      await recargarSinQueSeCaiga(page);
      await expect(page.getByText(LO_DICE).locator('visible=true').first()).toBeVisible({
        timeout: 20_000,
      });
      await expect(page.getByText(/^Cargando/).locator('visible=true')).toHaveCount(0);
    });
  }

  // Y con eso fallando, la sala sigue.
  await abrirSinQueSeCaiga(page, `${TPV}#/`);
  await expect(page.getByRole('button', { name: /^Mesa 1: / }).first()).toBeVisible({
    timeout: 15_000,
  });
});
