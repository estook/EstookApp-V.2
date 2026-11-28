import type { ElRecuento, FormaDePago, MotivoDeLaDiferencia } from '@estook/dominio';

/**
 * **Lo que dice la API de la caja** (R3 · 1, decisión 0144): lo mismo que devuelven `la_caja`,
 * `como_va_la_caja`, `cobrar` y `cerrar_caja`, para que el TPV lo lea con su tipo.
 */

export interface AjustesDeLaCaja {
  readonly cajaLaAbren: 'encargados' | 'todos';
  readonly recuentoAlAbrir: boolean;
  readonly contarACiegas: boolean;
  readonly fondoDeSiempre: number | null;
  readonly conBizum: boolean;
  readonly conCheque: boolean;
  /** R3 · 2 · 1 (0152). Una API de antes no los dice: se toman los de fábrica. */
  readonly contarEscribiendo?: boolean;
  /** 0140: las propinas se quedan en el cajón. Sin él (una API de antes), van al bote. */
  readonly propinasEnElCajon?: boolean;
  readonly retirarDesde?: number;
  readonly avisarDesde?: number;
}

export interface LaCajaDelAparato {
  readonly cajon: { readonly id: string; readonly nombre: string } | null;
  readonly abierta: {
    readonly turnoId: string;
    readonly desde: string;
    readonly abiertaPor: string;
    readonly fondo: number;
    readonly fecha: string;
    readonly deOtroDia: boolean;
  } | null;
  readonly loDeLaUltimaVez: number | null;
  readonly ajustes: AjustesDeLaCaja;
  readonly formas: readonly FormaDePago[];
  readonly puedoLlevarla: boolean;
  readonly puedoAbrirElCajon: boolean;
  readonly mesasAbiertas: number;
  /** «Retirar» (E2, 0152): el cajón pasa de la cifra. Una API de antes no lo dice. */
  readonly retirar?: {
    readonly propuesta: number;
    readonly desde: number;
    readonly vez: number;
  } | null;
}

export interface UnMovimiento {
  readonly tipo: 'cambio' | 'sacar' | 'meter' | 'devolucion' | 'propina';
  readonly importe: number;
  readonly alBote?: boolean;
  readonly motivo: string | null;
  readonly nota: string | null;
  readonly quien: string;
  readonly aprobado: string | null;
  readonly en: string;
}

export interface ComoVaLaCaja {
  readonly turnoId: string;
  readonly cajon: string;
  readonly abiertaPor: string;
  readonly desde: string;
  readonly fondo: number;
  readonly efectivo: number;
  readonly tarjeta: number;
  readonly bizum: number;
  readonly cheque: number;
  readonly tickets: number;
  readonly deberiaHaber: number;
  readonly cajonSinVenta: number;
  readonly movimientos: readonly UnMovimiento[];
  /** E5 y E7 (0152). Una API de antes no los dice. Las propinas, las del cajón; las del bote, aparte (0140). */
  readonly propinas?: number;
  readonly propinasAlBote?: number;
  readonly recibidaDe?: string | null;
}

export interface CajaAbierta {
  readonly turnoId: string;
  readonly fondo: number;
  readonly frenteALaUltimaVez: number;
  readonly yaEstaba: boolean;
  readonly cajonAbierto: boolean;
}

export interface LaCajaCerrada {
  readonly turnoId: string;
  readonly deberiaHaber: number;
  readonly contado: number;
  readonly diferencia: number;
  readonly tarjeta: number;
  readonly datafono: number | null;
  readonly diferenciaDeTarjeta: number | null;
  readonly bizum: number;
  readonly cheque: number;
  readonly paraManana: number;
  readonly retiras: number;
  readonly diaCerrado: boolean;
  readonly quedanAbiertas: readonly string[];
  /** Las propinas del día en este cajón (E5, 0152): las que se quedaron dentro y las del bote (0140). */
  readonly propinas?: number;
  readonly propinasAlBote?: number;
}

/** Lo que contesta entregar la caja (E7, 0152). */
export interface LaCajaEntregada {
  readonly turnoId: string;
  readonly nuevoTurnoId: string;
  readonly deberiaHaber: number;
  readonly contado: number;
  readonly diferencia: number;
  readonly recibe: string;
  readonly yaEstaba: boolean;
}

export interface Cobrado {
  readonly cobroId: string;
  readonly documentoId: string;
  readonly numero: string;
  readonly cambio: number;
  readonly queda: number;
  readonly liberada: boolean;
  readonly cajonAbierto: boolean;
  /** La propina que se quedó (E5, 0152), y si fue al bote (0140). */
  readonly propina?: number;
  readonly propinaAlBote?: boolean;
}

/** Lo que contesta dejar el efectivo pendiente en la caja (0145). */
export interface CobroDejadoEnLaCaja {
  readonly pendienteId: string;
  readonly enEfectivo: number;
  readonly yaEstaba: boolean;
}

/** Lo ya cobrado de una cuenta, en `la_mesa`. Una API de antes no lo dice. */
export interface LoCobradoDeLaMesa {
  readonly importe: number;
  readonly lineas: readonly string[];
  readonly partes: { readonly de: number; readonly pagadas: readonly number[] } | null;
}

export type { ElRecuento, FormaDePago, MotivoDeLaDiferencia };
