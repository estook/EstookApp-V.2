import { expect, test } from '@playwright/test';
import { entrarEnElAdmin, irALaSeccion } from './entrar-en-el-admin.ts';

/**
 * La rentabilidad, desde la pantalla (0245, apartado 8; decisión 0251): la cuenta del mes, escribir los gastos
 * fijos y verlos en la cuenta y en la Auditoría. Confirmar un mes pide que haya acabado: con la respuesta
 * puesta. La cuenta, cerrar el mes y quién lo ve, contra la base en `la-rentabilidad.prueba.ts`.
 */

test('los gastos fijos se escriben, entran en la cuenta y quedan en la Auditoría', async ({
  page,
}, { project }) => {
  // Los gastos son de todo Estook: dos navegadores a la vez se los pisarían.
  test.skip(project.name !== 'escritorio', 'Los gastos los guarda un solo navegador.');
  await entrarEnElAdmin(page);
  await irALaSeccion(page, 'Rentabilidad');
  await expect(page.getByText(/hasta hoy, sin IVA y antes de impuestos/)).toBeVisible();
  // Cada línea dice de dónde sale.
  for (const [linea, deDonde] of [
    ['Lo que han pagado los clientes', 'Medido'],
    ['Stripe', 'Calculado'],
    ['Google, servidor y conector', 'Supuesto'],
    ['Gastos fijos', 'Lo escribes tú'],
  ] as const) {
    await expect(page.locator('summary', { hasText: linea })).toContainText(deDonde);
  }

  const unGasto = `Un aparato ${String(Date.now()).slice(-6)}`;
  await page.getByRole('button', { name: 'Ver los gastos' }).click();
  const hoja = page.getByRole('dialog', { name: /^Los gastos de / });
  await hoja.getByRole('textbox', { name: 'Resend (los correos)' }).fill('18');
  await hoja.getByRole('button', { name: 'Añadir un gasto' }).click();
  await hoja.getByRole('button', { name: 'Guardar' }).click();
  await expect(hoja.getByText('Escribe qué gasto es.')).toBeVisible();
  await hoja.getByLabel('Qué gasto es').fill(unGasto);
  await hoja.getByLabel('Cuánto es').fill('40,50');
  await hoja.getByRole('button', { name: 'Solo este mes' }).click();
  await hoja.getByRole('button', { name: 'Guardar' }).click();
  await expect(hoja).toBeHidden();

  await page.locator('summary', { hasText: 'Gastos fijos' }).click();
  await expect(page.getByText(unGasto)).toBeVisible();
  await expect(page.getByText('40,50 €', { exact: true })).toBeVisible();

  await irALaSeccion(page, 'Auditoría');
  await expect(page.getByText(/escribió los gastos de /).first()).toBeVisible();
});

test('un mes que ya ha acabado se confirma, y con la API de antes se dice que falta', async ({
  page,
}) => {
  let pedido: unknown = null;
  let laDeAntes = false;
  await page.route('**/v1/consultas/admin_la_rentabilidad**', async (ruta) => {
    const respuesta = await ruta.fetch();
    const cuerpo = (await respuesta.json()) as {
      datos: { rentabilidad: { porConfirmar: object } | null };
    };
    if (laDeAntes) cuerpo.datos.rentabilidad = null;
    else if (cuerpo.datos.rentabilidad !== null) {
      cuerpo.datos.rentabilidad.porConfirmar = {
        mes: '2026-11',
        toca: true,
        confirmado: false,
        facturaDeLaIa: null,
        iaContada: 847,
        gastos: [{ nombre: 'Resend (los correos)', importe: 1800, cadaMes: true, nota: null }],
      };
    }
    await ruta.fulfill({ response: respuesta, json: cuerpo });
  });
  await page.route('**/v1/comandos/admin_guardar_los_gastos', async (ruta) => {
    pedido = ruta.request().postDataJSON();
    await ruta.fulfill({ json: { datos: { confirmado: true } } });
  });
  await entrarEnElAdmin(page);
  await irALaSeccion(page, 'Rentabilidad');
  await expect(page.getByText('Toca confirmar los gastos de noviembre')).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar los gastos' }).click();
  const hoja = page.getByRole('dialog', { name: 'Los gastos de noviembre' });
  await expect(hoja.getByText(/lo que ha contado Estook: 8,47/)).toBeVisible();
  laDeAntes = true;
  await hoja.getByRole('button', { name: 'Están bien' }).click();
  await expect(page.getByText('La rentabilidad todavía no está puesta')).toBeVisible();
  expect(pedido).toMatchObject({
    mes: '2026-11',
    gastos: [{ nombre: 'Resend (los correos)', importe: 1800, cada_mes: true }],
    factura_de_la_ia: null,
  });
});
