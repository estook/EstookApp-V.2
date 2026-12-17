import {
  comisionDe,
  loQueTeQueda,
  precioEnLaPlataforma,
  type LaReglaDelPrecio,
} from '@estook/dominio';
import { comoDinero } from '../almacen/contrato.ts';
import type { UnCanal } from './contrato.ts';

/**
 * **Lo que dice la ficha del plato bajo el precio de un canal** (17-dic, lo que vio Richi en IKATZ).
 *
 * El precio de Uber del plato y el de la columna «En Uber» de Carta online **son el mismo dato** (el
 * precio por canal, 0086): escrito, manda él, en naranja; vacío, manda la regla de Carta online (el de
 * sala más el tanto por ciento, la 0192). La ficha decía «Igual que sala» aunque la regla subiera el
 * precio, y su «te quedan» no cuadraba con el de Carta online. Ahora las dos usan las mismas cuentas
 * del dominio: `precioEnLaPlataforma` y `loQueTeQueda`, con la comisión y el envase.
 */
export function loQueDiceElPrecioDelCanal({
  canal,
  precioDeSala,
  precioPropio,
  reglaDeUber,
}: {
  readonly canal: UnCanal;
  readonly precioDeSala: number | null;
  readonly precioPropio: number | null;
  /** La regla de Carta online › Uber Eats; nula si no hay (y entonces es el de sala). */
  readonly reglaDeUber: LaReglaDelPrecio | null | undefined;
}): string | undefined {
  const regla = laReglaDelCanal(canal, reglaDeUber);
  const conRegla = regla !== null && regla.porcentaje > 0;
  const vale = elPrecioEnElCanal({ canal, precioDeSala, precioPropio, reglaDeUber });
  const lleva = loQueSeLleva(canal, vale);
  if (precioPropio !== null) return lleva;
  const deDonde = conRegla
    ? `Sala + ${String(regla.porcentaje).replace('.', ',')} %, la regla de Carta online${vale === null ? '' : ` (${comoDinero(vale)})`}`
    : `Igual que sala${precioDeSala === null ? '' : ` (${comoDinero(precioDeSala)})`}`;
  return lleva === undefined ? deDonde : `${deDonde} · ${lleva}`;
}

/** El precio que va al canal: el propio; si no, el de sala con la regla de Uber (si la hay). */
export function elPrecioEnElCanal({
  canal,
  precioDeSala,
  precioPropio,
  reglaDeUber,
}: {
  readonly canal: UnCanal;
  readonly precioDeSala: number | null;
  readonly precioPropio: number | null;
  readonly reglaDeUber: LaReglaDelPrecio | null | undefined;
}): number | null {
  const regla = laReglaDelCanal(canal, reglaDeUber);
  return regla === null
    ? (precioPropio ?? precioDeSala)
    : precioEnLaPlataforma(precioDeSala, precioPropio, regla).centimos;
}

/** Solo Uber tiene regla hoy; Glovo la tendrá con Glovo · 2. */
function laReglaDelCanal(
  canal: UnCanal,
  reglaDeUber: LaReglaDelPrecio | null | undefined,
): LaReglaDelPrecio | null {
  return canal.canal === 'uber_eats' ? (reglaDeUber ?? null) : null;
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
