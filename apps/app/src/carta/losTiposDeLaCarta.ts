import { elTipoParaHacienda, type CategoriaFiscal, type TipoParaHacienda } from '@estook/dominio';
import type { UnPlato } from './contrato.ts';

/** Lo que usan las piezas de «Para Hacienda» (0185), fuera de ellas para que se refresquen solas. */

/** El color de cada tipo, con los de la app: así se ven bien en claro y en oscuro. */
export const EL_COLOR: Readonly<Record<TipoParaHacienda['color'], string>> = {
  ambar: 'var(--color-app-almacen)',
  // El trigo, del ámbar de aviso hacia el texto: en oscuro no se confunde con la comida.
  trigo: 'color-mix(in srgb, var(--color-atencion) 72%, var(--color-texto))',
  turquesa: 'var(--color-app-servicio)',
  rojo: 'var(--color-mal)',
  morado: 'var(--color-app-equipo)',
  pizarra: 'var(--color-texto-suave)',
};

export function elColorDelTipo(categoria: CategoriaFiscal): string {
  return EL_COLOR[elTipoParaHacienda(categoria).color];
}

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
