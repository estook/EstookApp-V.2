import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { abrirSinQueSeCaiga } from './abrir.ts';
import { unico } from './cuenta-nueva.ts';
import {
  APP,
  consultarEnLaApi,
  ejecutarEnLaApi,
  entrarEnElRestaurante,
  entrarEnLaApp,
  irA,
  tokenDe,
  tokenDeAlguienNuevo,
} from './en-la-app.ts';
import { yaHaAceptado } from './al-unirse.ts';

/**
 * **Cada puesto, lo suyo** (0284): el repaso puesto a puesto del 2 de enero. Una pantalla que no es de uno no
 * se queda «Cargando» ni dice «vuelve a intentarlo», y nadie pregunta a la API lo que su puesto no ve.
 */
function losNoDeLaApi(page: Page): string[] {
  const noes: string[] = [];
  page.on('response', (r) => {
    if (r.status() === 403) noes.push(new URL(r.url()).pathname.split('/v1/')[1] ?? r.url());
    if (!r.url().includes('/consultas/varias')) return;
    void r
      .json()
      .then((cuerpo: { datos?: { error?: { codigo?: string } }[] }) => {
        for (const uno of cuerpo.datos ?? []) {
          if (uno.error?.codigo === 'sin_permiso') noes.push('varias: sin_permiso');
        }
      })
      .catch(() => undefined);
  });
  return noes;
}

test('quien trabaja en dos no abre lo de quien los lleva, tampoco por su dirección', async ({
  page,
  request,
}) => {
  await yaHaAceptado(request, await tokenDe(request, 'nuria@ejemplo.estook.com'));
  const noes = losNoDeLaApi(page);
  await entrarEnLaApp(page, 'nuria@ejemplo.estook.com');
  const inicio = page.getByRole('heading', { level: 1, name: /^Hola/ });
  await expect(inicio).toBeVisible();
  for (const ajena of ['comparar', 'appcc']) {
    await irA(page, ajena);
    await expect(inicio).toBeVisible();
    await expect(page).toHaveURL(/#\/$/);
  }

  await entrarEnElRestaurante(page, 'Bar Puerto');
  // Una pestaña que no es suya lleva a la primera que sí lo es.
  await irA(page, 'calendario/calendario/propuestas');
  await expect(page).toHaveURL(/calendario\/calendario\/personal/);
  await irA(page, 'servicio/reservas');
  await expect(page.getByRole('heading', { level: 1, name: 'Reservas' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(noes).toEqual([]);
});

/** Alguien nuevo en un restaurante, con su sesión puesta. Lo de otra prueba no le cambia sus locales. */
async function entraAlguienNuevo(
  page: Page,
  request: APIRequestContext,
  quien: { readonly correo: string; readonly nombre: string; readonly rol: string },
): Promise<void> {
  const direccion = await tokenDe(request, 'elena@ejemplo.estook.com');
  const ella = await consultarEnLaApi<{
    organizacion: { id: string };
    locales: { id: string; nombre: string }[];
  }>(request, direccion, 'quien_soy');
  await ejecutarEnLaApi(request, direccion, 'invitar_persona', {
    ...quien,
    organizacion_id: ella.organizacion.id,
    local_id: ella.locales.find((l) => l.nombre === 'Bar Faro')?.id,
  });
  const token = await tokenDeAlguienNuevo(request, quien.correo);
  await yaHaAceptado(request, token);
  await abrirSinQueSeCaiga(page, APP);
  await page.evaluate((suyo) => {
    window.localStorage.setItem('estook.sesion', suyo);
  }, token);
  await abrirSinQueSeCaiga(page, APP);
}

test('las nóminas del equipo, a quien no las lleva: se dice, y dónde están las suyas', async ({
  page,
  request,
}, info) => {
  const noes = losNoDeLaApi(page);
  await entraAlguienNuevo(page, request, {
    correo: `cocina-${unico(info)}@correo-de-prueba.com`,
    nombre: 'Leo',
    rol: 'jefe_de_cocina',
  });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bar Faro');
  await irA(page, 'equipo/nominas');
  await expect(page.getByText('Tu acceso no incluye esta pantalla')).toBeVisible();
  await expect(page.getByText(/Las tuyas están en Mi ficha/)).toBeVisible();
  expect(noes).toEqual([]);
});

test('el Panel dice el puesto de verdad de quien lleva toda la empresa', async ({
  page,
  request,
}, info) => {
  const direccion = await tokenDe(request, 'elena@ejemplo.estook.com');
  const ella = await consultarEnLaApi<{ organizacion: { id: string } }>(
    request,
    direccion,
    'quien_soy',
  );
  const correo = `rrhh-${unico(info)}@correo-de-prueba.com`;
  await ejecutarEnLaApi(request, direccion, 'invitar_persona', {
    correo,
    nombre: 'Marta',
    rol: 'rrhh',
    organizacion_id: ella.organizacion.id,
  });
  const token = await tokenDeAlguienNuevo(request, correo);
  await abrirSinQueSeCaiga(page, APP);
  await page.evaluate((suyo) => {
    window.localStorage.setItem('estook.sesion', suyo);
  }, token);
  await abrirSinQueSeCaiga(page, APP);
  await entrarEnElRestaurante(page, 'Bar Puerto');
  const titulo = page.getByRole('heading', { level: 1 });
  await expect(titulo).toContainText('Bar Puerto · RRHH');
  await expect(titulo).not.toContainText('Sala');
});

test('tu primer día: el recorrido de la sala y sus tres pasos, y se va al hacerlos', async ({
  page,
  request,
}, info) => {
  await entraAlguienNuevo(page, request, {
    correo: `sala-${unico(info)}@correo-de-prueba.com`,
    nombre: 'Noa',
    rol: 'camarero',
  });

  // Primero el recorrido, que habla de lo suyo: sin Almacén y sin «Editar».
  const primerDia = page.getByRole('region', { name: 'Tu primer día' });
  const invitacion = page.getByRole('region', { name: 'El recorrido de Estook' });
  await expect(invitacion).toBeVisible();
  await expect(primerDia).toHaveCount(0);
  await invitacion.getByRole('button', { name: 'Empezar' }).click();
  const recorrido = page.getByRole('dialog', { name: 'El recorrido' });
  for (let paso = 1; paso <= 4; paso += 1) {
    await expect(recorrido.getByText(`${String(paso)} de 4`)).toBeVisible();
    await expect(recorrido).not.toContainText(/Almacén|Editar/);
    await recorrido.getByRole('button', { name: paso === 4 ? 'Listo' : 'Siguiente' }).click();
  }

  // Y después, sus tres pasos: el PIN ya se lo dieron.
  await expect(primerDia).toBeVisible();
  await expect(primerDia.getByRole('button', { name: /Ponte tu PIN/ })).toBeDisabled();
  await primerDia.getByRole('button', { name: /Mira tu horario/ }).click();
  await expect(page).toHaveURL(/#\/horario/);
  await page.goBack();
  await expect(primerDia.getByRole('button', { name: /Mira tu horario/ })).toBeDisabled();
  await primerDia.getByRole('button', { name: /Ficha al llegar/ }).click();
  // Se ficha ahí mismo, y con eso la tarjeta ya no tiene nada que decir.
  await page
    .getByRole('dialog', { name: 'Qué quieres hacer' })
    .getByRole('button', { name: 'Fichar la entrada' })
    .click();
  await expect(primerDia).toHaveCount(0);
});
