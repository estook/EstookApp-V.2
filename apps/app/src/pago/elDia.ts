import { fechaEnLetra, type FechaOperativa } from '@estook/dominio';

/** «25 de enero de 2027», de una fecha o de un instante, en Madrid. */
export function elDia(fecha: string): string {
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(fecha)
    ? fecha
    : new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date(fecha));
  return fechaEnLetra(dia as FechaOperativa);
}
