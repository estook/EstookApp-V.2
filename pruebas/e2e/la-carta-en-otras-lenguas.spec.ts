import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga, vigilarLosErrores } from './abrir.ts';
import { APP, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';
import { loQueSeSale, unLocalParaVenderOnline } from './una-tienda-online.ts';
import {
  LENGUAS_A_TRADUCIR,
  LENGUAS_DE_LA_CARTA,
  type LenguaTraducida,
} from '../../packages/dominio/src/pedir-online.ts';
import { DISENOS_DE_LA_CARTA } from '../../packages/dominio/src/la-carta-online.ts';
import { laFrase } from '../../packages/dominio/src/frases-de-la-tienda.ts';

/**
 * **La carta y la tienda en catalán, gallego y euskera** (0266):
 *
 *   · el local las pone en «Los idiomas de tu carta», y corrige lo que quiera
 *   · la carta del QR sale en la del móvil, se cambia arriba y **cabe en 320 de ancho en las cinco**
 *   · la tienda online, igual, y el pedido se sigue en su lengua
 */
const CARTA = 'http://localhost:5175';

test('el local pone el catalán, el gallego y el euskera, y su cliente los lee', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(240_000);
  test.skip(info.project.name !== 'escritorio', 'Lo del cliente ya se mira a lo ancho de un móvil');
  const foto = async (de: Page, paso: string) => {
    if (process.env['CAPTURAS_DE_LA_TIENDA'] === undefined) return;
    await de.screenshot({ path: `${process.env['CAPTURAS_DE_LA_TIENDA']}/${paso}.png` });
  };
  const bar = await unLocalParaVenderOnline(page, info, 'Casa Lola');
  const { request } = page;
  await ejecutarEnLaApi(request, bar.token, 'empezar_la_tienda_online', { con: 'todo' });

  // ── El local las pone ───────────────────────────────────────────────────────
  await page.setViewportSize({ width: 1280, height: 800 });
  await abrirSinQueSeCaiga(page, `${APP}#/carta/carta-online`);
  const ensena = page.getByRole('region', { name: 'Qué se enseña' });
  await expect(ensena).toContainText('en castellano e inglés', { timeout: 15_000 });
  await ensena.getByRole('button', { name: 'Cambiar' }).click();
  const hoja = page.getByRole('dialog', { name: 'Qué se enseña en el QR' });
  const lenguas = hoja.getByRole('region', { name: 'Los idiomas de tu carta' });
  for (const lengua of ['Catalán', 'Gallego', 'Euskera']) {
    await lenguas.getByRole('switch', { name: lengua }).click();
    await expect(
      lenguas.getByRole('button', { name: `Revisar la traducción al ${lengua.toLowerCase()}` }),
    ).toBeVisible();
  }
  await foto(page, 'lenguas-01-elegir');

  // Y corrige una: queda como suya, y no se mezcla con las demás.
  await lenguas.getByRole('button', { name: 'Revisar la traducción al catalán' }).click();
  const revisar = page.getByRole('dialog', { name: 'La carta en catalán' });
  await expect(revisar.getByText('CATALÀ')).toBeVisible();
  await revisar.getByLabel('Hamburguesa, en catalán').fill('Hamburguesa de vedella');
  await foto(page, 'lenguas-02-revisar');
  await revisar.getByRole('button', { name: 'Guardar' }).click();
  await expect(revisar).toHaveCount(0);
  await expect(ensena).toContainText('en castellano, catalán, gallego, euskera e inglés');
  const leida = await consultarEnLaApi<{
    otras: Record<string, { textos: { es: string; en: string | null; corregida: boolean }[] }>;
  }>(request, bar.token, 'la_carta_online');
  const suya = (l: string) => leida.otras[l]?.textos.find((t) => t.es === 'Hamburguesa');
  expect(suya('ca')).toMatchObject({ en: 'Hamburguesa de vedella', corregida: true });
  expect(suya('gl')?.corregida).toBe(false);

  // ── La carta del QR, en el móvil del cliente ────────────────────────────────
  const otro = await browser.newContext({
    viewport: { width: 320, height: 640 },
    locale: 'ca-ES',
    hasTouch: true,
  });
  const movil = await otro.newPage();
  const errores = vigilarLosErrores(movil);
  const ajustes = {
    abre: 'estook',
    ocultas: [],
    menu_del_dia: true,
    alergenos: true,
    agotados: true,
    idiomas: true,
    idiomas_elegidos: [...LENGUAS_A_TRADUCIR],
    boton_reservar: true,
    boton_alergenos: true,
    boton_llamar: true,
    boton_web: true,
    para_llevar: true,
    envio_centimos: 250,
    pedido_minimo_centimos: 1500,
  };
  const ELEGIR: Record<LenguaTraducida | 'es', string> = {
    es: 'Cambiar el idioma',
    ca: "Canvia l'idioma",
    gl: 'Cambiar o idioma',
    eu: 'Aldatu hizkuntza',
    en: 'Change language',
  };
  const PLATOS: Record<LenguaTraducida | 'es', RegExp> = {
    es: /^Ver \d+ platos$/,
    ca: /^Mostra \d+ plats$/,
    gl: /^Ver \d+ pratos$/,
    eu: /^Ikusi \d+ plater$/,
    en: /^Show \d+ dishes$/,
  };
  const FILTRO: Record<LenguaTraducida | 'es', RegExp> = {
    es: /^alérgenos/i,
    ca: /^al·lèrgens/i,
    gl: /^alérxenos/i,
    eu: /^alergenoak/i,
    en: /^allergens/i,
  };
  for (const diseno of DISENOS_DE_LA_CARTA) {
    await ejecutarEnLaApi(request, bar.token, 'guardar_la_carta_online', { diseno, ...ajustes });
    await abrirSinQueSeCaiga(movil, `${CARTA}/carta/${bar.direccion}`);
    // En el idioma del móvil, sin tocar nada.
    await expect(movil.locator('.co')).toHaveAttribute('lang', 'ca');
    await expect(movil.getByText('Hamburguesa de vedella').first()).toBeVisible();
    let ahora: LenguaTraducida | 'es' = 'ca';
    for (const lengua of [...LENGUAS_DE_LA_CARTA].reverse()) {
      if (diseno === 'clasica') {
        const nombre = { es: 'ESPAÑOL', ca: 'CATALÀ', gl: 'GALEGO', eu: 'EUSKARA', en: 'ENGLISH' };
        await movil.getByRole('button', { name: nombre[lengua], exact: true }).click();
      } else {
        await movil.getByLabel(ELEGIR[ahora]).selectOption(lengua);
      }
      ahora = lengua;
      await expect(movil.locator('.co')).toHaveAttribute('lang', lengua);
      expect(await loQueSeSale(movil), `${diseno}, ${lengua}`).toEqual([]);
      await foto(movil, `lenguas-qr-${diseno}-${lengua}`);
      // Los alérgenos, con su nombre en cada lengua.
      await movil.getByRole('button', { name: FILTRO[lengua] }).first().click();
      await expect(movil.getByRole('button', { name: PLATOS[lengua] })).toBeVisible();
      expect(await loQueSeSale(movil), `filtro, ${diseno}, ${lengua}`).toEqual([]);
      if (diseno === 'con_fotos') await foto(movil, `lenguas-filtro-${lengua}`);
      await movil.getByRole('button', { name: PLATOS[lengua] }).click();
    }
  }

  // ── La tienda online, y el pedido ───────────────────────────────────────────
  await abrirSinQueSeCaiga(movil, `${CARTA}/pedir/${bar.direccion}`);
  let ahora: LenguaTraducida | 'es' = 'ca';
  await expect(movil.getByText('Hamburguesa de vedella').first()).toBeVisible();
  for (const lengua of ['ca', 'gl', 'eu'] as const) {
    await movil.getByLabel(laFrase(ahora, 'idioma')).selectOption(lengua);
    ahora = lengua;
    expect(await loQueSeSale(movil), `tienda, ${lengua}`).toEqual([]);
    await foto(movil, `lenguas-tienda-${lengua}`);
    await movil
      .getByRole('button', {
        name: laFrase(lengua, 'anadir_este', { plato: 'Empanadillas caseras' }),
      })
      .first()
      .click();
    await movil.getByRole('button', { name: new RegExp(laFrase(lengua, 'ver_pedido')) }).click();
    await expect(movil.getByRole('heading', { name: laFrase(lengua, 'tu_pedido') })).toBeVisible();
    expect(await loQueSeSale(movil), `tu pedido, ${lengua}`).toEqual([]);
    await foto(movil, `lenguas-pedido-${lengua}`);
    if (lengua !== 'eu') {
      await movil
        .getByRole('button', { name: laFrase(lengua, 'seguir') })
        .first()
        .click();
    }
  }
  await movil.getByLabel(laFrase('eu', 'nombre'), { exact: true }).fill('Miren');
  await movil.getByLabel(laFrase('eu', 'telefono')).fill('600333444');
  await movil
    .getByRole('button', { name: /^Eskatu eta ordaindu/ })
    .last()
    .click();
  await expect(movil.getByRole('button', { name: laFrase('eu', 'cancelar') })).toBeVisible();
  expect(await loQueSeSale(movil)).toEqual([]);
  await foto(movil, 'lenguas-como-va-eu');
  // Al recargar, sigue en la que eligió, que no es la de su móvil.
  await recargarSinQueSeCaiga(movil);
  await expect(movil.locator('html')).toHaveAttribute('lang', 'eu');
  expect(errores()).toEqual([]);
  await otro.close();
});
