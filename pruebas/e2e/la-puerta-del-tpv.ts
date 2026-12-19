import { expect, type Page } from '@playwright/test';

/**
 * **La puerta de Estook TPV** (el rediseño, 0148): la caja y el comandero compartido enseñan
 * botones (Entrar, Tickets, la caja) y el teclado sale al tocar uno, o al teclear en el PC; el
 * móvil de un camarero, que es suyo, sigue con el teclado a la vista. Esto reconoce la puerta en
 * los dos casos, para esperar a que esté antes de teclear el PIN. Desde la entrega 4 del cristal
 * (0162, sección 10), el botón dice «Entrar al TPV».
 */
export const LA_PUERTA = /^(Teclea tu PIN|Entrar|Entrar al TPV)$/;

/**
 * **Fichar, Ajustes y Bloquear**: arriba en la tablet y el PC; **en el móvil, dentro de «Tú»**, que
 * se abre con el círculo de quien está, arriba (el rediseño de cristal, 0162). Lo toca donde esté,
 * con el mismo nombre en los dos sitios.
 */
export async function tocarEnElTpv(page: Page, nombre: string | RegExp): Promise<void> {
  const como = typeof nombre === 'string' ? { name: nombre, exact: true } : { name: nombre };
  const arriba = page.getByRole('banner').getByRole('button', como);
  await expect(page.getByRole('banner')).toBeVisible({ timeout: 15_000 });
  if (await arriba.isVisible()) {
    await arriba.click();
    return;
  }
  await page.getByRole('banner').getByRole('button', { name: /: tú$/ }).click();
  await page.getByRole('dialog', { name: 'Tú' }).getByRole('button', como).click();
}

/**
 * **Las mesas, en el móvil** (el rediseño de cristal, 0162): están en su pestaña, «Sala», la primera
 * y la que se abre (0199); al lado, «Ahora», lo que hay que hacer. Esto la toca en el móvil; en la
 * tablet y el PC las mesas ya se ven y no hace nada. La pestaña se queda hasta recargar.
 */
export async function verLasMesas(page: Page): Promise<void> {
  if ((page.viewportSize()?.width ?? 1280) >= 768) return;
  const mesas = page.getByRole('tab', { name: 'Sala', exact: true });
  await mesas.click({ timeout: 15_000 });
  await expect(mesas).toHaveAttribute('aria-selected', 'true');
}
