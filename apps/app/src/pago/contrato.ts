import type {
  CodigoDePlan,
  ComoEstaLaCuenta,
  EstadoDeSuscripcion,
  Intervalo,
} from '@estook/dominio';

/**
 * Lo que devuelve `mi_suscripcion` (entrega E2 · decisión 0048). Escrito aquí porque
 * la app no importa del servidor; lo que dice cada campo, en
 * `servidor/aplicacion/consultas/suscripcion.ts`.
 */
export interface MiSuscripcion {
  readonly como: ComoEstaLaCuenta;
  readonly diasQuedan: number | null;
  readonly estado: EstadoDeSuscripcion;
  readonly deLaCasa: boolean;
  readonly plan: CodigoDePlan | null;
  readonly intervalo: Intervalo | null;
  readonly locales: number;
  readonly localesActivos: number;
  /** Sin IVA (0135). */
  readonly cuota: number | null;
  readonly pruebaHasta: string | null;
  readonly periodoHasta: string | null;
  readonly cancelaAlAcabar: boolean;
  readonly tarjeta: string | null;
  readonly diasDePrueba: number | null;
  readonly conStripe: boolean;
  readonly pagoAbierto: boolean;
  readonly conUnLocalMas: { readonly plan: CodigoDePlan; readonly cuota: number | null } | null;
  /** El descuento del primer mes del código con que llegó (A3), si todavía no se ha cobrado. */
  readonly descuento: { readonly codigo: string; readonly porcentaje: number } | null;
  /** En Pausa (0135): desde cuándo, el día que vuelve sola y a qué plan. */
  readonly pausa: {
    readonly desde: string;
    readonly vuelveSola: string;
    readonly vuelveA: CodigoDePlan;
    readonly vuelveAIntervalo: Intervalo;
  } | null;
  /** Por qué no puede pausar, en una frase. Nulo: puede. */
  readonly noPuedePausar: string | null;
  /** Lo pedido para cuando acabe lo pagado (0227). Sin él, la API es de antes de tenerlo. */
  readonly pide?: LoPedido | null;
}

/** Un cambio que entra solo al acabar lo pagado, y que hasta ese día se puede quitar. */
export interface LoPedido {
  readonly plan: CodigoDePlan;
  readonly intervalo: Intervalo;
  readonly locales: number;
  readonly el: string;
  /** Lo que se pagará cada vez desde ese día, sin IVA. */
  readonly cuota: number | null;
}

/** Lo que devuelve `cuanto_se_cobra` (0223), en céntimos y con el IVA. */
export interface CuantoSeCobra {
  /** Si entra al confirmar o al acabar lo pagado (0227). Los tres que faltan, una API de antes. */
  readonly cuando?: 'hoy' | 'al_acabar';
  readonly hoy: number;
  /** El siguiente cobro, y su día. Nulo si no va a haberlo. */
  readonly siguiente: { readonly importe: number; readonly dia: string | null } | null;
  /** Cada cuánto se paga desde el siguiente cobro. */
  readonly cada?: Intervalo;
  /** Lo que tenía pedido y se queda sin efecto. */
  readonly quita?: 'lo_pedido' | 'la_baja' | null;
  /** Vuelve en `cambiar_de_plan`, para cobrar lo mismo que se ha enseñado. */
  readonly momento: number;
}
