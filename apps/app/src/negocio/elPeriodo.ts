/** Cómo se dicen los periodos de Servicio y de Negocio (0240), y con qué se comparan. */
import type { ConQueSeCompara, PeriodoDeNegocio, UnPeriodoDeNegocio } from '@estook/dominio';

const enElDia = (fecha: string) => new Date(`${fecha}T12:00:00Z`);
const dicho = (fecha: string, opciones: Intl.DateTimeFormatOptions) =>
  enElDia(fecha).toLocaleDateString('es-ES', { timeZone: 'UTC', ...opciones });
const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);
/** «dic», sin el punto que le pone el navegador a algunos meses. */
export const elMesCorto = (fecha: string) => dicho(fecha, { month: 'short' }).replace('.', '');
export const elDiaDeLaSemana = (fecha: string) => dicho(fecha, { weekday: 'long' });

/** «Lunes 28 de diciembre». */
export function elDiaEntero(fecha: string): string {
  const numero = String(enElDia(fecha).getUTCDate());
  return conMayuscula(`${elDiaDeLaSemana(fecha)} ${numero} de ${dicho(fecha, { month: 'long' })}`);
}

type LoQueSeNombra = Pick<UnPeriodoDeNegocio, 'desde' | 'hasta'> & {
  readonly periodo: PeriodoDeNegocio;
  readonly hoy: string;
};

/** El de las flechas, en corto: «Hoy», «Esta semana», «21 dic – 27 dic», «Noviembre», «2026». */
export function elPeriodoEnCorto({ periodo, desde, hasta, hoy }: LoQueSeNombra): string {
  const n = (fecha: string) => String(enElDia(fecha).getUTCDate());
  if (periodo === 'dia') {
    if (desde === hoy) return 'Hoy';
    const suMes = desde.slice(0, 7) === hoy.slice(0, 7) ? '' : ` ${elMesCorto(desde)}`;
    return conMayuscula(`${elDiaDeLaSemana(desde)} ${n(desde)}${suMes}`);
  }
  if (periodo === 'semana') {
    if (hoy >= desde && hoy <= hasta) return 'Esta semana';
    return `${n(desde)} ${elMesCorto(desde)} – ${n(hasta)} ${elMesCorto(hasta)}`;
  }
  if (periodo === 'mes') {
    const ano = desde.slice(0, 4) === hoy.slice(0, 4) ? '' : ` ${desde.slice(0, 4)}`;
    return `${conMayuscula(dicho(desde, { month: 'long' }))}${ano}`;
  }
  return desde.slice(0, 4);
}

/** Con qué se compara: «el lunes anterior», «la semana anterior», «noviembre», «2025». */
export function conQueSeCompara(
  periodo: PeriodoDeNegocio,
  con: ConQueSeCompara,
  antesDesde: string,
): string {
  if (periodo === 'dia') {
    return con === 'anio'
      ? 'el mismo día del año pasado'
      : `el ${elDiaDeLaSemana(antesDesde)} anterior`;
  }
  if (periodo === 'semana') {
    return con === 'anio' ? 'la misma semana del año pasado' : 'la semana anterior';
  }
  if (periodo === 'mes') {
    const mes = dicho(antesDesde, { month: 'long' });
    return con === 'anio' ? `${mes} de ${antesDesde.slice(0, 4)}` : mes;
  }
  return antesDesde.slice(0, 4);
}
