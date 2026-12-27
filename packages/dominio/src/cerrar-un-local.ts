import { enumerar, plural } from './textos.ts';

/**
 * Cerrar un local (decisión 0234, maqueta de la 0233).
 *
 * Se deja de pagar al acabar lo pagado y ese día se cierra en Estook, sin borrar nada. **No se corta un
 * servicio**: si queda algo abierto, espera.
 */

/** En qué punto está un local de la cuenta. */
export type ComoEstaElLocal = 'abierto' | 'se_cierra' | 'terminando' | 'cerrado';

/**
 * Lo que se espera a que se cierre la última mesa, la última caja y a que salga el último. Pasados estos
 * días se cierra igual: si no, una caja olvidada lo dejaría abierto y sin pagar para siempre.
 */
export const DIAS_PARA_TERMINAR = 7;

/** Lo que falta por terminar en un local que ya ha llegado a su día. */
export interface LoQueQuedaAbierto {
  readonly mesas: number;
  /** La barra, para llevar y lo de las plataformas. */
  readonly cuentas: number;
  /** Los nombres de sus cajas abiertas. */
  readonly cajas: readonly string[];
  readonly fichados: number;
}

export function quedaAlgoAbierto(q: LoQueQuedaAbierto): boolean {
  return q.mesas + q.cuentas + q.cajas.length + q.fichados > 0;
}

/** Si ya se puede cerrar: no queda nada abierto, o se ha esperado bastante. */
export function sePuedeCerrarYa(q: LoQueQuedaAbierto, cierraEl: Date, ahora: Date): boolean {
  return (
    !quedaAlgoAbierto(q) ||
    ahora.getTime() - cierraEl.getTime() > DIAS_PARA_TERMINAR * 24 * 3_600_000
  );
}

/** «Quedan 2 mesas y la Caja 1 sin cerrar». Vacío si no queda nada. */
export function loQueQuedaEnLetra(q: LoQueQuedaAbierto): string {
  const cosas = [
    ...(q.mesas > 0 ? [plural(q.mesas, 'mesa', 'mesas')] : []),
    ...(q.cuentas > 0 ? [plural(q.cuentas, 'cuenta', 'cuentas')] : []),
    ...q.cajas.map((c) => (/^caja\b/i.test(c) ? `la ${c}` : `la caja «${c}»`)),
  ];
  const varias = cosas.length > 1 || q.mesas > 1 || q.cuentas > 1;
  const abiertas =
    cosas.length === 0 ? '' : `${varias ? 'Quedan' : 'Queda'} ${enumerar(cosas)} sin cerrar`;
  if (q.fichados === 0) return abiertas;
  const gente = plural(q.fichados, 'persona', 'personas');
  return abiertas === ''
    ? `${q.fichados === 1 ? 'Queda' : 'Quedan'} ${gente} sin fichar la salida`
    : `${abiertas}, y ${gente} sin fichar la salida`;
}

/**
 * Por cuántos locales se pagará al cerrar uno: uno menos de los que se pagan —o de los que ya se habían
 * pedido para el final—, y nunca menos de los que siguen abiertos.
 */
export function losLocalesAlCerrarUno(c: {
  readonly pagados: number;
  /** Los que había pedido pagar cuando acabe lo pagado, si había algo pedido. */
  readonly pedidos: number | null;
  /** Los abiertos que no se van a cerrar, contando el que se cierra ahora. */
  readonly siguen: number;
}): number {
  return Math.max(1, c.siguen - 1, (c.pedidos ?? c.pagados) - 1);
}
