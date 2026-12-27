/** Lo que contestan `las_cuentas`, `que_mirar_hoy` y la foto del cierre (0231, 0232). */

export type PeriodoDeLasCuentas = 'semana' | 'semana_pasada' | 'mes' | 'ano';

export interface UnaParte {
  readonly importe: number;
  readonly porciento: number | null;
}

export type UnaParteConObjetivo = UnaParte & { readonly objetivo: number | null };

export interface UnDiaDeLasCuentas {
  readonly fecha: string;
  readonly como: 'con_total' | 'no_se_abrio' | 'sin_poner';
  readonly origen: 'total' | 'tpv' | null;
  readonly totalConIva: number | null;
  readonly vendido: number | null;
  readonly genero: UnaParte | null;
  readonly personal: UnaParte | null;
  readonly albaranes: number;
  readonly quien: string | null;
  readonly corregido: boolean;
}

export interface LasCuentas {
  readonly periodo: PeriodoDeLasCuentas;
  readonly hoy: string;
  readonly desde: string;
  readonly hasta: string;
  readonly vendido: number;
  readonly diasConTotal: number;
  readonly genero: UnaParteConObjetivo | null;
  readonly personal: UnaParteConObjetivo | null;
  readonly queda: UnaParte | null;
  readonly sinSueldo: number;
  /** Hoy, ayer y anteayer, sea cual sea el periodo. */
  readonly ultimos: readonly UnDiaDeLasCuentas[];
  /** El IVA de la restauración, en fracción. */
  readonly iva: number | null;
  readonly dias: readonly UnDiaDeLasCuentas[];
  readonly faltan: readonly string[];
  readonly puedePoner: boolean;
  /** Si se ha puesto algún total en el último mes. */
  readonly empezado: boolean;
  /** Si aquí se emitieron tickets con Estook TPV, y quien mira puede verlos. */
  readonly conTickets: boolean;
}

/** Lo que Fogón lee en la foto del cierre. */
export interface CierreLeido {
  readonly fecha: string | null;
  readonly totalCentimos: number | null;
  readonly efectivoCentimos: number | null;
  readonly tarjetaCentimos: number | null;
  readonly otrosCentimos: number | null;
  readonly tickets: number | null;
}
