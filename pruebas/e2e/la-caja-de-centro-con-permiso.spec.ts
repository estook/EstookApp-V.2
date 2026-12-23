import { expect, test } from '@playwright/test';
import { abrirSinQueSeCaiga, recargarSinQueSeCaiga } from './abrir.ts';
import { cuentaNueva, pagarPro, sinElAlta, unico } from './cuenta-nueva.ts';
import { API, consultarEnLaApi, ejecutarEnLaApi } from './en-la-app.ts';
import { LA_PUERTA } from './la-puerta-del-tpv.ts';

/**
 * **La caja de centro, con permiso** (0211; maqueta aprobada el 23-dic), con un navegador de verdad:
 *
 *   · la primera caja lo pide en Ajustes › Aparatos, con «Revisar»; aún no hay otra que deje de serlo
 *   · «Permitir»: la fila de arriba se va, sale su sello, y en su ficha quién la permitió y «Quitar»
 *   · otra caja lo pide: la hoja dice cuál deja de serlo, y «Ahora no» no cambia nada
 *   · y nada se sale de su sitio, del PC al móvil más estrecho
 */
const TPV = 'http://localhost:5178/';

test('una caja nueva pide ser la de centro, y un encargado lo permite una vez', async ({
  page,
  request,
}, info) => {
  test.slow();
  await cuentaNueva(page, request, `centro-pide-${unico(info)}@correo-de-prueba.com`, 'Bar Centro');
  await pagarPro(page);
  await sinElAlta(page);
  const token = (await page.evaluate(() => window.localStorage.getItem('estook.sesion'))) ?? '';
  const yo = await consultarEnLaApi<{ local: { id: string } }>(request, token, 'quien_soy');
  const { llave, tuPinNuevo: pin } = await ejecutarEnLaApi<{ llave: string; tuPinNuevo: string }>(
    request,
    token,
    'vincular_el_primer_aparato',
    { local_id: yo.local.id, funcion: 'caja', nombre: 'Caja principal', cajon_nuevo: 'Cajón 1' },
  );
  const sinSesion = async <T>(comando: string, datos: Record<string, unknown>) => {
    const respuesta = await request.post(`${API}/v1/comandos/${comando}`, {
      headers: { 'x-idempotencia': crypto.randomUUID() },
      data: datos,
    });
    expect(respuesta.ok()).toBe(true);
    return ((await respuesta.json()) as { datos: T }).datos;
  };
  const { turno } = await sinSesion<{ turno: string }>('entrar_con_pin', { llave, pin });
  const { codigo } = await ejecutarEnLaApi<{ codigo: string }>(
    request,
    `tpv.${turno}.${llave}`,
    'sacar_codigo_para_vincular',
    { funcion: 'caja', nombre: 'Caja terraza', cajon_nuevo: 'Cajón 2' },
  );
  const terraza = await sinSesion<{ llave: string }>('vincular_con_codigo', { codigo });
  // Las dos dicen dónde escuchan, como la caja para Windows; la terraza, más tarde.
  await sinSesion('latir_el_aparato', {
    llave,
    centro: ['192.168.1.20:47100'],
    centro_por: 'cable',
  });

  await abrirSinQueSeCaiga(page, TPV);
  await page.evaluate((laLlave) => {
    window.localStorage.setItem('estook.tpv.llave', laLlave);
  }, llave);
  await abrirSinQueSeCaiga(page, TPV);
  await expect(page.getByText(LA_PUERTA).first()).toBeVisible({ timeout: 15_000 });
  // En el móvil no hay teclado hasta tocar «Entrar».
  await page.getByText(LA_PUERTA).first().click();
  await page.keyboard.type(pin);
  await page.getByRole('button', { name: 'Entrar sin fichar' }).click();
  await expect(page.getByRole('banner')).toBeVisible({ timeout: 15_000 });
  const irAAparatos = () =>
    page.evaluate(() => {
      window.location.hash = '/ajustes/aparatos';
    });
  await irAAparatos();

  // ── La primera: lo pide, y no hay otra que deje de serlo ──
  const pide = page.getByRole('listitem').filter({ hasText: 'Pide ser la caja de centro' });
  await expect(pide).toHaveCount(1, { timeout: 15_000 });
  await expect(pide).toContainText('Caja principal');
  await pide.getByRole('button', { name: 'Revisar' }).click();
  const hoja = page.getByRole('dialog', { name: '¿Caja principal, caja de centro?' });
  await expect(hoja.getByText('Guarda los PIN del equipo, cifrados')).toBeVisible();
  await expect(hoja.getByText('solo hay una')).toHaveCount(0);
  await hoja.getByRole('button', { name: 'Permitir' }).click();
  await expect(hoja).toHaveCount(0);
  await expect(pide).toHaveCount(0);
  await expect(page.getByText('Caja de centro', { exact: true })).toHaveCount(1);

  // ── Otra lo pide: dice cuál deja de serlo, y «Ahora no» no cambia nada ──
  await sinSesion('latir_el_aparato', { llave: terraza.llave, centro: ['192.168.1.30:47100'] });
  await recargarSinQueSeCaiga(page);
  await expect(page.getByText(LA_PUERTA).or(page.getByRole('banner')).first()).toBeVisible({
    timeout: 15_000,
  });
  if ((await page.getByRole('banner').count()) === 0) {
    await page.getByText(LA_PUERTA).first().click();
    await page.keyboard.type(pin);
    await page.getByRole('button', { name: 'Entrar sin fichar' }).click();
  }
  await irAAparatos();
  await expect(pide).toContainText('Caja terraza', { timeout: 15_000 });

  const nadaSeSale = async (cual: string) => {
    for (const ancho of [1280, 768, 375, 320]) {
      await page.setViewportSize({ width: ancho, height: 800 });
      await page.waitForTimeout(150);
      const seSale = await page.evaluate(() =>
        Array.from(document.querySelectorAll('html, main *, dialog[open] *'))
          .filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0)
          .filter((e) => getComputedStyle(e).display !== 'inline')
          .filter((e) => !['auto', 'scroll'].includes(getComputedStyle(e).overflowX))
          .map((e) => `${e.tagName}.${(e.getAttribute('class') ?? '').slice(0, 60)}`),
      );
      expect(seSale, `${cual}, a ${String(ancho)}`).toEqual([]);
      await page.screenshot({ path: info.outputPath(`${cual}-${String(ancho)}.png`) });
    }
  };
  await nadaSeSale('lista');
  await pide.getByRole('button', { name: 'Revisar' }).click();
  const otra = page.getByRole('dialog', { name: '¿Caja terraza, caja de centro?' });
  await expect(otra.getByText('Caja principal deja de serlo: solo hay una.')).toBeVisible();
  await otra.getByText('Si no lo permites').click();
  await expect(otra.getByText('Caja terraza cobra igual.')).toBeVisible();
  await nadaSeSale('hoja');
  await otra.getByRole('button', { name: 'Ahora no' }).click();
  await expect(otra).toHaveCount(0);
  await expect(pide).toHaveCount(1);

  // ── En su ficha: quién la permitió, y «Quitar» ──
  await page.getByRole('button', { name: /^Caja principal · este aparato/ }).click();
  await expect(page.getByText(/^Permitida por .+ el \d+ de \w+$/)).toBeVisible();
  await nadaSeSale('ficha');
  await page.getByRole('button', { name: 'Quitar', exact: true }).click();
  await expect(page.getByText(/^Permitida por/)).toHaveCount(0);
  await irAAparatos();
  await expect(pide).toHaveCount(2);
  await expect(page.getByText('Caja de centro', { exact: true })).toHaveCount(0);
});
