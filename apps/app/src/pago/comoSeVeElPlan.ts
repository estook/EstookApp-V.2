import type { CSSProperties } from 'react';
import { centimos, conSimbolo, type CodigoDePlan } from '@estook/dominio';

/** El color de cada plan, el mismo que en la web (0235). La Pausa no sale al elegir plan. */
const COLOR: Readonly<Record<CodigoDePlan, string>> = {
  gestion: '#a78bfa',
  esencial: '#38bdf8',
  pro: '#ff7a00',
  pay: '#22c55e',
  pausa: '#a78bfa',
};

export const elColorDe = (codigo: CodigoDePlan) => ({ '--c': COLOR[codigo] }) as CSSProperties;

/** «69», «14,99», «1.138,50»: la cifra grande, con céntimos solo si los hay. */
export function laCifra(importe: number): string {
  return conSimbolo(centimos(importe)).replace(/\s?€$/, '').replace(/,00$/, '');
}
