import { expect, type Page } from '@playwright/test';

/**
 * **Cobrar en efectivo, como lo hace una persona** (0260): con cuánto paga, el cambio en el botón y el PIN
 * de quien cobra, que es lo que abre el cajón. La ventana ya tiene que estar en el efectivo.
 */
export async function pagaEnEfectivo(
  page: Page,
  lo: {
    /** «50 €», «Justo». */
    readonly con: string;
    /** Lo que pone el botón: «Cobrar y dar 10,00». */
    readonly boton: RegExp;
    readonly pin: string;
    readonly foto?: (paso: string) => Promise<void>;
  },
): Promise<void> {
  await conCuantoPaga(page, lo.con);
  await page.getByRole('button', { name: lo.boton }).click();
  await tecleaSuPin(page, lo.pin, lo.foto);
}

export async function conCuantoPaga(page: Page, con: string): Promise<void> {
  await page
    .getByRole('group', { name: 'Con cuánto paga' })
    .getByRole('button', { name: con, exact: true })
    .click({ timeout: 15_000 });
}

/** El último paso: su PIN, y ya está cobrado. */
export async function tecleaSuPin(
  page: Page,
  pin: string,
  foto?: (paso: string) => Promise<void>,
): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Tu PIN para cobrar' })).toBeVisible({
    timeout: 15_000,
  });
  await foto?.('el-pin-para-cobrar');
  await page.keyboard.type(pin);
}

/** «¿Cómo paga?»: Efectivo, Tarjeta, Bizum o Dividir. */
export async function comoPaga(page: Page, forma: string): Promise<void> {
  await page
    .getByRole('group', { name: 'Cómo paga' })
    .getByRole('button', { name: forma, exact: true })
    .click({ timeout: 15_000 });
}
