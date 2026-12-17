import type { UnPlato } from './contrato.ts';

/** Lo que usan las piezas de «Para Hacienda» (0185), fuera de ellas para que se refresquen solas. */

/** El color de cada tipo: en `@estook/ui`, que lo usa también Estook TPV (0190, la parte 3). */
export { EL_COLOR_DEL_TIPO as EL_COLOR, elColorDelTipo } from '@estook/ui';

const COMO_TIPO = new Intl.NumberFormat('es-ES', { style: 'percent', maximumFractionDigits: 1 });

/** «10 %», «4 %», «21 %»; «—» si en ese territorio no hay regla. */
export function comoTipo(tipo: number | null | undefined): string {
  return tipo === null || tipo === undefined ? '—' : COMO_TIPO.format(tipo);
}

/** Los platos que Estook no sabe seguro qué son y nadie ha mirado. */
export function losPorRevisar(platos: readonly UnPlato[]): readonly UnPlato[] {
  return platos.filter(
    (p) => p.activo && p.paraHacienda !== undefined && p.paraHacienda.dudaCon !== null,
  );
}
