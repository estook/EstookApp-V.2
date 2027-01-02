import {
  PLANES,
  planPorCodigo,
  type CodigoDePlan,
  type ComoEstaElLocal,
  type ComoEstaLaCuenta,
  type EscalonDeOferta,
  type EstadoDeSuscripcion,
  type TipoDeCodigo,
  type Intervalo,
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
  /** Los planes que se pueden contratar ahora (0232). Una API de antes no lo dice: los de siempre. */
  readonly seContratan?: readonly CodigoDePlan[];
  readonly conUnLocalMas: { readonly plan: CodigoDePlan; readonly cuota: number | null } | null;
  /**
   * Las ofertas que puede llevarse al pagar (0247): no se suman, y con las dos elige. Nulo si ya ha pagado
   * alguna vez. Sin ellas, la API es de antes: solo dice `descuento`.
   */
  readonly ofertas?: {
    readonly codigo: UnaOferta | null;
    readonly general: UnaOferta | null;
  } | null;
  /** La que ya lleva, contada desde su próximo cobro. */
  readonly suOferta?: {
    readonly codigo: string | null;
    readonly escalones: readonly EscalonDeOferta[];
    /** Lo que se le cobra la próxima vez, sin IVA. */
    readonly cuota: number;
  } | null;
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
  /** Los restaurantes de la cuenta (0234). Nulo o sin él: aquí todavía no se puede cerrar uno. */
  readonly restaurantes?: readonly UnRestaurante[] | null;
  /** La ficha de la empresa (0281). Sin ella, la API es de antes, o todavía no está puesta. */
  readonly datosFiscales?: DatosFiscales | null;
  /** En Canarias, Ceuta y Melilla la cuota no lleva IVA (0281). */
  readonly llevaIva?: boolean;
  readonly codigosDeLosLocales?: readonly string[];
}

/** El NIF, el nombre y el domicilio, que se escriben una vez (0281). */
export interface DatosFiscales {
  readonly nif: string;
  readonly nombre: string;
  readonly calle: string;
  readonly numero: string;
  readonly codigoPostal: string;
  readonly municipio: string;
  readonly provincia: string;
}

/** «69 € + IVA», o «69 €» a quien no lo lleva. */
export const masIva = (s: Pick<MiSuscripcion, 'llevaIva'> | undefined): string =>
  s?.llevaIva === false ? '' : ' + IVA';

/** Una oferta que se puede elegir. Sin código, la que hay para todos. */
export interface UnaOferta {
  readonly codigo: string | null;
  readonly tipo: TipoDeCodigo;
  readonly escalones: readonly EscalonDeOferta[];
  /** Los días gratis que tiene con ella, contando los que haya para todos. */
  readonly dias: number | null;
}

export interface UnRestaurante {
  readonly id: string;
  readonly nombre: string;
  readonly como: ComoEstaElLocal;
  /** Cuándo se cierra, o cuándo se cerró. */
  readonly dia: string | null;
  /** «Quedan 2 mesas y la Caja 1 sin cerrar», si ya es el día. */
  readonly queda: string | null;
}

/** Lo que devuelve `que_pasa_al_cerrar` (0234): lo que se dice antes de cerrar uno, sin IVA. */
export interface QuePasaAlCerrar {
  readonly noSePuede: string | null;
  readonly esElUnico: boolean;
  /** Nulo: hoy, porque no hay nada pagado que esperar. */
  readonly dia: string | null;
  readonly enPrueba: boolean;
  readonly ahora: LoQueSeVaAPagar | null;
  readonly despues: LoQueSeVaAPagar | null;
  readonly reservas: number;
}

export interface LoQueSeVaAPagar {
  readonly locales: number;
  readonly cuota: number | null;
  readonly plan: CodigoDePlan;
  readonly intervalo: Intervalo;
}

/** «Estook Pro», que es como se llama en la cuenta. La Pausa no es un plan de Estook: va sola. */
export const elPlanEntero = (plan: CodigoDePlan): string => {
  const nombre = planPorCodigo(plan)?.nombre ?? '';
  return plan === 'pausa' ? nombre : `Estook ${nombre}`;
};

/**
 * Los que se pueden contratar, según el servidor. **La app se publica sola al fusionar y la API la
 * despliega Richi**: si no lo dice, los de antes, y Gestión no sale abierto (0232).
 */
export function losQueSeContratan(
  suscripcion: Pick<MiSuscripcion, 'seContratan'> | undefined,
): readonly CodigoDePlan[] {
  return (
    suscripcion?.seContratan ??
    PLANES.filter((p) => !p.proximamente && p.codigo !== 'gestion').map((p) => p.codigo)
  );
}

/** Un cambio que entra solo al acabar lo pagado, y que hasta ese día se puede quitar. */
export interface LoPedido {
  readonly plan: CodigoDePlan;
  readonly intervalo: Intervalo;
  readonly locales: number;
  readonly el: string;
  /** Lo que se pagará cada vez desde ese día, sin IVA. */
  readonly cuota: number | null;
  /** Es solo por los restaurantes que se cierran (0234). */
  readonly soloPorCerrar?: boolean;
}

/** Lo que devuelve `cuanto_se_cobra` (0223), en céntimos y con el IVA. */
export interface CuantoSeCobra {
  /** Si entra al confirmar o al acabar lo pagado (0227). Los tres que faltan, una API de antes. */
  readonly cuando?: 'hoy' | 'al_acabar';
  /** Si esas cifras llevan el IVA (0281). Sin él, la API es de antes: lo llevan. */
  readonly llevaIva?: boolean;
  readonly hoy: number;
  /** De dónde sale, sin IVA (0232). Nulo o sin él: solo el total. */
  readonly desglose?: {
    readonly nuevo: number;
    readonly descontado: number;
    readonly iva: number;
  } | null;
  /** El siguiente cobro, y su día. Nulo si no va a haberlo. */
  readonly siguiente: { readonly importe: number; readonly dia: string | null } | null;
  /** Cada cuánto se paga desde el siguiente cobro. */
  readonly cada?: Intervalo;
  /** Lo que tenía pedido y se queda sin efecto. */
  readonly quita?: 'lo_pedido' | 'la_baja' | null;
  /** Si antes hay que pedir el NIF, que en Gestión era opcional (0231). */
  readonly pideElNif?: boolean;
  /** Vuelve en `cambiar_de_plan`, para cobrar lo mismo que se ha enseñado. */
  readonly momento: number;
}
