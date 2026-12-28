import { expect, test } from '@playwright/test';
import { cerrarLaCajaDe, ejecutarEnLaApi, entrarEnLaApp, irA, tokenDe } from './en-la-app.ts';

/**
 * R2 · los informes y la nota en Google (decisión 0053), desde la pantalla.
 *
 *   · Negocio → Resumen: un día frente al mismo de la semana anterior, las flechas para ir
 *     hacia atrás y los cuatro periodos (0242; antes, Informes)
 *   · Negocio → Reseñas: la nota en Google, cuántas reseñas y el enlace a Google
 *   · Ajustes → Avisos: los informes, en su grupo, con el correo de la semana y del
 *     mes encendido de fábrica; y lo bajo mínimo, apagado
 *
 * Las cajas del informe van en un lunes de hace unos diez meses, lejos de cualquier
 * otra prueba y dentro del año que se puede mirar hacia atrás: los tres navegadores
 * corren a la vez contra la misma base, y cerrar la misma caja dos veces la corrige,
 * no la duplica.
 */
const ROSA = 'rosa@ejemplo.estook.com';
const UN_DIA = 86_400_000;

/** Un lunes de hace unos trescientos días, el de la semana anterior y el domingo de antes. */
function losLunes(): { lunes: string; antes: string; domingo: string } {
  const hace = new Date(Date.now() - 300 * UN_DIA);
  const lunes = new Date(hace.getTime() - ((hace.getUTCDay() + 6) % 7) * UN_DIA);
  const enTexto = (d: Date) => d.toISOString().slice(0, 10);
  return {
    lunes: enTexto(lunes),
    antes: enTexto(new Date(lunes.getTime() - 7 * UN_DIA)),
    domingo: enTexto(new Date(lunes.getTime() - UN_DIA)),
  };
}

test('Negocio → Resumen: un día frente al mismo de la semana anterior, y hacia atrás (0242)', async ({
  page,
  request,
}) => {
  const rosa = await tokenDe(request, ROSA);
  const { lunes, antes, domingo } = losLunes();
  for (const [fecha, total] of [
    [lunes, 123_400],
    [antes, 100_000],
  ] as const) {
    await cerrarLaCajaDe(request, rosa, { fecha, total_centimos: total, tickets: 30 });
  }

  await entrarEnLaApp(page, ROSA);
  await irA(page, `negocio/resumen?periodo=dia&del=${lunes}`);

  // **Sin IVA** (la Auditoría 3, 16.3): 1.234,00 € de caja al 10 % son 1.121,82 €, y lo dice arriba.
  const resumen = page.getByRole('region', { name: 'Lo que te queda' });
  await expect(resumen).toContainText(/1\.122\s€/, { timeout: 15_000 });
  const elLunes = page.getByText(new RegExp(`^Lun\\S* ${String(Number(lunes.slice(8)))}\\b`));
  const elDomingo = page.getByText(new RegExp(`^Dom\\S* ${String(Number(domingo.slice(8)))}\\b`));
  await expect(elLunes).toBeVisible();
  await expect(page.getByText(/Comparado con el lunes anterior/)).toBeVisible();

  // Hacia atrás, **un día**: el domingo de antes, no el lunes con el que se compara
  // (Richi, 9-oct: atrás saltaba una semana y adelante, un día). Y adelante, de vuelta.
  await page.getByRole('button', { name: 'El periodo anterior' }).click();
  await expect(elDomingo).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`del=${domingo}`));
  await page.getByRole('button', { name: 'El periodo siguiente' }).click();
  await expect(elLunes).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`del=${lunes}`));

  // La semana, el mes y el año; y la dirección de los correos de antes lleva a su periodo.
  const periodo = page.getByRole('tablist', { name: 'Qué periodo' });
  for (const cual of ['Semana', 'Mes', 'Año']) {
    await periodo.getByRole('tab', { name: cual }).click();
    await expect(periodo.getByRole('tab', { name: cual })).toHaveAttribute('aria-selected', 'true');
    await expect(resumen).toBeVisible();
  }
  await irA(page, `negocio/informes/semana?del=${lunes}`);
  await expect(page).toHaveURL(/#\/negocio\/resumen\?.*periodo=semana/);
  await expect(resumen).toBeVisible({ timeout: 15_000 });
});

test('Negocio → Reseñas: la nota en Google, sus reseñas y el enlace para leerlas', async ({
  page,
  request,
}) => {
  const rosa = await tokenDe(request, ROSA);
  // Enlazado con el Google de mentira de la API de pruebas, que da un 4,4.
  await ejecutarEnLaApi(request, rosa, 'elegir_mi_local_de_google', {
    id: 'lugar-de-prueba',
    sesion: null,
    usar_su_posicion: false,
  });

  await entrarEnLaApp(page, ROSA);
  await irA(page, 'negocio/resenas');
  await expect(page.getByRole('heading', { level: 2, name: 'Tu nota en Google' })).toBeVisible();
  await expect(page.getByText('★ 4,4', { exact: true })).toBeVisible();
  await expect(page.getByText('212 reseñas', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver las reseñas en Google' })).toHaveAttribute(
    'href',
    'https://maps.google.com/?cid=1',
  );
  // Contestar, plegado: espera a Business Profile.
  await expect(page.getByText('¿Y contestarlas desde aquí?')).toBeVisible();
});

test('Ajustes → Avisos: los informes, con el correo de Tu mes de fábrica y el de la semana apagado (0081)', async ({
  page,
}) => {
  await entrarEnLaApp(page, ROSA);
  await irA(page, 'ajustes/avisos');
  // «Notificaciones» va plegado (la Ampliación, 0153, arreglo 3): se abre para ver lo que llega.
  await page.locator('summary', { hasText: 'Notificaciones' }).click();
  const negocio = page.getByRole('region', { name: 'Negocio' });
  await expect(negocio.getByText('Tu día', { exact: true })).toBeVisible();
  await expect(negocio.getByText('Tu semana', { exact: true })).toBeVisible();
  await expect(negocio.getByText('Tu mes', { exact: true })).toBeVisible();
  await expect(negocio.getByRole('switch', { name: 'Tu semana: en la campana' })).toBeChecked();
  // Repaso del 9-oct (0081): por correo de fábrica, solo Tu mes.
  await expect(
    negocio.getByRole('switch', { name: 'Tu semana: también por correo' }),
  ).not.toBeChecked();
  await expect(negocio.getByRole('switch', { name: 'Tu mes: también por correo' })).toBeChecked();
  await expect(
    negocio.getByRole('switch', { name: 'Tu día: también por correo' }),
  ).not.toBeChecked();
  // Lo bajo mínimo ya sale en «Hoy»: de fábrica, apagado.
  await expect(
    page.getByRole('switch', { name: 'Productos bajo mínimo: en la campana' }),
  ).not.toBeChecked();
});
