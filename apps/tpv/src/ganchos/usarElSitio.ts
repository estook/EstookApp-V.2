import { createContext, useContext, type CSSProperties } from 'react';
import { estiloEnElLienzo, estiloEnElPlano, type Colocado } from '../plano/elLienzo.ts';

/**
 * **Lo que crecen los huecos del plano del servicio** para llenar la pantalla (Richi, 4-dic: «lo
 * pegado a la derecha, pegado a la derecha»; `plano/elLienzo.ts`). Lo pone el lienzo del plano; sin
 * él (en el editor), todo va en tanto por ciento del plano de 16 por 10.
 */
export const ElRepartoDelLienzo = createContext<{ readonly x: number; readonly y: number } | null>(
  null,
);

/** Dónde se pinta algo dibujado: repartido en el plano del servicio, o como en el editor. */
export function usarElSitio(c: Colocado): CSSProperties {
  const reparto = useContext(ElRepartoDelLienzo);
  return reparto === null ? estiloEnElPlano(c) : estiloEnElLienzo(c, reparto);
}
