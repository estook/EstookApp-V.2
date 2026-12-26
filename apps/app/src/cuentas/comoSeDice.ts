import {
  enumerar,
  fechaEnLetra,
  fechaOperativa,
  masDias,
  nombreDelDia,
  plural,
} from '@estook/dominio';
import type { LasCuentas, UnDiaDeLasCuentas } from './contrato.ts';

/** Cómo se dice cada cosa de las cuentas (0232): los textos de la maqueta, con sus casos. */

const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** «Jueves, 24». */
export function elDiaCorto(fecha: string): string {
  return `${conMayuscula(nombreDelDia(fechaOperativa(fecha)))}, ${String(Number(fecha.slice(8)))}`;
}

/** «Jueves, 24 de diciembre». */
export function elDiaEntero(fecha: string): string {
  const dia = fechaOperativa(fecha);
  return `${conMayuscula(nombreDelDia(dia))}, ${fechaEnLetra(dia).replace(/ de \d+$/, '')}`;
}

/** «Hoy», «Ayer» o «Miércoles»; de hace más de una semana, con su número. */
export function comoSeLlamaElDia(fecha: string, hoy: string): string {
  if (fecha === hoy) return 'Hoy';
  if (fecha === masDias(fechaOperativa(hoy), -1)) return 'Ayer';
  if (fecha > masDias(fechaOperativa(hoy), -7)) {
    return conMayuscula(nombreDelDia(fechaOperativa(fecha)));
  }
  return elDiaCorto(fecha);
}

/** «¿Cuánto se vendió ayer, jueves?». */
export function laPregunta(fecha: string, hoy: string): string {
  const dia = nombreDelDia(fechaOperativa(fecha));
  return comoSeLlamaElDia(fecha, hoy) === 'Ayer'
    ? `¿Cuánto se vendió ayer, ${dia}?`
    : `¿Cuánto se vendió el ${dia}?`;
}

/** «Diciembre», «2026», «Esta semana». */
export function elNombreDelPeriodo(cuentas: Pick<LasCuentas, 'periodo' | 'desde'>): string {
  if (cuentas.periodo === 'semana') return 'Esta semana';
  if (cuentas.periodo === 'semana_pasada') return 'La semana pasada';
  if (cuentas.periodo === 'ano') return cuentas.desde.slice(0, 4);
  const mes = fechaEnLetra(fechaOperativa(cuentas.desde)).split(' de ')[1] ?? '';
  return conMayuscula(mes);
}

/** «Diciembre, hasta ayer»: hasta el último día que tiene su total. */
export function hastaCuando(cuentas: LasCuentas): string {
  const ultimo = cuentas.dias.find((d) => d.como !== 'sin_poner');
  const nombre = elNombreDelPeriodo(cuentas);
  if (ultimo === undefined) return `${nombre}, sin ningún total todavía`;
  const dia = comoSeLlamaElDia(ultimo.fecha, cuentas.hoy);
  const como =
    dia === 'Hoy' || dia === 'Ayer'
      ? dia.toLowerCase()
      : `el ${nombreDelDia(fechaOperativa(ultimo.fecha))} ${String(Number(ultimo.fecha.slice(8)))}`;
  return `${nombre}, hasta ${como}`;
}

/** «vendidos en 2 días, sin IVA». */
export function enCuantosDias(dias: number): string {
  return dias === 0 ? 'sin ningún total' : `vendidos en ${plural(dias, 'día', 'días')}, sin IVA`;
}

/** Lo que explica un día, si algo lo explica: por qué el género salió alto, o que se corrigió. */
export function loQueLoExplica(dia: UnDiaDeLasCuentas): string | null {
  const cosas = [
    dia.albaranes > 1 ? `Se recibieron ${String(dia.albaranes)} albaranes` : null,
    dia.corregido ? 'Total corregido' : null,
  ].filter((c): c is string => c !== null);
  return cosas.length === 0 ? null : enumerar(cosas).replace(' y Total', ' y total');
}
