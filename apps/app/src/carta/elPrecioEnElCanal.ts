import { comisionDe, loQueTeQueda } from '@estook/dominio';
import { comoDinero } from '../almacen/contrato.ts';
import type { UnCanal } from './contrato.ts';

/**
 * **Lo que dice la ficha del plato bajo el precio de una plataforma**: lo que se lleva y lo que queda.
 *
 * **El de Uber Eats ya no está en la ficha** (0199, parte 2, punto 13): era el mismo dato que el de la
 * columna «En Uber» de Carta online, en dos sitios. Se pone allí, con su regla y sus cuentas. El de
 * Glovo sigue aquí hasta que tenga su pestaña en Carta online (Glovo · 2).
 */
export function loQueDiceElPrecioDelCanal({
  canal,
  precioDeSala,
  precioPropio,
}: {
  readonly canal: UnCanal;
  readonly precioDeSala: number | null;
  readonly precioPropio: number | null;
}): string | undefined {
  const lleva = loQueSeLleva(canal, precioPropio ?? precioDeSala);
  if (precioPropio !== null) return lleva;
  const deDonde = `Igual que sala${precioDeSala === null ? '' : ` (${comoDinero(precioDeSala)})`}`;
  return lleva === undefined ? deDonde : `${deDonde} · ${lleva}`;
}

/** Lo que se lleva la plataforma de ese precio (su comisión y el envase) y lo que queda. */
function loQueSeLleva(canal: UnCanal, precio: number | null): string | undefined {
  if (precio === null || canal.comisionPorcentaje === null || canal.comisionPorcentaje <= 0) {
    return undefined;
  }
  const queda = loQueTeQueda(precio, canal.comisionPorcentaje, canal.envaseCentimos);
  const comision = comisionDe(precio, canal.comisionPorcentaje) + (canal.envaseCentimos ?? 0);
  return `${canal.nombre} se lleva ${comoDinero(comision)}: te quedan ${comoDinero(queda)}`;
}
