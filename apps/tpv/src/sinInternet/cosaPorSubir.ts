import type { CategoriaFiscal, LoQueSePasaPorLaCaja } from '@estook/dominio';

/** Lo que lleva cada cosa de la cola de sin internet (`laCola.ts`). */

/**
 * Con qué se sube: el turno vivo de quien lo hizo, o su entrada sin internet; o **sin turno**,
 * lo fichado en la caja sin internet, que lleva su PIN cifrado (0124).
 */
export type ConQueSeSube =
  { readonly turno: string } | { readonly entrada: string } | { readonly sinTurno: true };

/** Lo que se enseña de un plato guardado, en la mesa y en «Por subir». */
export interface LineaGuardada {
  readonly nombre: string;
  readonly cantidad: number;
  readonly precioCentimos: number;
}

/** **Un plato pedido sin internet**, con su id y su menú: para cobrarlo, también por platos (0157). */
export interface PlatoGuardado extends LineaGuardada {
  readonly id: string;
  readonly parteDe: string | null;
  /** Qué plato y qué menú son, y lo que es para Hacienda (0185, 1 · 2): el IVA del justificante. */
  readonly platoId?: string | null;
  readonly menuId?: string | null;
  readonly paraHacienda?: CategoriaFiscal | null;
  readonly precioDeCartaCentimos?: number | null;
}

/** **Lo cobrado sin internet** (M20C · 2, 0157), para la mesa, el plano y «Cómo va». */
export interface CobroGuardado {
  readonly justificante: string;
  readonly importe: number;
  readonly que: 'toda' | 'platos' | 'parte';
  readonly lineas: readonly string[];
  readonly parte: { readonly parte: number; readonly de: number } | null;
  /** Con esto la mesa queda pagada del todo. */
  readonly liberada: boolean;
  readonly pagos: readonly { readonly forma: string; readonly importe: number }[];
  readonly propina: number;
  readonly propinaAlBote: boolean;
  readonly turnoId: string | null;
}

export interface CosaPorSubir {
  /** También su clave de idempotencia. */
  readonly id: string;
  readonly nombre: string;
  readonly entrada: unknown;
  /** El reloj del aparato al hacerlo: al subir se manda cuánto hace, no qué hora era. */
  readonly hechoEn: number;
  readonly quien: { readonly id: string; readonly nombre: string };
  readonly con: ConQueSeSube;
  /** «Mesa 4 · 3 platos mandados», para «Por subir». */
  readonly que: string;
  readonly cuentaId?: string;
  readonly lineas?: readonly LineaGuardada[];
  /** Todos los platos pedidos, con su id y su menú (0157): para cobrarlos sin internet. */
  readonly platos?: readonly PlatoGuardado[];
  /** Lo cobrado sin internet (0157). */
  readonly cobro?: CobroGuardado;
  /** Lo que no se pudo hacer al subir, dicho para quien lo mira. Sin poner, aún espera. */
  readonly fallo?: string;
  /**
   * **Espera a otro aparato** (0157): no es un fallo; se vuelve a intentar solo, en su orden. Lo dice
   * para quien mira «Por subir».
   */
  readonly espera?: string;
  /**
   * **Lo que la cocina tiene que ver**, para pasárselo a la caja de centro (T5 · 2 · 2, 0123):
   * lo mandado y lo marchado sin internet.
   */
  readonly paraLaCaja?: LoQueSePasaPorLaCaja;
  /** La caja ya lo tiene: la cocina lo ha recibido. Al subir, Estook no lo vuelve a imprimir. */
  readonly enLaCaja?: true;
}
