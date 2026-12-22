import type { ColorDeLaBotonera } from '@estook/dominio';
import type { LaCartaDeLaSala } from '../datos/tipos.ts';

/** Cómo se reconoce un plato sin leer: su foto o, sin ella, sus iniciales en el color de su sección. */
export interface ComoSeVe {
  readonly miniatura: string | null;
  readonly foto: string | null;
  readonly color: ColorDeLaBotonera | null;
}

export const SIN_FOTO_NI_COLOR: ComoSeVe = { miniatura: null, foto: null, color: null };

/** Lo de cada plato de la carta, por su id. Lo que ya no está en la botonera, sin foto. */
export function comoSeVenLosPlatos(
  carta: LaCartaDeLaSala | undefined,
): ReadonlyMap<string, ComoSeVe> {
  const platos = new Map<string, ComoSeVe>();
  for (const pagina of carta?.paginas ?? []) {
    for (const p of pagina.platos) {
      if (platos.has(p.id)) continue;
      platos.set(p.id, {
        miniatura: p.miniatura,
        foto: p.foto ?? p.miniatura,
        color: p.color ?? pagina.color,
      });
    }
  }
  return platos;
}
