import { elCambioDelRepartidor } from './para-llevar.ts';

/**
 * **Quién lo lleva y su dinero** (el reparto del local, entrega 2; decisiones 0253 y 0255): las cuentas que
 * hacen igual la caja, el comandero y la API. A domicilio se paga en la puerta: quien lo lleva sale con el
 * cambio que haga falta, cobra, y la caja lo recibe todo junto al volver.
 */

/** Cómo paga el cliente en su puerta. */
export const FORMAS_EN_LA_PUERTA = ['efectivo', 'tarjeta', 'bizum'] as const;
export type FormaEnLaPuerta = (typeof FORMAS_EN_LA_PUERTA)[number];

/** Por qué vuelve un pedido: las cuatro que pasan, como en la maqueta. */
export const MOTIVOS_DE_NO_ENTREGAR = [
  'no_contesta',
  'direccion_mal',
  'no_lo_quiere',
  'no_puede_pagar',
] as const;
export type MotivoDeNoEntregar = (typeof MOTIVOS_DE_NO_ENTREGAR)[number];

export const NOMBRE_DEL_MOTIVO_DE_NO_ENTREGAR: Readonly<Record<MotivoDeNoEntregar, string>> = {
  no_contesta: 'No contesta',
  direccion_mal: 'La dirección está mal',
  no_lo_quiere: 'No lo quiere',
  no_puede_pagar: 'No puede pagar',
};

/** Lo que hace falta saber de un pedido para el cambio. */
export interface LoQuePagaUnPedido {
  /** Lo que se cobra en la puerta, en céntimos. Cero si ya estaba pagado. */
  readonly importe: number;
  /** Cómo dijo que pagaría. Sin decirlo, efectivo: es quien necesita cambio. */
  readonly forma: FormaEnLaPuerta | null;
  /** Con cuánto dijo que paga, en céntimos. Nulo si no lo dijo. */
  readonly pagaCon: number | null;
}

/** Si ese pedido se cobra en efectivo en la puerta. */
export function pagaEnEfectivo(p: LoQuePagaUnPedido): boolean {
  return p.importe > 0 && (p.forma ?? 'efectivo') === 'efectivo';
}

/** Lo que hay que devolver en las puertas de esos pedidos, sumado. */
export function elCambioDeTodos(pedidos: readonly LoQuePagaUnPedido[]): number {
  return pedidos.reduce(
    (s, p) => s + (pagaEnEfectivo(p) ? elCambioDelRepartidor(p.pagaCon, p.importe) : 0),
    0,
  );
}

/**
 * **¿Con cuánto cambio sales?** (Richi, 30-dic: «no siempre saldrán con lo mismo»). Solo se pregunta si
 * alguno paga en efectivo y lo que ya lleva encima no le llega; en los viajes siguientes casi nunca.
 */
export function hayQuePreguntarElCambio(
  pedidos: readonly LoQuePagaUnPedido[],
  yaLleva: number,
): boolean {
  return pedidos.some(pagaEnEfectivo) && (yaLleva <= 0 || yaLleva < elCambioDeTodos(pedidos));
}

/**
 * Las cantidades redondas que se ofrecen: las tres que vienen después de lo que falta. **Nunca menos de lo
 * que hace falta**: con 10 € no se devuelven 23,50 €.
 */
export function lasCantidadesDeCambio(falta: number): readonly number[] {
  if (falta <= 0) return [1000, 2000, 3000, 5000];
  if (falta < 1000) return [1000, 2000, 5000];
  if (falta < 2000) return [2000, 3000, 5000];
  const diez = Math.ceil((falta + 1) / 1000) * 1000;
  const cincuenta = Math.floor(diez / 5000) * 5000 + 5000;
  return [diez, cincuenta, Math.floor(cincuenta / 10000) * 10000 + 10000];
}

// ── Cómo se lee en la caja ────────────────────────────────────────────────────────

const PALABRAS_DEL_REPARTO = ['Cambio', 'Falta', 'Sobra'] as const;

/** El movimiento de caja de quien reparte: «Cambio · Iker». Si al contar no cuadra, «Falta · Iker». */
export function elMovimientoDelReparto(
  que: (typeof PALABRAS_DEL_REPARTO)[number],
  nombre: string,
): string {
  return `${que} · ${nombre}`.slice(0, 120);
}

/**
 * Si un movimiento es del reparto: se lee «Cambio · Iker» a secas, sin «Sacar» delante, para que no parezca
 * una compra. Ningún para qué de los de siempre empieza así.
 */
export function esUnMovimientoDelReparto(motivo: string | null): boolean {
  return motivo !== null && PALABRAS_DEL_REPARTO.some((p) => motivo.startsWith(`${p} · `));
}
