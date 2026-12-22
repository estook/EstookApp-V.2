import { delAl, diasEnLetra } from '@estook/dominio';

/** Cómo se dicen las fechas y los días de unas vacaciones (0204). */

/** «9 al 22 de agosto»: como `delAl`, sin su «del», para un título. */
export function deTalATal(desde: string, hasta: string): string {
  return delAl(desde, hasta).replace(/^(del|el) /, '');
}

/** «21 dic al 3 ene»: en una fila, donde no cabe el mes entero. */
export function enCorto(desde: string, hasta: string): string {
  const mes = (f: string) =>
    new Date(`${f}T12:00:00Z`)
      .toLocaleDateString('es-ES', { month: 'short', timeZone: 'UTC' })
      .replace('.', '');
  const dia = (f: string) => String(Number(f.slice(8, 10)));
  if (desde === hasta) return `${dia(desde)} ${mes(desde)}`;
  return desde.slice(0, 7) === hasta.slice(0, 7)
    ? `${dia(desde)} al ${dia(hasta)} ${mes(hasta)}`
    : `${dia(desde)} ${mes(desde)} al ${dia(hasta)} ${mes(hasta)}`;
}

export function cuantosDias(dias: number): string {
  return `${diasEnLetra(dias)} ${dias === 1 ? 'día' : 'días'}`;
}

export function elDiaDespues(fecha: string, dias = 1): string {
  return new Date(Date.parse(`${fecha}T12:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}

/** Cuántos días van de una fecha a otra. A mediodía UTC: sin decimales aunque cambie la hora. */
export function cuantosHay(desde: string, hasta: string): number {
  return (Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / 86_400_000;
}
