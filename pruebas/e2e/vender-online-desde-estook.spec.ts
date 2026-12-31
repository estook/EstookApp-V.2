import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { APP, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';
import { loQueSeSale, unLocalParaVenderOnline } from './una-tienda-online.ts';

/**
 * **Los pedidos online, desde Estook** (0262 y 0265; la maqueta aprobada `docs/maquetas/pedidos-online.html`),
 * en Carta › Carta online:
 *
 *   · la primera vez, con qué platos se empieza: nada sale a la venta sin decirlo el local
 *   · «Pedidos online»: solo lo que se vende, con su precio, que se cambia tocándolo; la entrega, el envase
 *   · «Elegir platos»: se quita uno, o una sección entera, y cambia en su pestaña
 *   · «Integrar en tu web»: el color, el texto del botón y el código que se copia
 *   · «Tu QR y tu web»: «Pedir para llevar» abre la tienda desde la carta
 *
 * En el ordenador se hace todo; en un móvil se vuelve a mirar, y nada se sale en ningún ancho.
 */
const ANCHOS = [
  { nombre: 'movil', width: 375, height: 812 },
  { nombre: 'pequeno', width: 320, height: 640 },
  { nombre: 'tableta', width: 820, height: 1180 },
] as const;

const laFoto = (nombre: string) =>
  readFileSync(
    new URL(`../../apps/app/public/nuestras-fotos/${nombre}.webp`, import.meta.url),
  ).toString('base64');

test('vender online: empezar, elegir platos, el precio, la entrega y ponerla en su web', async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);
  test.skip(info.project.name !== 'escritorio', 'Mira los demás anchos ella misma');
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  const foto = async (de: Page, paso: string) => {
    if (process.env['CAPTURAS_DE_LA_TIENDA'] === undefined) return;
    await de.waitForTimeout(400);
    await de.screenshot({ path: `${process.env['CAPTURAS_DE_LA_TIENDA']}/${paso}.png` });
  };
  const bar = await unLocalParaVenderOnline(page, info, 'Casa Lola');
  const { request } = page;
  for (const [plato, cual] of [
    ['Empanadillas caseras', 'empanadillas'],
    ['Hamburguesa', 'hamburguesa-con-queso'],
  ] as const) {
    await ejecutarEnLaApi(request, bar.token, 'poner_foto_de_plato', {
      plato_id: bar.platos[plato],
      tipo: 'image/webp',
      foto: laFoto(cual),
      miniatura: laFoto(`${cual}-mini`),
    });
  }
  const miTienda = () =>
    consultarEnLaApi<{
      ajustes: {
        color: string | null;
        boton: string;
        aDomicilio: boolean;
        codigosPostales: string[];
        envase: { como: string; centimos: number };
      };
      envio: { envioCentimos: number | null };
      secciones: { platos: { nombre: string; va: boolean; precio: number; aMano: boolean }[] }[];
    }>(request, bar.token, 'mi_tienda_online');
  const elPlato = async (nombre: string) =>
    (await miTienda()).secciones.flatMap((s) => s.platos).find((p) => p.nombre === nombre);

  // ── La primera vez ──
  await abrirSinQueSeCaiga(page, `${APP}#/carta/carta-online`);
  await expect(page.getByRole('region', { name: 'Tu enlace y tu QR' })).toBeVisible({
    timeout: 20_000,
  });
  // Sin tienda empezada, «Para llevar» sigue diciendo su envío y su mínimo, como siempre.
  const botones = page.getByRole('region', { name: 'Los botones' });
  await expect(botones.getByRole('switch', { name: 'Para llevar', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Lo que vendes fuera del local' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Pedidos online' }).click();
  const primera = page.getByRole('region', { name: 'Con qué platos empiezas' });
  await expect(primera).toContainText('3 platos. Luego quitas los que no quieras');
  // Sin Uber, no se ofrece empezar con los de Uber.
  await expect(primera.getByRole('button', { name: /Uber Eats/ })).toHaveCount(0);
  await foto(page, 'app-1-primera');
  await primera.getByRole('button', { name: /Con toda la carta/ }).click();

  // ── La lista y el precio ──
  const lista = page.getByRole('region', { name: 'Lo que vendes online' });
  await expect(lista.getByRole('group', { name: 'Para empezar' })).toContainText(
    'Empanadillas caseras',
    { timeout: 15_000 },
  );
  await expect(page.getByRole('region', { name: 'Tu tienda online' })).toContainText('Abierta');
  await page.getByLabel('Lo que sube el precio online').selectOption('10');
  await expect(lista.getByRole('button', { name: /^Hamburguesa: 13,80/ })).toBeVisible({
    timeout: 10_000,
  });
  await lista.getByRole('button', { name: /^Hamburguesa: / }).click();
  await lista.getByLabel('Precio de Hamburguesa online').fill('14,5');
  await lista.getByLabel('Precio de Hamburguesa online').press('Enter');
  await expect(lista.getByRole('button', { name: /^Hamburguesa: 14,50.*, fijo/ })).toBeVisible({
    timeout: 10_000,
  });
  // Vacío, vuelve a la regla.
  await lista.getByRole('button', { name: /^Hamburguesa: / }).click();
  await lista.getByLabel('Precio de Hamburguesa online').fill('');
  await lista.getByLabel('Precio de Hamburguesa online').press('Enter');
  await expect(lista.getByRole('button', { name: /^Hamburguesa: 13,80[^,]*\. Cam/ })).toBeVisible({
    timeout: 10_000,
  });
  await lista.getByRole('button', { name: /^Hamburguesa: / }).click();
  await lista.getByLabel('Precio de Hamburguesa online').fill('14,5');
  await lista.getByLabel('Precio de Hamburguesa online').press('Enter');

  // ── La entrega, el envase y el horario ──
  const entrega = page.getByRole('region', { name: 'Entrega' });
  await entrega.getByRole('switch', { name: 'A domicilio' }).click();
  await expect(entrega).toContainText('Sin ninguno no se puede pedir a domicilio.');
  await entrega.getByLabel('Precio del envío').fill('2,5');
  await entrega.getByLabel('Precio del envío').press('Tab');
  await entrega.getByLabel(/Códigos postales/).fill('48002 48001, 99');
  await entrega.getByLabel(/Códigos postales/).press('Tab');
  await expect(entrega.getByLabel(/Códigos postales/)).toHaveValue('48001, 48002');
  await expect(entrega).not.toContainText('Sin ninguno');
  const envase = page.getByRole('region', { name: 'Envase' });
  await envase.getByRole('radio', { name: 'Por pedido' }).click();
  await envase.getByLabel('Precio del envase').fill('0,5');
  await envase.getByLabel('Precio del envase').press('Tab');
  await expect
    .poll(async () => {
      const t = await miTienda();
      return [
        t.ajustes.aDomicilio,
        t.envio.envioCentimos,
        t.ajustes.codigosPostales,
        t.ajustes.envase,
      ];
    })
    .toEqual([true, 250, ['48001', '48002'], { como: 'pedido', centimos: 50 }]);
  await entrega.getByRole('button', { name: /Horario/ }).click();
  const horario = page.getByRole('dialog', { name: 'Cuándo se puede pedir' });
  await horario.getByRole('switch').press('Space');
  await expect(horario.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  await horario.getByRole('button', { name: 'Viernes: cerrado. Abrir' }).click();
  await expect(horario.getByLabel('Viernes, turno 1: abre')).toHaveValue('13:00');
  await foto(page, 'app-2-horario');
  await horario.getByRole('button', { name: 'Cancelar' }).click();
  await foto(page, 'app-2-online');

  // ── Elegir platos ──
  await page.getByRole('button', { name: 'Elegir platos' }).first().click();
  const todosLosDeEmpezar = page.getByRole('checkbox', {
    name: 'Para empezar, todos en Pedidos online',
  });
  await expect(todosLosDeEmpezar).toBeChecked();
  await page.getByRole('checkbox', { name: 'Croquetas de jamón en Pedidos online' }).click();
  await expect(todosLosDeEmpezar).toHaveAttribute('aria-checked', 'mixed');
  await expect.poll(async () => (await elPlato('Croquetas de jamón'))?.va).toBe(false);
  await foto(page, 'app-3-elegir');
  await page.getByLabel('Buscar un plato').fill('jamon');
  await expect(page.getByRole('checkbox', { name: /^Empanadillas/ })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: /^Croquetas/ })).toBeVisible();
  await page.getByRole('button', { name: 'Volver a Pedidos online' }).click();
  await expect(lista).toContainText('1 de tu carta no se vende aquí');
  await expect(lista).not.toContainText('Croquetas');

  // ── Integrar en tu web ──
  await page.getByRole('button', { name: 'Integrar en tu web' }).click();
  await page.getByRole('radio', { name: 'Rojo' }).click();
  await page.getByRole('radio', { name: 'Para llevar' }).click();
  const codigo = page.locator('[data-codigo]');
  await expect(codigo).toContainText(`data-estook-pedir="${bar.direccion}"`);
  await expect(codigo).toContainText('data-texto="Para llevar" data-color="#c0271a"');
  await expect
    .poll(async () => {
      const { ajustes } = await miTienda();
      return [ajustes.color, ajustes.boton];
    })
    .toEqual(['#c0271a', 'Para llevar']);
  await foto(page, 'app-4-web');
  await page.getByRole('radio', { name: 'Dentro de una página', exact: true }).click();
  await expect(codigo).toContainText('data-forma="dentro"');
  await foto(page, 'app-5-dentro');
  await page.getByRole('radio', { name: /^Google/ }).click();
  await expect(codigo).toHaveText(`estook.com/pedir/${bar.direccion}?por=google`);
  // Al bajar, la vista se queda a la vista: debajo de la barra de arriba, y no detrás.
  await page.getByRole('region', { name: /^3 · / }).scrollIntoViewIfNeeded();
  const vista = await page.locator('[data-vista]').boundingBox();
  const barra = await page.getByRole('banner').first().boundingBox();
  expect(vista?.y ?? 0).toBeGreaterThanOrEqual((barra?.y ?? 0) + (barra?.height ?? 0));
  await foto(page, 'app-6-google');
  await page.getByRole('radio', { name: /^Tu enlace/ }).click();
  await foto(page, 'app-7-enlace');
  await page.getByRole('radio', { name: /^Un QR/ }).click();
  const bajado = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar el QR' }).click();
  expect((await bajado).suggestedFilename()).toBe(`qr-pedir-${bar.direccion}.png`);
  await foto(page, 'app-8-qr');

  // ── Tu QR y tu web: la carta lleva a la tienda ──
  await abrirSinQueSeCaiga(page, `${APP}#/carta/carta-online`);
  await expect(page.getByRole('region', { name: 'Lo que vendes fuera del local' })).toContainText(
    '2 online',
  );
  const pedir = botones.getByRole('switch', { name: /^Pedir para llevar/ });
  await pedir.click();
  await expect(pedir).toBeChecked();
  await expect(
    page
      .getByRole('complementary', { name: 'Así la ve tu cliente' })
      .getByRole('link', { name: 'Pedir para llevar' }),
  ).toHaveAttribute('href', `https://estook.com/pedir/${bar.direccion}?por=qr`);
  await foto(page, 'app-9-qr-y-web');
  await page
    .getByRole('region', { name: 'Qué se enseña' })
    .getByRole('button', { name: 'Cambiar' })
    .click();
  await foto(page, 'app-9-hoja');

  // ── En los demás anchos ──
  for (const { nombre, ...tamano } of ANCHOS) {
    await page.setViewportSize(tamano);
    for (const en of ['', '?en=online', '?en=elegir&desde=online', '?en=integrar']) {
      await abrirSinQueSeCaiga(page, `${APP}#/carta/carta-online${en}`);
      await recargarSinQueSeCaiga(page);
      await expect(
        page
          .getByRole('region', { name: /^(Tu enlace y tu QR|Tu tienda online|1 · Tu marca)$/ })
          .or(page.getByRole('heading', { name: 'Elegir platos' }))
          .first(),
      ).toBeVisible({ timeout: 15_000 });
      expect(await loQueSeSale(page), `${nombre} ${en}`).toEqual([]);
      await foto(page, `app-${nombre}-${en.replace(/\W+/g, '') || 'qr'}`);
      if (en === '?en=online' && nombre !== 'tableta') {
        await page.getByRole('radio', { name: 'Entrega, envase y pago' }).click();
        await expect(page.getByRole('region', { name: 'Envase' })).toBeVisible();
        expect(await loQueSeSale(page), `${nombre}, la entrega`).toEqual([]);
        await foto(page, `app-${nombre}-entrega`);
      }
    }
  }
  expect(errores).toEqual([]);
});
