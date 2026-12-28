import type { FechaOperativa } from '@estook/dominio';

/** «4 dic», y con el año si no es el de hoy: «4 dic 2025». */
export function diaEnCorto(dia: FechaOperativa, hoy: FechaOperativa): string {
  const partes = new Intl.DateTimeFormat('es-ES', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${dia}T12:00:00Z`));
  const sinPunto = partes.replace('.', '').replace('sept', 'sep');
  return dia.slice(0, 4) === hoy.slice(0, 4) ? sinPunto : `${sinPunto} ${dia.slice(0, 4)}`;
}

/** «4 de diciembre», y con el año si no es el de hoy. */
export function diaEnLargo(dia: FechaOperativa, hoy: FechaOperativa | null): string {
  return new Intl.DateTimeFormat('es-ES', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    ...(hoy !== null && dia.slice(0, 4) === hoy.slice(0, 4) ? {} : { year: 'numeric' }),
  }).format(new Date(`${dia}T12:00:00Z`));
}
