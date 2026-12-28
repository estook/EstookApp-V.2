const como = (dia: string, forma: Intl.DateTimeFormatOptions) =>
  new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-ES', { timeZone: 'UTC', ...forma });

/** «4 dic», y con el año si no es el de hoy. Lo mismo que escribe el servidor. */
export function diaCorto(dia: string, hoy: string): string {
  const texto = como(dia, { day: 'numeric', month: 'short' })
    .replace('.', '')
    .replace('sept', 'sep');
  return dia.slice(0, 4) === hoy.slice(0, 4) ? texto : `${texto} ${dia.slice(0, 4)}`;
}

/** «4 de diciembre», y con el año si no es el de hoy. */
export const diaLargo = (dia: string, hoy: string | null = null): string =>
  como(dia, {
    day: 'numeric',
    month: 'long',
    ...(hoy !== null && dia.slice(0, 4) === hoy.slice(0, 4) ? {} : { year: 'numeric' }),
  });

/** «diciembre». */
export const elMes = (mes: string): string => como(`${mes}-01`, { month: 'long' });

/** «Del 24 al 27 dic», «El 24 dic». */
export function entreDias(desde: string, hasta: string, hoy: string): string {
  if (desde === hasta) return `El ${diaCorto(desde, hoy)}`;
  const primero =
    desde.slice(0, 7) === hasta.slice(0, 7) ? String(Number(desde.slice(8))) : diaCorto(desde, hoy);
  return `Del ${primero} al ${diaCorto(hasta, hoy)}`;
}
