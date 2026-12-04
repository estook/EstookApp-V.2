import {
  PASE_DEL_POSTRE,
  PRIMER_PASE_QUE_SE_ANADE,
  ULTIMO_PASE_QUE_SE_ANADE,
} from '@estook/dominio';
import type { LaMesa } from '../datos/tipos.ts';
import type { Borrador } from './comanda.ts';

/**
 * **Los pases, en pestañas encima de la cuenta** (T2, Anexo 11.10; el sistema de estados, 0163):
 * **Bebidas · P1 · P2 · Postre · P3**. Lo que se toca va al pase marcado, y **el pase lo elige el
 * camarero** (Richi, 28-oct): ningún plato está atado a un pase, ni cambiar de página de la carta
 * lo cambia.
 *
 * - **Un pase marchado se cierra** con su candado (la maqueta de cristal, 0162): lo que se pida
 *   después nunca va a un pase que la cocina ya tiene.
 * - **La última pestaña es el pase que se añade** (Richi, 4-dic: «el botón Extra pasa a ser P3; una
 *   vez enviado se convierte en P4, y así»): el primero desde el 3 que aún no se ha marchado.
 * - **El postre es el 9 por dentro** (`PASE_DEL_POSTRE`): siempre el último, salgan los que salgan.
 *
 * Bebidas no es un pase: va a la barra al momento, al mandar.
 */

/** Bebidas, o el número del pase: 1, 2, el que se añade (3 a 8) o el postre (9). */
export type PestanaDelPase = 'bebidas' | number;

/** El número del pase de una pestaña; nulo en Bebidas, que no es un pase. */
export function elNumeroDelPase(pestana: PestanaDelPase): number | null {
  return pestana === 'bebidas' ? null : pestana;
}

export function laPestanaDelPase(numero: number | null): PestanaDelPase {
  return numero ?? 'bebidas';
}

/** Si la cocina ya tiene el pase: marchado (el P1, en cuanto se manda), y no se elige. */
export function estaCerrado(mesa: LaMesa | undefined, numero: number): boolean {
  return (mesa?.pases ?? []).some((p) => p.numero === numero && p.marchadoEn !== null);
}

/** El pase que se añade: el primero desde el 3 que no está cerrado (P3, y al marcharlo, P4…). */
export function elPaseQueSeAnade(mesa: LaMesa | undefined): number {
  for (let n = PRIMER_PASE_QUE_SE_ANADE; n < ULTIMO_PASE_QUE_SE_ANADE; n++) {
    if (!estaCerrado(mesa, n)) return n;
  }
  return ULTIMO_PASE_QUE_SE_ANADE;
}

/** Las cinco pestañas, siempre en el mismo sitio: Bebidas · P1 · P2 · Postre · P3 (o P4…). */
export function lasPestanasDeLosPases(mesa: LaMesa | undefined): readonly PestanaDelPase[] {
  return ['bebidas', 1, 2, PASE_DEL_POSTRE, elPaseQueSeAnade(mesa)];
}

export function elNombreDeLaPestana(pestana: PestanaDelPase): string {
  if (pestana === 'bebidas') return 'Bebidas';
  return pestana >= PASE_DEL_POSTRE ? 'Postre' : `P${String(pestana)}`;
}

export type ComoVaLaPestana = 'salio' | 'en_marcha' | 'en_espera' | null;

/** Cómo va cada pase, para su pestaña: salió, en marcha, en espera, o nada. */
export function comoVaElPase(mesa: LaMesa | undefined, pestana: PestanaDelPase): ComoVaLaPestana {
  const numero = elNumeroDelPase(pestana);
  if (numero === null || mesa === undefined) return null;
  const pase = mesa.pases.find((p) => p.numero === numero);
  if (pase === undefined) return null;
  if (pase.haSalido) return 'salio';
  return pase.marchadoEn === null ? 'en_espera' : 'en_marcha';
}

/**
 * **A qué pase va la comida** cuando no hay uno marcado (con «Bebidas» marcada, o al abrir): el
 * último que ya tiene algo y sigue abierto, que es lo que suele querer el camarero cuando añade; si
 * no hay ninguno, el primero abierto de P1 y P2, y si están cerrados, el que se añade. Nunca el
 * postre, que se elige a propósito, ni uno cerrado.
 */
export function elPaseDeLaComida(mesa: LaMesa | undefined, borrador: Borrador = []): number {
  const conAlgo = [
    ...(mesa?.platos ?? []).flatMap((p) =>
      p.destino === 'cocina' && p.pase !== null && p.estado !== 'quitado' ? [p.pase] : [],
    ),
    ...borrador.flatMap((l) => (l.pase === null ? [] : [l.pase])),
  ].filter((n) => n < PASE_DEL_POSTRE && !estaCerrado(mesa, n));
  if (conAlgo.length > 0) return Math.max(...conAlgo);
  return [1, 2].find((n) => !estaCerrado(mesa, n)) ?? elPaseQueSeAnade(mesa);
}

/**
 * La que sale marcada al abrir la mesa: en una sin nada, Bebidas (se sientan y piden de beber); si
 * no, la de la comida.
 */
export function laPestanaDeFabrica(mesa: LaMesa | undefined): PestanaDelPase {
  const platos = (mesa?.platos ?? []).filter((p) => p.estado !== 'quitado');
  if (platos.length === 0) return 'bebidas';
  return elPaseDeLaComida(mesa);
}

/**
 * La marcada, si sigue valiendo: si su pase se ha marchado mientras tanto (el camarero marcó «P2» y
 * luego lo marchó), pasa sola al que se añade, como en la maqueta.
 */
export function laPestanaQueVale(
  mesa: LaMesa | undefined,
  marcada: PestanaDelPase,
): PestanaDelPase {
  if (marcada === 'bebidas' || !estaCerrado(mesa, marcada)) return marcada;
  return elPaseQueSeAnade(mesa);
}

/** Los pases a los que se puede mover un plato sin mandar: los abiertos, con el postre al final. */
export function losPasesQueSeEligen(mesa: LaMesa | undefined): number[] {
  return [1, 2, elPaseQueSeAnade(mesa), PASE_DEL_POSTRE].filter((n) => !estaCerrado(mesa, n));
}
