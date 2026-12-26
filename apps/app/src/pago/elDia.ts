import { diaYMes, fechaEnLetra, type FechaOperativa } from '@estook/dominio';

const enMadrid = (fecha: string) =>
  (/^\d{4}-\d{2}-\d{2}$/.test(fecha)
    ? fecha
    : new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(
        new Date(fecha),
      )) as FechaOperativa;

/** «25 de enero de 2027», de una fecha o de un instante, en Madrid. */
export const elDia = (fecha: string): string => fechaEnLetra(enMadrid(fecha));

/** «25 de enero», cuando el año se sabe. */
export const elDiaSinAno = (fecha: string): string => diaYMes(enMadrid(fecha));
