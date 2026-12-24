import type { CosaPorSubir } from './cosaPorSubir.ts';
import { laCuentaDe } from './laCola.ts';

/** Cuántas mesas caben por su nombre en la franja; más, «y otras». */
const POR_SU_NOMBRE = 2;

/**
 * **De qué mesas es lo que no ha subido** (0217; Richi, 24-dic): «Mesa 6», «Mesa 6 y Mesa 9» o «Mesa 6,
 * Mesa 9 y otras». Nulo si nada es de una mesa (lo de la caja): entonces se dice como siempre. Cada cosa
 * lleva su mesa delante de lo que es («Mesa 6 · mandar a cocina»).
 */
export function deQueMesas(cosas: readonly CosaPorSubir[]): string | null {
  const nombres: string[] = [];
  let sinMesa = false;
  for (const cosa of cosas) {
    const nombre = laCuentaDe(cosa) === null ? '' : (cosa.que.split(' · ')[0] ?? '').trim();
    if (nombre === '') sinMesa = true;
    else if (!nombres.includes(nombre)) nombres.push(nombre);
  }
  if (nombres.length === 0) return null;
  if (sinMesa || nombres.length > POR_SU_NOMBRE) {
    return `${nombres.slice(0, POR_SU_NOMBRE).join(', ')} y otras`;
  }
  return nombres.join(' y ');
}
