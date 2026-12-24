import type { ErrorDeLaApi } from '@estook/cliente-api';

/** Lo que devuelve `imprimir_la_cuenta`. Una API de la 0169, sin impresora, traía el papel. */
export interface LaCuentaPedida {
  readonly trabajoId: string | null;
  readonly impresora?: string;
  readonly papel?: unknown;
}

/**
 * **La cuenta sale en papel** (0170; Richi, 7-dic: «no se enseñan en el dispositivo, se enseñan en
 * papel»): sin impresora para ella, se dice y dónde se añade. Lo mismo que dice la API nueva; con la
 * de la 0169 (que traía el papel para la pantalla), lo dice el TPV.
 */
export const SIN_IMPRESORA_PARA_LA_CUENTA: ErrorDeLaApi = {
  codigo: 'faltan_datos',
  quePasa: 'La cuenta sale en papel y no hay impresora para ella.',
  queSePuedeHacer:
    'Se añade en Ajustes del TPV › Impresoras y cajón, o se elige la de este aparato en Aparatos.',
  boton: null,
};

/** Lo que dice al sacar otra vez el ticket de una mesa ya pagada (0214). */
export function loQueDiceElTicket(tickets: number): string {
  return tickets === 1
    ? 'El ticket sale por la impresora, marcado «COPIA».'
    : `Los ${String(tickets)} tickets salen por la impresora, marcados «COPIA».`;
}

/** Qué decir al pedir la cuenta: por dónde sale, o que no hay impresora. */
export function loQueDiceLaCuenta(
  pedida: LaCuentaPedida,
): { readonly dice: string; readonly bien: true } | { readonly fallo: ErrorDeLaApi } {
  if (pedida.trabajoId === null) return { fallo: SIN_IMPRESORA_PARA_LA_CUENTA };
  return {
    dice:
      pedida.impresora === undefined
        ? 'La cuenta sale por la impresora.'
        : `La cuenta sale por la impresora «${pedida.impresora}».`,
    bien: true,
  };
}
