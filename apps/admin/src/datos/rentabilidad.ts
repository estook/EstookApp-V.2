import { centimos, conSimbolo } from '@estook/dominio';
import type { ClienteEnLista } from './clientes.ts';

/**
 * Lo que la API del admin dice de lo que nos queda (0251). Las formas son las de
 * `servidor/aplicacion/consultas/rentabilidad.ts`.
 */

/** Lo que deja un cliente o un vendedor en un mes, antes de los gastos fijos. */
export interface LoQueNosDeja {
  readonly pagado: number;
  readonly comision: number;
  readonly cuesta: number;
  readonly queda: number;
}

export interface GastoFijo {
  readonly nombre: string;
  readonly importe: number;
  readonly cadaMes: boolean;
  readonly nota: string | null;
}

export interface UnMesDeLaRentabilidad {
  readonly mes: string;
  readonly pagado: number;
  readonly comisiones: number;
  readonly cuesta: number;
  readonly fijos: number;
  readonly queda: number;
}

export interface LoDeUnClienteEsteMes extends LoQueNosDeja {
  readonly cliente: ClienteEnLista;
  readonly mes: number | null;
  readonly porque: string;
}

export interface LosGastosPorConfirmar {
  readonly mes: string;
  readonly gastos: readonly GastoFijo[];
  readonly facturaDeLaIa: number | null;
  /** El mes ya ha acabado: se confirma y no cambia más. */
  readonly toca: boolean;
  readonly iaContada: number;
}

export interface LaRentabilidad {
  readonly mes: string;
  readonly cuenta: {
    readonly pagan: number;
    readonly tenianQuePagar: number;
    readonly aPrecioNormal: number;
    readonly descuentos: number;
    readonly sinCobrar: number;
    readonly devuelto: number;
    readonly pagado: number;
    readonly comisiones: number;
    readonly ia: number;
    readonly iaDeLaCasa: number;
    readonly stripe: number;
    readonly verifacti: number;
    readonly nifs: number;
    readonly localesConTpv: number;
    readonly servidor: number;
    readonly locales: number;
    readonly localesSoloServidor: number;
    readonly fijos: number;
    readonly queda: number;
  };
  readonly gastos: readonly GastoFijo[];
  readonly porVendedor: readonly { readonly nombre: string; readonly importe: number }[];
  readonly topeDeLaIa: number;
  readonly meses: readonly UnMesDeLaRentabilidad[];
  readonly porConfirmar: LosGastosPorConfirmar;
  readonly clientes: readonly LoDeUnClienteEsteMes[];
}

export const euros = (c: number): string => conSimbolo(centimos(c));

/** A dónde va lo cobrado. Cada parte tiene siempre su color. */
export const PARTES = {
  queda: { nombre: 'Nos queda', color: 'var(--relleno-bien)' },
  comision: { nombre: 'Comisiones', color: 'var(--relleno-violeta)' },
  cuesta: { nombre: 'Lo que cuestan', color: 'var(--relleno-costes)' },
  fijos: { nombre: 'Gastos fijos', color: 'var(--relleno-fijos)' },
  /** Con la API o la base de antes, que todavía no saben lo que cuesta cada cliente. */
  antes: { nombre: 'Queda, antes de lo que cuestan', color: 'var(--relleno-bien)' },
} as const;
export type Parte = keyof typeof PARTES;
export const elColorDe = (p: Parte): string => PARTES[p].color;
