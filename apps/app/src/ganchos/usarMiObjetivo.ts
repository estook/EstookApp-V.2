import type { ObjetivoDeVenta, PeriodoDelObjetivo } from '@estook/dominio';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLectura } from './usarLectura.ts';

interface MiObjetivo {
  readonly hay: boolean;
  readonly hoy: string;
  readonly objetivo: (ObjetivoDeVenta & { readonly desde: string; readonly hasta: string }) | null;
  readonly lleva: number;
  readonly platos: {
    readonly nombre: string;
    readonly unidades: number;
    readonly periodo: PeriodoDelObjetivo;
    readonly lleva: number;
  } | null;
}

/** El objetivo de quien mira (0241). En el plan de gestión no hay: las ventas de cada uno son del TPV. */
export function usarMiObjetivo(activa = true) {
  const { yo } = usarSesion();
  return usarLectura<MiObjetivo>('mi_objetivo', {}, activa && yo?.cuenta?.enGestion !== true);
}
