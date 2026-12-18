import { comoCuadra } from '@estook/dominio';
import type { LoDeUnaPlataforma, Plataforma } from './contrato.ts';

/**
 * **Las cuentas de lo vendido por las plataformas** (M29 · 2 · 3, decisión 0193): las comparten
 * Servicio › Jornada › Cierres de caja y Negocio › Ventas › Resumen. Sus piezas, en `LoVendido.tsx`.
 */

/**
 * **Las piezas de lo vendido por las plataformas** (M29 · 2 · 3, decisión 0193; maqueta aprobada el
 * 18-dic): las comparten Servicio › Jornada › Cierres de caja y Negocio › Ventas › Resumen. Su aspecto,
 * el de la maqueta, en `lo-vendido.css`.
 */

export const NOMBRE_DE_LA_PLATAFORMA: Readonly<Record<Plataforma, string>> = {
  uber_eats: 'Uber Eats',
  glovo: 'Glovo',
};

/** El color de cada canal, el mismo en las barras, los puntos y las gráficas. */
export const COLOR_DEL_CANAL: Readonly<Record<'caja' | Plataforma, string>> = {
  caja: 'var(--caja)',
  uber_eats: 'var(--uber)',
  glovo: 'var(--glovo)',
};

/** La clase de la tarjeta de cada canal. */
export const CLASE_DEL_CANAL: Readonly<Record<'caja' | Plataforma, string>> = {
  caja: 'caja',
  uber_eats: 'uber',
  glovo: 'glovo',
};

/** «83,4 %» de `parte` sobre `todo`; nada si no hay todo. */
export function elPorcentaje(parte: number, todo: number): string {
  if (todo <= 0) return '';
  return `${((parte / todo) * 100).toLocaleString('es-ES', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} %`;
}

/** «▲ 6,4 %» o «▼ 2,0 %», frente a lo de antes. Nulo si antes no hubo nada. */
export function laVariacion(
  ahora: number,
  antes: number | null | undefined,
): { readonly texto: string; readonly sube: boolean } | null {
  if (antes === null || antes === undefined || antes <= 0) return null;
  const cambio = ((ahora - antes) / antes) * 100;
  return {
    texto: `${cambio >= 0 ? '▲' : '▼'} ${Math.abs(cambio).toLocaleString('es-ES', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} %`,
    sube: cambio >= 0,
  };
}

/** Lo que se llevan: comisión y envases. */
export function loQueSeLlevan(plataformas: readonly LoDeUnaPlataforma[]): number {
  return plataformas.reduce((s, p) => s + p.comision + p.envase, 0);
}

export function loVendidoPorTodas(plataformas: readonly LoDeUnaPlataforma[]): number {
  return plataformas.reduce((s, p) => s + p.vendido, 0);
}

/** «1 cancelado, que no cuenta», «3 cancelados» o «Ninguno cancelado». */
export function losCancelados(cuantos: number, conPorque = true): string {
  if (cuantos === 0) return 'Ninguno cancelado';
  if (cuantos === 1) return conPorque ? '1 cancelado, que no cuenta' : '1 cancelado';
  return conPorque
    ? `${String(cuantos)} cancelados, que no cuentan`
    : `${String(cuantos)} cancelados`;
}

/** El color del cuadre: verde si cuadra, ámbar si es poco y rojo si es mucho. */
export function claseDelCuadre(diferencia: number): string {
  const como = comoCuadra(diferencia);
  return como === 'cuadra' ? 'cuadra' : como === 'poco' ? 'descuadra' : 'descuadra mucho';
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** «2026-12-17» → «Jueves, 17 dic». */
export function elDiaCorto(fecha: string): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  const dia = DIAS[d.getUTCDay()] ?? '';
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${String(d.getUTCDate())} ${MESES[d.getUTCMonth()] ?? ''}`;
}

/** «2026-12-17» → «Jue 17 dic». */
export function elDiaMini(fecha: string): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  const dia = DIAS[d.getUTCDay()] ?? '';
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1, 3)} ${String(d.getUTCDate())} ${MESES[d.getUTCMonth()] ?? ''}`;
}

/** El día de la semana: «jueves». */
export function elDiaDeLaSemana(fecha: string): string {
  return DIAS[new Date(`${fecha}T12:00:00Z`).getUTCDay()] ?? '';
}

/** `fecha` más `dias` (negativo, hacia atrás), como texto «AAAA-MM-DD». */
export function otroDia(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function laHora(instante: string): string {
  return new Date(instante).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

/** «12 h 46 min» entre dos instantes. */
export function cuantoDuro(desde: string, hasta: string): string {
  const minutos = Math.max(0, Math.trunc((Date.parse(hasta) - Date.parse(desde)) / 60_000));
  const h = Math.floor(minutos / 60);
  return h === 0 ? `${String(minutos)} min` : `${String(h)} h ${String(minutos % 60)} min`;
}

/** «≈ 1.420 €»: una previsión, en euros sin céntimos. Solo para presentar. */
export function enEurosRedondos(centimos: number): string {
  return `${(centimos / 100).toLocaleString('es-ES', { maximumFractionDigits: 0 })} €`;
}

/** **El orden de los canales**, el de la maqueta: Uber Eats y después Glovo (la caja va siempre antes). */
const ORDEN: Readonly<Record<Plataforma, number>> = { uber_eats: 0, glovo: 1 };
export function enSuOrden<T extends { readonly plataforma: Plataforma }>(
  plataformas: readonly T[] | undefined,
): T[] {
  return [...(plataformas ?? [])].sort((a, b) => ORDEN[a.plataforma] - ORDEN[b.plataforma]);
}
