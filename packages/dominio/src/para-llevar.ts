/**
 * **Para llevar** (M29 · 1 · 1; decisiones 0180 y 0181): lo que comparten la API y Estook TPV para que
 * digan lo mismo. Un solo tiempo, el de Ajustes, para todo (Richi, 11-dic: «siempre con el tiempo medio
 * que se ajusta en Ajustes»): la hora de cada pedido, cuándo empieza la cocina lo programado y, con Uber
 * Eats (M29 · 1 · 2), lo que se le manda a Uber.
 */

/** El tiempo de preparación de fábrica, en minutos. */
export const MINUTOS_DE_PREPARACION = 15;
export const TOPES_DE_LOS_MINUTOS_DE_PREPARACION = { minimo: 5, maximo: 120 } as const;

/** Un pedido se pone en ámbar cuando le quedan estos minutos (de fábrica), y en rojo si se pasa. */
export const MINUTOS_DEL_AMBAR_PARA_LLEVAR = 5;
export const TOPES_DE_LOS_MINUTOS_DEL_AMBAR = { minimo: 1, maximo: 30 } as const;

/** Lo que se tarda en llegar a casa del cliente, de fábrica (0253): se suma a la hora de salir. */
export const MINUTOS_DE_REPARTO = 10;
export const TOPES_DE_LOS_MINUTOS_DE_REPARTO = { minimo: 0, maximo: 90 } as const;

/** «¿Con cuánto paga?»: los billetes de un toque, en céntimos. «Justo» es no decir nada. */
export const BILLETES_PARA_PAGAR = [2000, 5000, 10000] as const;

/** Cómo se lleva un pedido del local: lo recoge, o va a domicilio con el repartidor del local. */
export type ComoSeLleva = 'recoge' | 'domicilio';

const MINUTO = 60_000;

/**
 * **A qué hora tiene que salir**: la programada, si la tiene; si no, la de mandarlo a cocina (o la de
 * abrirlo, si aún no se ha mandado) más el tiempo de preparación. En milisegundos.
 */
export function laHoraDeSalida(
  pedido: {
    readonly paraLas: string | null;
    readonly mandadoEn: string | null;
    readonly abiertoEn: string;
  },
  minutosDePreparacion: number,
): number {
  if (pedido.paraLas !== null) return Date.parse(pedido.paraLas);
  return Date.parse(pedido.mandadoEn ?? pedido.abiertoEn) + minutosDePreparacion * MINUTO;
}

/**
 * **A qué hora llega a casa del cliente** (0253): la que se le dijo al programarlo; si no, la de salir más
 * lo que se tarda. Lo que se recoge está a la hora de salir. En milisegundos.
 */
export function laHoraDeLlegada(
  pedido: {
    readonly como: ComoSeLleva;
    readonly saleALas: number;
    readonly llegaALas: string | null;
  },
  minutosDeReparto: number,
): number {
  if (pedido.como !== 'domicilio') return pedido.saleALas;
  if (pedido.llegaALas !== null) return Date.parse(pedido.llegaALas);
  return pedido.saleALas + minutosDeReparto * MINUTO;
}

/**
 * **A qué hora tiene que salir lo que se programa a domicilio** (0253): lo que se tarda en llegar, antes de
 * la hora que quiere el cliente. Nunca antes de `ahora`: si ya no da tiempo, sale ya.
 */
export function laHoraDeSalirParaLlegar(
  llegaALasMs: number,
  minutosDeReparto: number,
  ahoraMs: number,
): number {
  return Math.min(llegaALasMs, Math.max(ahoraMs, llegaALasMs - minutosDeReparto * MINUTO));
}

/**
 * **Cuándo empieza la cocina lo programado**: el tiempo de preparación antes de su hora (antes de la
 * 0181, veinte minutos fijos). Nulo si es para ya.
 */
export function cuandoEmpiezaLaCocina(
  paraLas: string | null | undefined,
  minutosDePreparacion: number,
): number | null {
  if (paraLas === null || paraLas === undefined) return null;
  return Date.parse(paraLas) - minutosDePreparacion * MINUTO;
}

/** Programado y aún no le toca a la cocina: va en «Nuevos › Programados», no en «En curso». */
export function esperaSuHora(
  paraLas: string | null,
  minutosDePreparacion: number,
  ahoraMs: number,
): boolean {
  const empieza = cuandoEmpiezaLaCocina(paraLas, minutosDePreparacion);
  return empieza !== null && empieza > ahoraMs;
}

export type ColorDeLlevar = 'a_tiempo' | 'ambar' | 'rojo';

/** Verde mientras va bien, **ámbar** cuando le quedan los minutos del ámbar y **rojo** si se pasa. */
export function elColorDeLlevar(
  saleALasMs: number,
  ahoraMs: number,
  minutosDelAmbar: number,
): ColorDeLlevar {
  if (ahoraMs > saleALasMs) return 'rojo';
  if (saleALasMs - ahoraMs <= minutosDelAmbar * MINUTO) return 'ambar';
  return 'a_tiempo';
}

/** Los minutos que quedan (negativos si se ha pasado), redondeados hacia el que se está viviendo. */
export function losMinutosQueQuedan(saleALasMs: number, ahoraMs: number): number {
  const quedan = (saleALasMs - ahoraMs) / MINUTO;
  return quedan >= 0 ? Math.ceil(quedan) : -Math.ceil(-quedan);
}

/** Las nueve últimas cifras del teléfono: «+34 600 111 222» y «600111222» son el mismo cliente. */
export function lasCifrasDelTelefono(telefono: string): string {
  return telefono.replace(/\D/g, '').slice(-9);
}

/** Un teléfono que ya se puede buscar: nueve cifras (las de España, sin el prefijo). */
export function esUnTelefonoEntero(telefono: string): boolean {
  return lasCifrasDelTelefono(telefono).length === 9;
}

/** El cambio que lleva el repartidor: lo que paga menos el total, o nada si paga justo o con menos. */
export function elCambioDelRepartidor(pagaCon: number | null, totalCentimos: number): number {
  if (pagaCon === null || pagaCon <= totalCentimos) return 0;
  return pagaCon - totalCentimos;
}
