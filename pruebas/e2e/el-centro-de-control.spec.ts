import { expect, test, type Page } from '@playwright/test';
import { recargarSinQueSeCaiga } from './abrir.ts';
import {
  BAR_NORTE,
  CASA_PURA,
  DOS_DE_GESTION,
  LA_MARINA,
  LOS_CINCO,
  LOS_VEINTE,
  VEINTE_MEZCLADOS,
  conLosDeLaMaqueta,
  sinCostes,
  sinDinero,
  type LoQueSeContesta,
} from './el-centro-de-la-maqueta.ts';
import { elBotonDeVolver, entrarEnElRestaurante, entrarEnLaApp, irA } from './en-la-app.ts';

/**
 * **El Centro de control** (0230): lo que ve y hace quien lleva más de un restaurante, en los tres anchos.
 *
 * Con los restaurantes de la maqueta, lo que se dice y dónde sale. Y con los de verdad de las pruebas, entrar
 * y volver. Lo que calcula el servidor, en `base-de-datos/pruebas/el-centro-de-control.prueba.ts`.
 */
const AREA_MANAGER = 'ignacio@ejemplo.estook.com';

async function enSuCentro(page: Page, lo: LoQueSeContesta, ruta = ''): Promise<void> {
  await conLosDeLaMaqueta(page, lo);
  await entrarEnLaApp(page, AREA_MANAGER);
  if (ruta !== '') await irA(page, ruta);
}

const loDe = (page: Page) => page.getByRole('main');
const enElMovil = (page: Page) => (page.viewportSize()?.width ?? 0) < 768;

/** Nada se sale de la pantalla por la derecha. */
async function nadaSeSale(page: Page): Promise<void> {
  const deMas = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(deMas).toBeLessThanOrEqual(0);
}

test('con cinco: las cifras del grupo, los que necesitan atención con su porqué, y todos', async ({
  page,
}) => {
  await enSuCentro(page, { restaurantes: LOS_CINCO });
  const lo = loDe(page);
  await expect(lo).toContainText('7.825 €');
  await expect(lo).toContainText('60,3 %');

  const atencion = page.getByRole('region', { name: /^Necesitan atención/ });
  await expect(atencion).toContainText('El género se ha ido al 38 %');
  await expect(atencion).toContainText('Vende un 22 % menos que un viernes normal a esta hora');
  if (!enElMovil(page)) await expect(atencion).toContainText('Su media es el 31 %');

  const todos = page.getByRole('region', { name: 'Todos los restaurantes' });
  for (const { nombre } of LOS_CINCO) await expect(todos).toContainText(nombre);
  await expect(todos).toContainText(/bre a las 19:00/);
  await nadaSeSale(page);
});

test('con dos: cara a cara, y los dos juntos debajo', async ({ page }) => {
  await enSuCentro(page, { restaurantes: [LA_MARINA, BAR_NORTE] });
  const cara = page.getByRole('region', { name: 'Los dos, cara a cara' });
  await expect(cara.getByRole('columnheader')).toHaveCount(2);
  await expect(cara).toContainText('1.310 €');
  await expect(cara).toContainText('2.470 €');
  await expect(loDe(page)).toContainText('3.780 €');
  await expect(cara.getByRole('button', { name: /^Entrar en / })).toHaveCount(2);
  await nadaSeSale(page);
});

test('con veinte: se ven tres de los que necesitan atención, se filtra por zona y se busca', async ({
  page,
}) => {
  await enSuCentro(page, { restaurantes: LOS_VEINTE });
  const atencion = page.getByRole('region', { name: /^Necesitan atención/ });
  await expect(atencion).not.toContainText('Paseo');
  await atencion.getByRole('button', { name: 'Ver los otros 2' }).click();
  await expect(atencion).toContainText('Paseo');

  if (enElMovil(page)) {
    const los = page.getByRole('region', { name: 'Los 20' });
    await los.getByLabel('De qué zona').selectOption('Castellón');
    await expect(los.getByRole('button')).toHaveCount(4);
  } else {
    const todos = page.getByRole('region', { name: 'Todos los restaurantes' });
    await todos.getByRole('button', { name: 'Castellón · 4' }).click();
    await expect(todos.getByRole('button', { name: /^Entrar en / })).toHaveCount(4);
    await todos.getByRole('button', { name: 'Todos · 20' }).click();
    await todos.getByLabel('Buscar en la lista').fill('canovas');
    await expect(todos.getByRole('button', { name: /^Entrar en / })).toHaveCount(1);
  }
  await nadaSeSale(page);
});

test('en Gestión: el total de ayer, su plan, y a quién le falta, con su botón para ponerlo', async ({
  page,
}) => {
  await enSuCentro(page, { restaurantes: DOS_DE_GESTION });
  const atencion = page.getByRole('region', { name: /^Necesita atención/ });
  await expect(atencion).toContainText('Faltan los totales del miércoles y del jueves');
  await expect(atencion.getByRole('button', { name: /^Ponerlos/ })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Ayer' })).toBeChecked();
  await expect(loDe(page)).toContainText('2.310 €');
  // Nada de lo que Gestión no sabe: ni mesas, ni comparar con un viernes a esta hora.
  await expect(loDe(page)).not.toContainText(/[Mm]esa|normal|Vendido hoy/);
  if (!enElMovil(page)) {
    await expect(page.getByRole('row', { name: /El Horno/ })).toContainText('Sin poner');
    await expect(page.getByRole('columnheader', { name: 'Plan' })).toBeVisible();
  }
  await nadaSeSale(page);
});

test('veinte con planes mezclados: cada uno dice el suyo, y los que faltan salen arriba', async ({
  page,
}) => {
  await enSuCentro(page, { restaurantes: VEINTE_MEZCLADOS });
  if (!enElMovil(page)) {
    await expect(loDe(page)).toContainText('18 de 20 con el total de ayer');
    await expect(page.getByRole('row', { name: /La Marina/ })).toContainText('Pro');
    await expect(page.getByRole('row', { name: /Elche/ })).toContainText('Gestión');
  }
  await expect(page.getByRole('region', { name: /^Necesitan atención/ })).toContainText('Grao');
  await nadaSeSale(page);
});

test('Comparar: una pregunta cada vez, y el mismo producto comprado a dos precios', async ({
  page,
}) => {
  await enSuCentro(page, { restaurantes: LOS_CINCO }, 'comparar');
  const lo = loDe(page);
  await expect(lo).toContainText(/[Mm]edia del grupo: 31,3 €/);
  await expect(lo).toContainText('Es del mismo proveedor');
  await expect(lo.getByRole('radio', { name: 'Género', exact: true })).toBeChecked();
  await lo.getByRole('radio', { name: 'Ventas', exact: true }).click();
  await expect(lo.getByRole('radio', { name: 'Ventas', exact: true })).toBeChecked();
  await expect(lo).not.toContainText('Es del mismo proveedor');
  await nadaSeSale(page);
});

test('Avisos y Chat, cada uno debajo de su restaurante', async ({ page }) => {
  await enSuCentro(page, { restaurantes: LOS_CINCO }, 'avisos');
  await expect(page.getByRole('region', { name: 'La Marina' }).getByRole('listitem')).toHaveCount(
    3,
  );
  await expect(page.getByRole('region', { name: 'Casa Pura' }).getByRole('listitem')).toHaveCount(
    2,
  );

  await irA(page, 'chat');
  await page
    .getByRole('region', { name: 'La Marina' })
    .getByRole('button', { name: 'Sala, 2 sin leer' })
    .click();
  // Siempre se ve en cuál se escribe.
  await expect(page.getByText('La Marina · 6 personas')).toBeVisible();
  await expect(page.getByPlaceholder('Escribe a Sala, en La Marina')).toBeVisible();
  await nadaSeSale(page);
});

test('Mi ficha, sin haber elegido: lo tuyo en todos y lo de cada restaurante', async ({ page }) => {
  await enSuCentro(page, { restaurantes: LOS_CINCO }, 'mi-ficha');
  const lo = loDe(page);
  await expect(lo.getByRole('heading', { name: 'Tuyo, en todos' })).toBeVisible();
  await expect(lo.getByText('Area manager · contrato y nóminas')).toHaveCount(5);
  await lo.getByRole('button', { name: 'Nombre, correo y foto' }).click();
  await expect(page.getByRole('dialog', { name: 'Tu cuenta' })).toBeVisible();
});

test('quien no ve los costes no tiene ni el hueco de género y personal', async ({ page }) => {
  await enSuCentro(page, { restaurantes: [LA_MARINA, BAR_NORTE].map(sinCostes) });
  const lo = loDe(page);
  await expect(lo).toContainText('Vendido hoy, en tus dos restaurantes');
  await expect(lo).not.toContainText('Género');
  await expect(lo).not.toContainText('Personal');
});

test('quien trabaja en dos y no ve dinero: dónde trabaja hoy, y ni un euro', async ({ page }) => {
  await enSuCentro(page, {
    nombre: 'Marcos',
    restaurantes: [
      { ...sinDinero(CASA_PURA), turnoDeHoy: { entra: '16:00', sale: '00:00' } },
      { ...sinDinero(BAR_NORTE), proximoTurno: { dia: '2026-12-27', entra: '12:00' } },
    ],
  });
  const lo = loDe(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hola, Marcos');
  await expect(lo).toContainText('De 16:00 a 00:00 · Cocina');
  await expect(lo).toContainText('Tu próximo turno: domingo, 12:00');
  await expect(lo).not.toContainText('€');
  await expect(
    page.getByRole('button', { name: 'Comparar' }).filter({ visible: true }),
  ).toHaveCount(0);
});

test('sin ningún restaurante todavía: qué falta y a quién pedírselo', async ({ page }) => {
  await enSuCentro(page, { restaurantes: [] });
  await expect(loDe(page)).toContainText('Todavía no llevas ningún restaurante');
  await expect(page.getByRole('link', { name: 'Escribir a Marta' })).toHaveAttribute(
    'href',
    /^mailto:marta@ejemplo\.com/,
  );
});

test('mientras cargan las cifras ya se puede entrar, y si fallan también', async ({ page }) => {
  await enSuCentro(page, { restaurantes: LOS_CINCO, como: 'no_contesta' });
  await expect(loDe(page).getByRole('button', { name: /La Terraza/ })).toBeEnabled();
  await page.unroute('**/v1/consultas/mis_restaurantes*');
  await conLosDeLaMaqueta(page, { restaurantes: LOS_CINCO, como: 'falla' });
  await recargarSinQueSeCaiga(page);
  await expect(page.getByRole('alert')).toContainText('No hemos podido leer tus restaurantes', {
    timeout: 20_000,
  });
  await expect(loDe(page).getByRole('button', { name: /La Terraza/ })).toBeEnabled();
});

test('uno que lleva rato sin mandar nada se dice, con la hora de lo suyo', async ({ page }) => {
  await enSuCentro(page, {
    restaurantes: [
      CASA_PURA,
      LA_MARINA,
      { ...BAR_NORTE, ahora: { ...BAR_NORTE.ahora, sinNoticiasDesde: '13:52' } },
    ],
  });
  await expect(loDe(page)).toContainText('Bar Norte no manda nada desde las 13:52');
  await expect(loDe(page)).toContainText('60,3 %');
});

test('sin conexión: se dice y se ve lo último que se supo', async ({ page, context }) => {
  // Una respuesta que ya venía de camino llega con la señal cortada, y no la da por vuelta (lección 421).
  let queLlegue: () => void = () => undefined;
  const seCorta = new Promise<void>((ya) => {
    queLlegue = ya;
  });
  await page.route('**/v1/consultas/mi_movil*', async (ruta) => {
    if (ruta.request().method() === 'OPTIONS') return ruta.fallback();
    const respuesta = await ruta.fetch();
    await seCorta;
    return ruta.fulfill({ response: respuesta });
  });
  const pedida = page.waitForRequest('**/v1/consultas/mi_movil*');
  await enSuCentro(page, { restaurantes: LOS_CINCO });
  await expect(loDe(page)).toContainText('7.825 €');
  await pedida;
  await context.setOffline(true);
  await expect(page.getByRole('alert')).toContainText('de las 14:20');
  const tarde = page.waitForResponse('**/v1/consultas/mi_movil*');
  queLlegue();
  await tarde;
  await page.waitForTimeout(500);
  await expect(page.getByRole('alert')).toContainText('de las 14:20');
  await expect(loDe(page)).toContainText('1.310 €');
  await context.setOffline(false);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

// ── Con los de verdad de las pruebas ─────────────────────────────────────────

test('se entra, y el botón de volver está en todas las pantallas y en el mismo sitio', async ({
  page,
}) => {
  await entrarEnLaApp(page, AREA_MANAGER);
  await entrarEnElRestaurante(page, 'Bar Puerto');
  const donde = async () => {
    await expect(elBotonDeVolver(page)).toHaveCount(1);
    const caja = await elBotonDeVolver(page).boundingBox();
    return { x: Math.trunc(caja?.x ?? -1), y: Math.trunc(caja?.y ?? -1) };
  };
  const enElPanel = await donde();
  for (const ruta of ['almacen', 'calendario', 'chat', 'ajustes', 'mi-ficha']) {
    await irA(page, ruta);
    expect(await donde(), ruta).toEqual(enElPanel);
  }
  await elBotonDeVolver(page).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Centro de control');
});

test('se vuelve a la pantalla del Centro desde la que se entró', async ({ page }) => {
  await entrarEnLaApp(page, AREA_MANAGER);
  await irA(page, 'comparar');
  if (enElMovil(page)) {
    await page
      .getByRole('button', { name: /Ir a un restaurante$/ })
      .filter({ visible: true })
      .click();
    await page
      .getByRole('dialog', { name: '¿A dónde vas?' })
      .getByRole('button', { name: /Bar Puerto/ })
      .click();
  } else {
    await page.getByRole('combobox', { name: 'Buscar un restaurante' }).fill('puerto');
    await page.keyboard.press('Enter');
  }
  await expect(
    page.getByRole('heading', { level: 1 }).filter({ hasText: 'Bar Puerto' }),
  ).toBeVisible({ timeout: 15_000 });
  await elBotonDeVolver(page).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Comparar');
});

test('una dirección de dentro de un restaurante, sin haber entrado en ninguno, lleva al Resumen', async ({
  page,
}) => {
  await entrarEnLaApp(page, AREA_MANAGER);
  await irA(page, 'almacen/compras');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Centro de control');
  await irA(page, 'cadena');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Centro de control');
});
