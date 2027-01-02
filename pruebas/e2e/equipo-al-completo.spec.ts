import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { yaHaAceptado } from './al-unirse.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { elDia, laJornada } from './el-dia.ts';
import { APP, consultarEnLaApi, consultasSueltas, ejecutarEnLaApi } from './en-la-app.ts';
import { unPdf } from './un-pdf.ts';

/**
 * Equipo al completo (0204; maqueta: `docs/maquetas/los-pasos-1-2-y-3.html`): las incidencias dentro
 * de Fichajes, las horas del mes con su papel, subir una nómina a quien sea y las vacaciones en
 * abiertas, en negociación y cerradas, con cambiar o anular las aprobadas.
 *
 * Con `CON_FOTOS=<carpeta>` deja una foto de cada pantalla, para ponerla junto a la maqueta.
 */
/** El mes que acaba de terminar, visto desde ese día: «2026-11», y como se lee: «noviembre». */
function elMesPasado(hoy: string): { mes: string; letra: string } {
  const [ano, mes] = hoy.split('-').map(Number) as [number, number];
  const primero = new Date(Date.UTC(ano, mes - 2, 15));
  return {
    mes: primero.toISOString().slice(0, 7),
    letra: primero.toLocaleDateString('es-ES', { month: 'long', timeZone: 'UTC' }),
  };
}

/** Nada se sale de ancho, tampoco en el móvil más estrecho; y su foto, si se pide. */
async function mirar(page: Page, proyecto: string, nombre: string): Promise<void> {
  const seSale = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  expect(await seSale(), `${nombre} se sale de ancho`).toBeLessThanOrEqual(0);
  const tamano = page.viewportSize();
  if (tamano !== null && tamano.width < 600) {
    await page.setViewportSize({ width: 320, height: tamano.height });
    expect(await seSale(), `${nombre} se sale a 320`).toBeLessThanOrEqual(0);
    await page.setViewportSize(tamano);
  }
  const carpeta = process.env['CON_FOTOS'];
  if (carpeta === undefined) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${carpeta}/${nombre}-${proyecto}.png` });
}

/** Una tarjeta, por su título. */
function laTarjeta(page: Page, titulo: string | RegExp) {
  return page
    .locator('section')
    .filter({ has: page.getByRole('heading', { level: 2, name: titulo }) });
}

const CLAVE = 'Una frase que recuerdo, 1';

/** Un bar con su gente: cada uno con su contrato, y una de ellas con su clave. */
async function unEquipo(page: Page, request: APIRequestContext, quien: string) {
  await cuentaNueva(page, request, `${quien}@correo-de-prueba.com`, 'Bar del equipo');
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const hacer = <T>(comando: string, cuerpo: unknown) =>
    ejecutarEnLaApi<T>(request, token, comando, cuerpo);
  const yo = await consultarEnLaApi<{
    personaId: string;
    local: { id: string };
    organizacion: { id: string };
  }>(request, token, 'quien_soy', {});

  const suCorreo = (nombre: string) =>
    `${nombre
      .normalize('NFD')
      .replace(/[^a-z]/gi, '')
      .toLowerCase()}.${quien}@correo-de-prueba.com`;

  async function persona(nombre: string, apellidos: string, rol: string, horas: number | null) {
    const { personaId } = await hacer<{ personaId: string }>('invitar_persona', {
      correo: suCorreo(nombre),
      nombre,
      apellidos,
      rol,
      local_id: yo.local.id,
      organizacion_id: yo.organizacion.id,
    });
    if (horas !== null) {
      await hacer('guardar_la_ficha_del_trabajador', {
        persona_id: personaId,
        origen: 'a_mano',
        laboral: {
          incorporacion: '2024-03-01',
          contrato: 'indefinido',
          jornada: horas < 40 ? 'parcial' : 'completa',
          horas_semanales: horas,
          categoria: null,
          convenio: null,
          vacaciones_al_ano: 30,
          vacaciones_en: 'naturales',
          pendientes_anteriores: 0,
        },
      });
    }
    return personaId;
  }

  /** Entra por la API como esa persona, con su clave ya puesta por ella. */
  async function entrarComo(personaId: string, nombre: string): Promise<string> {
    await hacer('poner_clave_a', {
      persona_id: personaId,
      organizacion_id: yo.organizacion.id,
      nueva: 'una clave provisional larga',
    });
    const correo = suCorreo(nombre);
    const conClave = async (contrasena: string) =>
      (await ejecutarEnLaApi<{ token: string }>(request, '', 'entrar', { correo, contrasena }))
        .token;
    const primera = await conClave('una clave provisional larga');
    await ejecutarEnLaApi(request, primera, 'cambiar_mi_clave', {
      actual: 'una clave provisional larga',
      nueva: CLAVE,
    });
    const suyo = await conClave(CLAVE);
    await yaHaAceptado(request, suyo);
    return suyo;
  }

  return { hacer, persona, entrarComo, yo };
}

test('Fichajes, con sus incidencias dentro, y las horas del mes', async ({
  page,
  request,
}, info) => {
  test.slow();
  const proyecto = info.project.name;
  const bar = await unEquipo(page, request, `fichajes-${unico(info)}`);
  const ivan = await bar.persona('Iván', 'Soto', 'camarero', 20);
  await bar.persona('Óscar', 'Díaz', 'cocinero', null);
  // Uno de ayer que se quedó sin la salida: a mano no hay ubicación, así que son dos incidencias.
  await bar.hacer('apuntar_fichaje_que_falta', {
    persona_id: ivan,
    entro_en: `${laJornada(-1)}T09:00:00Z`,
    salio_en: null,
    motivo: 'Se le olvidó',
  });

  // Las consultas, una a una: así se ve la del papel.
  await consultasSueltas(page);
  await abrirSinQueSeCaiga(page, `${APP}#/equipo/fichajes`);
  const banda = page.getByRole('button', { name: /2 incidencias sin resolver/ });
  await expect(banda).toContainText('2 fichajes');
  await expect(page.getByText('Horas del equipo')).toBeVisible();
  await expect(page.getByText('Sin contrato puesto').first()).toBeVisible();
  await expect(page.getByText('Registro para la Inspección')).toBeVisible();
  await mirar(page, proyecto, '3a');

  await banda.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Incidencias');
  await expect(page.getByRole('button', { name: 'Todas 2' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('listitem').filter({ hasText: 'Iván' }).first()).toContainText(
    'Sin fichar la salida',
  );
  await mirar(page, proyecto, '3b');
  await page.getByRole('button', { name: 'Faltas 0' }).click();
  await expect(page).toHaveURL(/tipo=faltas/);
  await expect(page.getByText('Ninguna en faltas')).toBeVisible();
  // El enlace de siempre llega al mismo sitio.
  await abrirSinQueSeCaiga(page, `${APP}#/equipo/incidencias/fichajes?de=${ivan}`);
  await expect(page.getByRole('button', { name: 'Fichajes 2' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByLabel('De quién')).toHaveValue(ivan);
  await page.getByRole('button', { name: 'Volver a Fichajes' }).click();

  // Los del mes pasado, después: Fichajes enseña treinta días, y a primeros de mes también los contaba.
  const { mes, letra } = elMesPasado(elDia());
  // Diez días de diez horas: 100 h, con un contrato de veinte a la semana.
  for (let dia = 1; dia <= 10; dia++) {
    const fecha = `${mes}-${String(dia).padStart(2, '0')}`;
    await bar.hacer('apuntar_fichaje_que_falta', {
      persona_id: ivan,
      entro_en: `${fecha}T09:00:00Z`,
      salio_en: `${fecha}T19:00:00Z`,
      motivo: 'No había móvil',
    });
  }

  await page.getByRole('button', { name: `Ver las de ${letra}` }).click();
  // Abre el mes que dice, y no el que proponga el servidor: de madrugada el día 1 no son el mismo.
  await expect(page).toHaveURL(new RegExp(`mes=${mes}`));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Las horas de ${letra}`);
  const suya = page.getByRole('listitem').filter({ hasText: 'Iván Soto' });
  await expect(suya).toContainText('100 h');
  await expect(suya).toContainText('+');
  await mirar(page, proyecto, '3n');
  await suya.getByRole('button').click();
  const papel = page.getByRole('dialog', { name: 'Las horas de Iván' });
  await expect(papel.getByText('Total trabajado')).toBeVisible();
  await expect(papel.getByText('Su contrato: 20 h a la semana')).toBeVisible();
  await mirar(page, proyecto, '3o');
  const pdf = page.waitForResponse((r) => r.url().includes('/consultas/resumen_de_horas'));
  await papel.getByRole('button', { name: 'Descargar' }).click();
  expect((await pdf).status()).toBe(200);
});

test('subir una nómina: a su gente y la propia, y arreglar la que no era', async ({
  page,
  request,
}, info) => {
  test.slow();
  const proyecto = info.project.name;
  const bar = await unEquipo(page, request, `nominas-${unico(info)}`);
  await bar.persona('Óscar', 'Díaz', 'cocinero', null);
  await bar.persona('Iván', 'Soto', 'camarero', 40);
  // La nómina que falta la dice el servidor, por su jornada.
  const { letra } = elMesPasado(laJornada());

  await abrirSinQueSeCaiga(page, `${APP}#/equipo/nominas`);
  // De alta hoy: el mes pasado no le tocaba a quien no tiene la fecha en su ficha.
  const falta = laTarjeta(page, new RegExp(`falta la de ${letra}`));
  await expect(falta.getByRole('listitem').filter({ hasText: 'Iván Soto' })).toBeVisible();
  await mirar(page, proyecto, '3k');

  await falta.getByRole('button', { name: 'Subir la nómina de Iván Soto' }).click();
  const hoja = page.getByRole('dialog', { name: 'Subir una nómina' });
  await expect(hoja.getByRole('button', { name: /^Iván/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(hoja.getByRole('button', { name: 'La mía' })).toBeVisible();
  await expect(hoja.getByRole('button', { name: 'Guardar la nómina de Iván' })).toBeDisabled();
  await mirar(page, proyecto, '3l');
  await hoja.getByLabel('El PDF de la nómina').setInputFiles({
    name: 'nomina.pdf',
    mimeType: 'application/pdf',
    buffer: unPdf(['Nomina de Ivan']),
  });
  await expect(hoja.getByText('nomina.pdf')).toBeVisible();
  await hoja.getByRole('button', { name: 'Añadir el bruto y el neto' }).click();
  await hoja.getByLabel('Neto').fill('1098,60');
  await hoja.getByRole('button', { name: 'Guardar la nómina de Iván' }).click();
  const fin = page.getByRole('dialog', { name: 'Nómina guardada' });
  await expect(fin.getByRole('status')).toContainText('Iván Soto');
  await mirar(page, proyecto, '3m');

  // Y la suya, sin salir: solo el documento.
  await fin.getByRole('button', { name: 'Subir otra' }).click();
  await hoja.getByRole('button', { name: 'La mía' }).click();
  await hoja.getByLabel('El PDF de la nómina').setInputFiles({
    name: 'la-mia.pdf',
    mimeType: 'application/pdf',
    buffer: unPdf(['La mia']),
  });
  await hoja.getByRole('button', { name: 'Guardar mi nómina' }).click();
  await expect(fin.getByRole('status')).toContainText('La tienes en Mi ficha');
  await fin.getByRole('button', { name: 'Hecho' }).click();
  await expect(page.getByText('· tú')).toBeVisible();

  // Era de Óscar: se recoloca, y a Iván le vuelve a faltar.
  await page.getByRole('button', { name: 'Más de Iván Soto' }).click();
  await page.getByRole('button', { name: /Es de otra persona/ }).click();
  await page
    .getByRole('dialog', { name: '¿De quién es?' })
    .getByRole('button', { name: /Óscar Díaz/ })
    .click();
  await expect(page.getByRole('button', { name: 'Ver la nómina de Óscar Díaz' })).toBeVisible();
  await expect(falta.getByText('Iván Soto')).toBeVisible();

  // Iván es autónomo: deja de faltarle, y se puede deshacer.
  await page.getByRole('button', { name: 'Más de Iván Soto' }).click();
  await page.getByRole('button', { name: /No lleva nómina/ }).click();
  await expect(page.getByText('Iván Soto no lleva nómina')).toBeVisible();
  await expect(falta).toHaveCount(0);
  await page.getByRole('button', { name: 'Iván Soto sí lleva nómina' }).click();
  await expect(falta.getByText('Iván Soto')).toBeVisible();

  // Y quitar la que sobra.
  await page.getByRole('button', { name: 'Más de Óscar Díaz' }).click();
  await page.getByRole('button', { name: /^Quitarla/ }).click();
  await page
    .getByRole('dialog', { name: 'Quitar la nómina' })
    .getByRole('button', { name: 'Quitarla' })
    .click();
  await expect(page.getByRole('button', { name: 'Ver la nómina de Óscar Díaz' })).toHaveCount(0);
});

test('las vacaciones se negocian, se aprueban, se cambian y se anulan', async ({
  page,
  request,
}, info) => {
  test.slow();
  const proyecto = info.project.name;
  const bar = await unEquipo(page, request, `vacaciones-${unico(info)}`);
  const sara = await bar.persona('Sara', 'Peña', 'cocinero', 40);
  const deSara = await bar.entrarComo(sara, 'Sara');
  const suya = <T>(comando: string, cuerpo: unknown) =>
    ejecutarEnLaApi<T>(request, deSara, comando, cuerpo);
  await suya('pedir_vacaciones', { desde: elDia(20), hasta: elDia(26), nota: 'Viene mi familia' });

  const PROPUESTAS = `${APP}#/calendario/calendario/propuestas`;
  await abrirSinQueSeCaiga(page, PROPUESTAS);
  await expect(page.getByRole('button', { name: 'Abiertas 1' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const peticion = page.getByRole('article', { name: /^Sara/ });
  await expect(peticion).toContainText('7 días · le quedarían 23');
  await expect(peticion).toContainText('Viene mi familia');
  await expect(peticion).toContainText('Empiezan en menos de dos meses');
  await mirar(page, proyecto, '3c');

  // Otras fechas: pasa a «En negociación», con lo que se ha cruzado.
  await peticion.getByRole('button', { name: 'Otras fechas' }).click();
  const otras = page.getByRole('dialog', { name: 'Otras fechas para Sara' });
  await otras.getByLabel('El primer día').fill(elDia(90));
  await otras.getByLabel('El último día').fill(elDia(96));
  await otras.getByLabel(/^Por qué otras fechas/).fill('Son las fiestas del pueblo');
  await otras.getByRole('button', { name: 'Proponérselas' }).click();
  await expect(otras).toHaveCount(0);
  await page.getByRole('button', { name: /^(En negociación|Negociando) 1$/ }).click();
  const cruce = page.getByRole('article', { name: 'Sara, en negociación' });
  await expect(cruce).toContainText('Sara pidió');
  await expect(cruce).toContainText('propuso');
  await expect(cruce).toContainText('Esperando a Sara');
  await mirar(page, proyecto, '3d');

  // Sara acepta desde su móvil, y salen en Cerradas.
  const suSolicitud = (
    await consultarEnLaApi<{ solicitudes: { id: string }[] }>(request, deSara, 'mis_vacaciones', {})
  ).solicitudes[0]?.id;
  await suya('contestar_la_propuesta', { solicitud_id: suSolicitud, respuesta: 'aceptar' });
  await recargarSinQueSeCaiga(page);
  await page.getByRole('button', { name: 'Cerradas' }).click();
  await mirar(page, proyecto, '3e');

  // Cambiar las fechas sin haberlo hablado: se le propone, y siguen las de ahora.
  await page.getByRole('button', { name: 'Cambiar las vacaciones de Sara Peña' }).click();
  const hoja = page.getByRole('dialog', { name: 'Vacaciones aprobadas' });
  await expect(hoja.getByRole('button', { name: /Está de baja/ })).toBeVisible();
  await mirar(page, proyecto, '3f');
  await hoja.getByRole('button', { name: /Cambiar las fechas/ }).click();
  const fechas = page.getByRole('dialog', { name: 'Cambiar las de Sara' });
  await fechas.getByLabel('El primer día').fill(elDia(120));
  // El último sale solo, con los mismos días.
  await expect(fechas.getByLabel('El último día')).toHaveValue(elDia(126));
  await fechas.getByLabel('Por qué (opcional)').fill('Esa semana hay boda');
  await mirar(page, proyecto, '3g');
  await fechas.getByRole('button', { name: 'Proponérselo a Sara' }).click();
  await expect(page.getByRole('dialog', { name: 'Enviado' })).toBeVisible();
  await page.getByRole('button', { name: 'Hecho', exact: true }).click();
  await expect(page.getByRole('button', { name: /^(En negociación|Negociando) 1$/ })).toBeVisible();

  // Sara lo ve en Personal, y dice que sigue con las suyas.
  const suPagina = await page
    .context()
    .browser()
    ?.newContext({
      viewport: page.viewportSize() ?? { width: 1280, height: 800 },
    });
  if (suPagina === undefined) throw new Error('Sin navegador');
  const deElla = await suPagina.newPage();
  await abrirSinQueSeCaiga(deElla, APP);
  await deElla.evaluate((t) => {
    window.localStorage.setItem('estook.sesion', t);
  }, deSara);
  await abrirSinQueSeCaiga(deElla, `${APP}#/calendario/calendario/personal`);
  await recargarSinQueSeCaiga(deElla);
  const tarjeta = deElla.getByRole('region', { name: 'Te proponen otras fechas' });
  await expect(tarjeta).toContainText('Las tuyas siguen hasta que contestes');
  await expect(tarjeta).toContainText('Esa semana hay boda');
  await mirar(deElla, proyecto, '3j');
  await tarjeta.getByRole('button', { name: 'Seguir con las mías' }).click();
  await expect(tarjeta).toHaveCount(0);
  await expect(deElla.getByText('Sigues con las tuyas')).toBeVisible();
  // Y en Mi ficha, sus horas del mes.
  await abrirSinQueSeCaiga(deElla, `${APP}#/mi-ficha`);
  await expect(deElla.getByRole('heading', { name: 'Mis horas' })).toBeVisible();
  await mirar(deElla, proyecto, '3p');
  await suPagina.close();

  // Está de baja: recupera los días.
  await recargarSinQueSeCaiga(page);
  await page.getByRole('button', { name: 'Cerradas' }).click();
  await page.getByRole('button', { name: 'Cambiar las vacaciones de Sara Peña' }).click();
  await hoja.getByRole('button', { name: /Está de baja/ }).click();
  const baja = page.getByRole('dialog', { name: 'Sara está de baja' });
  await expect(baja).toContainText('La baja las coge enteras');
  await mirar(page, proyecto, '3h');
  await baja.getByRole('button', { name: 'Volver' }).click();

  // Anularlas, ya hablado: en el momento, y a Anteriores.
  await hoja.getByRole('button', { name: /Anularlas/ }).click();
  const anular = page.getByRole('dialog', { name: 'Anular las de Sara' });
  await anular.getByLabel(/Ya lo hemos hablado/).check();
  await mirar(page, proyecto, '3i');
  await anular.getByRole('button', { name: 'Anularlas' }).click();
  await expect(page.getByRole('dialog', { name: 'Vacaciones anuladas' })).toContainText(
    'Sara recupera 7 días',
  );
  await page.getByRole('button', { name: 'Hecho', exact: true }).click();
  await expect(laTarjeta(page, 'Anteriores').getByText('Anuladas')).toBeVisible();
});
