import { diaYMes, fechaEnLetra, masDias, type FechaOperativa } from '@estook/dominio';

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

/** «15 de enero» si es de este año, por delante o por detrás; más lejos, con el año, o no se sabría cuál. */
export const elDiaCorto = (fecha: string, ahora = Date.now()): string =>
  Math.abs(new Date(fecha).getTime() - ahora) > 320 * 86_400_000
    ? elDia(fecha)
    : elDiaSinAno(fecha);

/** «el 15», si es del mismo mes que la víspera, que se acaba de decir; o «el 1 de febrero». */
export const elDiaTrasLaVispera = (fecha: string, ahora?: number): string => {
  const dia = enMadrid(fecha);
  return dia.endsWith('-01') ? elDiaCorto(fecha, ahora) : String(Number(dia.slice(8)));
};

/** El día antes: «14 de enero», de lo que acaba el 15. */
export const laVispera = (fecha: string, ahora?: number): string =>
  elDiaCorto(masDias(enMadrid(fecha), -1), ahora);
