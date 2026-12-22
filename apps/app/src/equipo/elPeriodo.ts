/** De cuándo son las horas y las incidencias: el periodo por su nombre, y las fechas las pone el servidor. */
export type PeriodoDelEquipo = 'semana' | 'mes' | '30';

export function esUnPeriodo(texto: string | null): texto is PeriodoDelEquipo {
  return texto === 'semana' || texto === 'mes' || texto === '30';
}
