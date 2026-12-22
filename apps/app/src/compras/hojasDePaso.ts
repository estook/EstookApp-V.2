import type { HojaDelPapel } from './LasHojas.tsx';

/**
 * Las hojas que pasan de «Adjuntar factura» a «Registrar compra», si lo subido era un albarán. Van
 * en memoria y valen una vez: ni se vuelven a elegir ni se quedan en el aparato.
 */
let dePaso: readonly HojaDelPapel[] = [];

export function dejarLasHojas(hojas: readonly HojaDelPapel[]): void {
  dePaso = hojas;
}

export const lasHojasDePaso = (): readonly HojaDelPapel[] => dePaso;

export function soltarLasHojas(): void {
  dePaso = [];
}
