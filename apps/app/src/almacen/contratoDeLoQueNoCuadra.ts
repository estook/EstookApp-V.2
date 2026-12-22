import type { PorQueNoCuadra } from '@estook/dominio';
import { conUnidadDeUso } from './contrato.ts';

/** Lo que devuelve `lo_que_no_cuadra` (0199, 27): los productos en negativo, con su causa. */
export interface ProductoQueNoCuadra {
  readonly id: string;
  readonly nombre: string;
  readonly categoria: string | null;
  readonly miniatura: string | null;
  readonly foto: string | null;
  readonly unidadDeUso: string;
  readonly hay: number;
  readonly contadoEl: string | null;
  readonly cuenta: readonly {
    readonly que: 'contado' | 'comprado' | 'vendido' | 'sacado' | 'merma' | 'ajustado';
    readonly cuanto: number;
  }[];
  /** Nulo: quien mira no lo puede arreglar. */
  readonly porQue: PorQueNoCuadra | null;
}

export interface LoQueNoCuadra {
  readonly hoy: string;
  readonly productos: readonly ProductoQueNoCuadra[];
  readonly sinContar: number;
  readonly puedeRegistrarCompras: boolean;
  readonly puedeTocarEscandallos: boolean;
  readonly puedeContar: boolean;
}

/** «−1.991 kg»: con su signo de verdad y el punto de los miles, que aquí se lee en grande. */
export function comoConsta(cuanto: number, unidad: string): string {
  return conUnidadDeUso(cuanto, unidad)
    .replace(/^-/, '−')
    .replace(/\d+/, (entero) => entero.replace(/\B(?=(\d{3})+$)/g, '.'));
}

/** «el lunes 14», «hoy». Las dos fechas vienen del servidor (regla 10). */
export function elDiaDe(fecha: string, hoy: string): string {
  if (fecha === hoy) return 'hoy';
  const dia = new Date(`${fecha}T12:00:00Z`);
  const hace = Math.trunc((new Date(`${hoy}T12:00:00Z`).getTime() - dia.getTime()) / 86_400_000);
  if (hace === 1) return 'ayer';
  // Hasta dos semanas, con el día de la semana: es como se recuerda.
  return hace > 0 && hace <= 14
    ? `el ${dia.toLocaleDateString('es-ES', { weekday: 'long', timeZone: 'UTC' })} ${String(dia.getUTCDate())}`
    : `el ${dia.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', timeZone: 'UTC' })}`;
}
