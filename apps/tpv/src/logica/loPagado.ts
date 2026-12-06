import type { LaMesa, PlatoDeLaCuenta } from '../datos/tipos.ts';

/**
 * **Lo pagado de una mesa** (la mesa que paga y se queda, 0167; Richi, 6-dic): «desacoplar el cobro de
 * una mesa de su liberación». La mesa puede pagar una caña, un plato, una parte o un importe y seguir
 * abierta. Aquí se cuenta, como lo cuenta la API, sin red:
 *
 *   · **consumido**: lo que se cobra. En una mesa, lo mandado: lo que no ha salido del aparato no se
 *     ha servido, y no entra en ningún cobro. En la barra y para llevar, todo (la venta rápida
 *     manda y cobra a la vez, como siempre).
 *   · **pagado**: lo cobrado ya, con todos sus tickets.
 *   · **pendiente**: lo que falta. Con cero, la mesa está pagada y se puede liberar.
 *
 * Y de cada plato, cuántas unidades están pagadas: «4 Cañas» con «1 de 4 pagadas».
 */
export interface LoPagadoDeLaMesa {
  readonly consumido: number;
  readonly pagado: number;
  readonly pendiente: number;
  /** Las unidades pagadas de cada plato; sin él, ninguna. */
  readonly unidades: ReadonlyMap<string, number>;
  /** Lo que hay en la cuenta sin mandar (de otro aparato): no entra en el cobro. */
  readonly sinMandar: number;
  /** Pagada entera, con algo pagado: «Liberar mesa» en vez de «Cobrar». */
  readonly pagada: boolean;
  /**
   * **La API ya sabe cobrar sin liberar** (0167). Una de antes no dice la ronda: la web se publica al
   * fusionar y la API se despliega después, y entretanto no se le manda nada que no entienda.
   */
  readonly conLaApiNueva: boolean;
}

/** Si un plato entra en el cobro: vivo y, en una mesa, mandado (o ya pagado de antes). */
export function seCobra(
  tipo: string,
  p: PlatoDeLaCuenta,
  pagadas: ReadonlyMap<string, number>,
): boolean {
  if (p.estado === 'quitado') return false;
  return tipo !== 'mesa' || p.estado !== 'sin_mandar' || pagadas.has(p.id);
}

/** Las unidades pagadas de cada plato, como las dice la API. */
export function lasUnidadesPagadas(mesa: LaMesa): Map<string, number> {
  const cobrado = mesa.cobrado;
  const unidades = new Map<string, number>();
  if (cobrado === undefined) return unidades;
  for (const p of mesa.platos) {
    if (cobrado.lineas.includes(p.id)) unidades.set(p.id, p.cantidad);
    else {
      const algunas = cobrado.unidades?.[p.id];
      if (algunas !== undefined && algunas > 0) unidades.set(p.id, Math.min(algunas, p.cantidad));
    }
  }
  return unidades;
}

export function loPagadoDeLaMesa(mesa: LaMesa): LoPagadoDeLaMesa {
  const unidades = lasUnidadesPagadas(mesa);
  const conLaApiNueva = mesa.cobrado?.ronda !== undefined;
  // Una API de antes cobra la cuenta entera, mandado o no: se cuenta como ella.
  const seCobran = mesa.platos.filter((p) =>
    conLaApiNueva ? seCobra(mesa.tipo, p, unidades) : p.estado !== 'quitado',
  );
  const consumido = seCobran.reduce((s, p) => s + p.precioCentimos * p.cantidad, 0);
  const pagado = mesa.cobrado?.importe ?? 0;
  const pendiente = Math.max(0, consumido - pagado);
  const sinMandar = mesa.platos
    .filter(
      (p) =>
        mesa.tipo === 'mesa' &&
        p.estado === 'sin_mandar' &&
        p.parteDe === null &&
        !unidades.has(p.id),
    )
    .reduce((s, p) => s + p.cantidad, 0);
  return {
    consumido,
    pagado,
    pendiente,
    unidades,
    sinMandar,
    pagada: pagado > 0 && pendiente === 0,
    conLaApiNueva,
  };
}

/** Lo que falta por pagar de un plato, en unidades. */
export function loQueFaltaDelPlato(
  p: PlatoDeLaCuenta,
  unidades: ReadonlyMap<string, number>,
): number {
  return Math.max(0, p.cantidad - (unidades.get(p.id) ?? 0));
}
