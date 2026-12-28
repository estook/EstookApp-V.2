import { expect, test, type Page } from '@playwright/test';
import { recargarSinQueSeCaiga } from './abrir.ts';
import { unico } from './cuenta-nueva.ts';
import { boton, configurar, mirar, teclear, unLocalPropio } from './el-appcc.ts';
import { conLosDeLaMaqueta, LOS_CINCO, LOS_VEINTE } from './el-centro-de-la-maqueta.ts';
import { consultarEnLaApi, ejecutarEnLaApi, entrarEnLaApp, irA } from './en-la-app.ts';

/**
 * El APPCC, para Sanidad (0236, entrega 3; 0239), con la pantalla delante: los papeles y las instrucciones, el
 * plan cuando cambia la carta, de un lote al plato y retirarlo, lo que se enseña en una inspección, el widget
 * del Panel y todos los restaurantes a la vez.
 */

/** Una hoja en blanco, como la que sale de una cámara. */
const UNA_FOTO = {
  name: 'papel.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
    'base64',
  ),
};

const vista = (page: Page, nombre: string) => page.getByRole('tab', { name: nombre }).click();

test('los papeles, las instrucciones y el plan cuando cambia la carta', async ({
  page,
  request,
}, info) => {
  test.slow();
  const token = await unLocalPropio(page, request, unico(info), 'pro');
  await irA(page, 'servicio/appcc/hoy');
  await configurar(page, { friendo: true });

  // Una instrucción sin leer sale en Hoy; se lee, y se va.
  const lavarse = page.getByRole('button', { name: /^Lavarse las manos/ });
  await lavarse.click();
  await expect(page.getByText('Se lee en 20 segundos.')).toBeVisible();
  await mirar(page, '10-3-instruccion');
  await boton(page, 'Leído').click();
  await expect(lavarse).toHaveCount(0);

  await vista(page, 'Papeles');
  await expect(page.getByRole('heading', { name: 'Del local' })).toBeVisible();
  await expect(
    page.getByText('El carné de manipulador ya no existe.', { exact: false }),
  ).toBeVisible();
  await mirar(page, '10-1-papeles');

  // El certificado de plagas, con su foto y a mano (aquí Fogón está apagado).
  await page.getByRole('button', { name: /^Certificado de plagas/ }).click();
  await mirar(page, '10-2-uno-sin-poner');
  await boton(page, 'Guardar el papel').click();
  await mirar(page, '10-2-foto');
  await page.getByLabel('Elegir un fichero').first().setInputFiles(UNA_FOTO);
  await expect(page.getByAltText('El papel que se va a guardar')).toBeVisible();
  await page.getByRole('button', { name: /^Cambiar empresa/ }).click();
  await page.getByLabel('Empresa', { exact: true }).fill('Control Levante');
  await mirar(page, '10-2-confirmar');
  await boton(page, 'Guardar').click();
  await expect(page.getByText(/^Control Levante · /)).toBeVisible();
  await page.getByRole('button', { name: /^Certificado de plagas/ }).click();
  await expect(page.getByRole('link', { name: 'Ver' })).toBeVisible();
  await mirar(page, '10-2-guardado');
  await page.keyboard.press('Escape');

  // Un plato nuevo con pescado crudo: el plan pide revisarlo.
  await page.getByRole('button', { name: /^El plan de autocontrol/ }).click();
  await expect(page.getByText(/^Versión 1/)).toBeVisible();
  await expect(page.getByText('Hay que revisarlo')).toHaveCount(0);
  const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
    request,
    token,
    'crear_seccion',
    { nombre: 'Entrantes' },
  );
  await ejecutarEnLaApi(request, token, 'crear_platos', {
    seccion_id: seccionId,
    platos: [{ nombre: 'Tartar de atún', precio_centimos: 1600 }],
  });
  await recargarSinQueSeCaiga(page);
  await expect(page.getByText('Tartar de atún: lleva pescado crudo')).toBeVisible();
  await mirar(page, '13-1-el-plan');
  await boton(page, 'Ver el cambio').click();
  await expect(page.getByText('Lleva pescado crudo. Esto cambia en el plan.')).toBeVisible();
  await mirar(page, '13-2-el-cambio');
  await boton(page, 'Cambiar algo').click();
  await mirar(page, '13-2-cambiar-algo');
  await boton(page, 'Aprobar versión 2').click();
  await expect(page.getByText(/^Versión 2/)).toBeVisible();
  await expect(page.getByText('Hay que revisarlo')).toHaveCount(0);

  // Y ahora se pide el papel del proveedor de pescado.
  await boton(page, 'Papeles').first().click();
  await expect(page.getByRole('button', { name: /anisakis.*Falta/ })).toBeVisible();
});

test('de un lote al plato, retirarlo paso a paso, y lo que se le enseña a Sanidad', async ({
  page,
  request,
}, info) => {
  test.slow();
  const token = await unLocalPropio(page, request, unico(info), 'pro');
  await irA(page, 'servicio/appcc/hoy');
  await configurar(page, { completo: true });
  const { categoriaId } = await ejecutarEnLaApi<{ categoriaId: string }>(
    request,
    token,
    'crear_categoria',
    { nombre: 'Pescados y mariscos' },
  );
  const { proveedorId } = await ejecutarEnLaApi<{ proveedorId: string }>(
    request,
    token,
    'crear_proveedor',
    { nombre: 'Pescados Lonja' },
  );
  const { productoId } = await ejecutarEnLaApi<{ productoId: string }>(
    request,
    token,
    'crear_producto',
    {
      nombre: 'Merluza',
      formato: 'Kilo',
      factor: 1,
      unidad_de_uso: 'kg',
      categoria_id: categoriaId,
    },
  );
  await ejecutarEnLaApi(request, token, 'recibir_albaran', {
    proveedor_id: proveedorId,
    numero: '4471',
    lineas: [
      {
        producto_id: productoId,
        formatos: 8,
        precio_centimos: 1200,
        lote: 'PL-88121',
        caduca_el: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10),
      },
    ],
  });
  const { seccionId } = await ejecutarEnLaApi<{ seccionId: string }>(
    request,
    token,
    'crear_seccion',
    { nombre: 'Principales' },
  );
  const { creados } = await ejecutarEnLaApi<{ creados: { platoId: string }[] }>(
    request,
    token,
    'crear_platos',
    {
      seccion_id: seccionId,
      platos: [
        { nombre: 'Merluza en salsa verde', precio_centimos: 1700 },
        { nombre: 'Croquetas de merluza', precio_centimos: 900 },
      ],
    },
  );
  for (const { platoId } of creados) {
    await ejecutarEnLaApi(request, token, 'guardar_ficha', {
      plato_id: platoId,
      version: 0,
      lineas: [{ producto_id: productoId, cantidad: 0.2, unidad: 'kg' }],
      pasos: [],
    });
  }

  // Buscarlo, desde el Historial.
  await vista(page, 'Historial');
  await mirar(page, '09-0-historial');
  await boton(page, 'Buscar un lote').click();
  await page.getByRole('searchbox', { name: 'Buscar un lote' }).fill('88121');
  await page.getByRole('button', { name: /^Merluza · lote PL-88121/ }).click();
  await expect(page.getByText('Quedan 8 de 8 kg')).toBeVisible();
  await expect(page.getByText('Merluza en salsa verde')).toBeVisible();
  await mirar(page, '09-1-el-lote');

  // Retirarlo: los cinco pasos.
  await boton(page, 'Retirar este lote').click();
  await page.getByRole('radio', { name: /^Aviso del proveedor|^Proveedor|proveedor/i }).click();
  await mirar(page, '09-2-quien-avisa');
  await boton(page, 'Empezar a retirarlo').click();
  await expect(page.getByRole('heading', { name: 'Merluza PL-88121' })).toBeVisible();
  await mirar(page, '09-3-fuera-de-la-carta');
  await boton(page, 'Quitar 2 platos de la carta').click();
  await boton(page, 'Apartado y con su etiqueta').click();
  await mirar(page, '09-4-avisar');
  await boton(page, 'Ver el aviso').click();
  await expect(page.getByText('Lote: PL-88121', { exact: false })).toBeVisible();
  await mirar(page, '09-5-el-aviso');
  await boton(page, 'Atrás').click();
  await boton(page, 'No hace falta avisar').click();
  // A medias, sale en Hoy, y se sigue donde se dejó.
  await boton(page, 'Cerrar').last().click();
  await vista(page, 'Hoy');
  await mirar(page, '03-hoy-con-la-retirada');
  await page.getByRole('button', { name: /^Retirar Merluza/ }).click();
  await boton(page, 'Destruido').click();
  const expediente = page.waitForEvent('download');
  await boton(page, 'Guardar el expediente').click();
  expect((await expediente).suggestedFilename()).toMatch(/\.pdf$/);
  await expect(page.getByText('Expediente guardado')).toBeVisible();
  await mirar(page, '09-6-acabado');
  await boton(page, 'Volver').click();
  await expect(page.getByRole('button', { name: /^Retirar Merluza/ })).toHaveCount(0);

  // Para Sanidad: a pantalla entera, solo mirar, y bajarlo.
  await boton(page, 'Para Sanidad').click();
  await expect(page.getByText(/^Solo se puede mirar\./)).toBeVisible();
  await mirar(page, '11-1-para-sanidad');
  await page.getByRole('radio', { name: 'Otras' }).click();
  await mirar(page, '11-2-otras-fechas');
  await page.getByRole('radio', { name: '30 días' }).click();
  for (const apartado of ['Trazabilidad', 'Temperaturas']) {
    await page.getByRole('button', { name: new RegExp(`^${apartado}`) }).click();
    await expect(boton(page, 'Todos los apartados')).toBeVisible();
    await expect(page.getByRole('dialog').getByRole('region').first()).toBeVisible();
    await mirar(page, `11-3-${apartado.toLowerCase()}`);
    await boton(page, 'Todos los apartados').click();
  }
  for (const [cual, acaba] of [
    ['PDF', /\.pdf$/],
    ['Hoja de cálculo', /\.csv$/],
  ] as const) {
    const bajada = page.waitForEvent('download');
    await boton(page, cual).click();
    expect((await bajada).suggestedFilename()).toMatch(acaba);
  }
  await boton(page, 'Salir').click();
  await expect(boton(page, 'Para Sanidad')).toBeVisible();
});

test('en el Panel: lo de hoy sin entrar, y sus botones llevan a hacerlo', async ({
  page,
  request,
}, info) => {
  test.slow();
  const token = await unLocalPropio(page, request, unico(info), 'gestion');
  await irA(page, '');
  const widget = page.getByRole('region', { name: 'APPCC' });
  await expect(widget.getByRole('button', { name: 'Revisar y empezar' })).toBeVisible();
  await mirar(page, '19-0-sin-preparar');
  await widget.getByRole('button', { name: 'Revisar y empezar' }).click();
  await configurar(page, { completo: true });

  await irA(page, '');
  await expect(widget.getByText('Toca abrir la cocina')).toBeVisible();
  await expect(widget.getByRole('list', { name: 'Esta semana' })).toBeVisible();
  await widget.scrollIntoViewIfNeeded();
  await mirar(page, '19-1-al-llegar');
  await widget.getByRole('button', { name: 'Empezar' }).click();
  await expect(page.getByRole('heading', { name: 'Temperaturas' })).toBeVisible();
  await boton(page, 'Cerrar').last().click();

  // Una nevera caliente: el Panel lo dice en rojo, y «Medir ahora» lleva a medirla.
  const suDia = () =>
    consultarEnLaApi<{
      equipos: { id: string }[];
      zonas: { id: string }[];
    }>(request, token, 'appcc_de_hoy');
  const { equipos, zonas } = await suDia();
  const apuntar = (cosas: readonly unknown[]) =>
    ejecutarEnLaApi(request, token, 'apuntar_en_el_appcc', { cosas });
  await apuntar([
    ...equipos.map((e, i) => ({ que: 'temperatura', equipo_id: e.id, grados: i === 0 ? 9 : -20 })),
    { que: 'vistazo', bien: true },
  ]);
  await irA(page, '');
  await recargarSinQueSeCaiga(page);
  await expect(widget.getByText(/^Desde las /)).toBeVisible();
  await widget.scrollIntoViewIfNeeded();
  await mirar(page, '19-2-algo-va-mal');
  await widget.getByRole('button', { name: 'Medir ahora' }).click();
  await teclear(page, '3');
  await mirar(page, '19-3-medir-ahora');
  await boton(page, 'Guardar').click();
  await expect(page.getByText(/resuelto|, a 3 °C/).first()).toBeVisible();
  await irA(page, '');
  await expect(widget.getByText('Al día', { exact: true })).toBeVisible();
  await widget.scrollIntoViewIfNeeded();
  await mirar(page, '19-4-durante-el-dia');
  await apuntar(zonas.map((z) => ({ que: 'limpieza', zona_id: z.id })));
  await recargarSinQueSeCaiga(page);
  await expect(widget.getByText('Todo hecho')).toBeVisible();
  await expect(widget.getByText('Papeles')).toBeVisible();
  await widget.scrollIntoViewIfNeeded();
  await mirar(page, '19-5-al-acabar');
});

/** El APPCC de los cinco de la maqueta, y el de veinte: lo que calcula el servidor se prueba con la base. */
const COMO_VAN = [
  ['La Marina', 'al_dia', 'Lo siguiente, a las 13:15', 9, 14],
  ['El Horno', 'problema', 'Cámara de carne a 9 °C, sin resolver', 9, 12],
  ['Casa Pura', 'tarde', 'Falta la apertura de la cocina', 6, 11],
  ['Bar Norte', 'al_dia', 'Lo siguiente, al cerrar', 5, 8],
  ['La Terraza', 'cerrado', 'Abre a las 19:00', 0, 9],
] as const;

test('en el Centro de control: primero el que va mal, y los papeles del grupo', async ({
  page,
}) => {
  const suyos = LOS_VEINTE.map((r) => ({ ...r, llevaElAppcc: true }));
  await conLosDeLaMaqueta(page, { restaurantes: suyos });
  const deLosCinco = COMO_VAN.map(([nombre, como, frase, hechos, de]) => ({
    localId: LOS_CINCO.find((r) => r.nombre === nombre)?.id ?? '',
    nombre,
    como,
    frase,
    hechos,
    de,
    problema:
      como === 'problema'
        ? {
            titulo: 'Cámara de carne a 9 °C',
            hora: '11:52',
            dia: '2026-12-27',
            deHoy: true,
            quien: 'Rocío',
            personaId: null,
            pideMedir: true,
          }
        : null,
  }));
  const orden = ['problema', 'tarde', 'al_dia', 'cerrado'];
  const papel = (cual: number, que: string, persona: string | null) => ({
    localId: LOS_CINCO[cual]?.id,
    nombre: LOS_CINCO[cual]?.nombre,
    que,
    persona,
    estado: persona === null ? { como: 'caduca', dias: 12 } : { como: 'falta' },
  });
  await page.route('**/v1/consultas/appcc_de_los_locales?*', (ruta) =>
    ruta.fulfill({
      json: {
        datos: {
          cuando: 'hoy',
          hora: '12:31',
          locales: [...deLosCinco].sort((a, b) => orden.indexOf(a.como) - orden.indexOf(b.como)),
          papeles: [
            papel(0, 'formacion', 'Pau'),
            papel(1, 'formacion', 'Omar'),
            papel(1, 'termometro', null),
          ],
        },
      },
    }),
  );
  await entrarEnLaApp(page, 'ignacio@ejemplo.estook.com');
  await page.getByRole('button', { name: 'APPCC' }).filter({ visible: true }).first().click();
  await expect(page.getByRole('heading', { name: /cámara de carne a 9 °C/ })).toBeVisible();
  await expect(
    page.getByText('Lo lleva Rocío, y falta volver a medir', { exact: false }),
  ).toBeVisible();
  await expect(page.getByText('Tres papeles que mirar en el grupo')).toBeVisible();
  await mirar(page, '14-1-el-centro');
  await page.getByRole('button', { name: /^Tres papeles/ }).click();
  await expect(page.getByText('Formación de Pau')).toBeVisible();
  await mirar(page, '14-2-sus-papeles');
});
