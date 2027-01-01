import type {
  ElRecuento,
  FormaDePago,
  LoQueFaltaParaVender,
  LosDescuentosDeLaCaja,
  MotivoDeLaDiferencia,
} from '@estook/dominio';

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
  /**
   * **«Liberar mesa después del cobro»**, marcada de fábrica (0167): cómo sale la casilla al cobrar
   * una mesa. Una API de antes no lo dice: marcada, como siempre.
   */
  readonly liberarAlCobrar?: boolean;
  /**
   * **Descuentos al cobrar** (0173): encendido, sale «Aplicar descuento» bajo la cifra. Una API de
   * antes no lo dice: apagado, y el interruptor de Ajustes no sale.
   */
  readonly conDescuentos?: boolean;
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
    /** Los días del restaurante que lleva abierta (0170). Una API de antes no lo dice. */
    readonly dias?: number;
  } | null;
  readonly loDeLaUltimaVez: number | null;
  readonly ajustes: AjustesDeLaCaja;
  readonly formas: readonly FormaDePago[];
  readonly puedoLlevarla: boolean;
  readonly puedoAbrirElCajon: boolean;
  readonly mesasAbiertas: number;
  /** Lo que traerán quienes reparten (0255). Una API de antes no lo dice. */
  readonly porTraer?: readonly { readonly nombre: string; readonly importe: number }[];
  /** «Retirar» (E2, 0152): el cajón pasa de la cifra. Una API de antes no lo dice. */
  readonly retirar?: {
    readonly propuesta: number;
    readonly desde: number;
    readonly vez: number;
  } | null;
  /** Los pedidos que canceló la plataforma, por decir qué se hizo (0193). Una API de antes no lo dice. */
  readonly cancelados?: readonly PedidoCanceladoPorDecir[];
  /**
   * **Un solo cobro** (0260): la API guarda con cuánto paga el cliente y deja cobrar con tarjeta lo que
   * esperaba en efectivo. Una API de antes no lo dice, y no se le pide.
   */
  readonly unSoloCobro?: true;
  /** Lo que falta para poder hacer tickets (0275). Nulo, nada; una API de antes no lo dice. */
  readonly faltaParaVender?: LoQueFaltaParaVender | null;
}

/** Un plato del pedido cancelado, en la hoja de la caja (0193). */
export interface PlatoCancelado {
  readonly lineaId: string;
  readonly nombre: string;
  readonly cantidad: number;
  /** Cuándo lo sacó la cocina: sale marcado «Hecho». */
  readonly salioEn: string | null;
  /** Si llegó a la cocina: «En marcha»; si no, «Sin servir». */
  readonly mandado: boolean;
  /** Lo que costó lo que bajó del almacén por él; nulo si no tiene ficha. */
  readonly costeCentimos: number | null;
}

/** **Un pedido cancelado por decir** (0193): «¿Se llegó a hacer algo?». */
export interface PedidoCanceladoPorDecir {
  readonly cuentaId: string;
  readonly plataforma: 'uber_eats' | 'glovo';
  readonly codigo: string;
  readonly titulo: string;
  readonly canceladoEn: string;
  readonly motivo: string;
  readonly platos: readonly PlatoCancelado[];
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
  /** Lo devuelto con tarjeta (0226): el datáfono dice la tarjeta menos esto. Una API de antes no lo dice. */
  readonly tarjetaDevuelta?: number;
  /** De la tarjeta, lo pagado en la tienda online sin lo devuelto por ahí (0267): no está en el datáfono. */
  readonly enLaWeb?: number;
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
  /** Lo que traerán quienes reparten (0255). Una API de antes no lo dice. */
  readonly porTraer?: readonly { readonly nombre: string; readonly importe: number }[];
  /** Los descuentos de la caja (0173). Una API de antes no los dice. */
  readonly descuentos?: LosDescuentosDeLaCaja;
  /** Lo de cada día, antes de contar (0171). Una API de antes no lo dice. */
  readonly dias?: readonly {
    readonly fecha: string;
    readonly cobrado: number;
    readonly tickets: number;
  }[];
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
  /** Lo devuelto con tarjeta (0226): el datáfono dice la tarjeta menos esto. Una API de antes no lo dice. */
  readonly tarjetaDevuelta?: number;
  /** De la tarjeta, lo pagado en la tienda online sin lo devuelto por ahí (0267): no está en el datáfono. */
  readonly enLaWeb?: number;
  readonly datafono: number | null;
  readonly diferenciaDeTarjeta: number | null;
  readonly bizum: number;
  readonly cheque: number;
  readonly paraManana: number;
  readonly retiras: number;
  readonly diaCerrado: boolean;
  readonly quedanAbiertas: readonly string[];
  /**
   * Sus días (0170): uno si es de hoy; de una caja del sábado cerrada el lunes, cada día con lo suyo,
   * que va por separado a su cierre. Una API de antes no los dice.
   */
  readonly dias?: readonly {
    readonly fecha: string;
    readonly cobrado: number;
    readonly tickets: number;
  }[];
  /** Las propinas del día en este cajón (E5, 0152): las que se quedaron dentro y las del bote (0140). */
  readonly propinas?: number;
  readonly propinasAlBote?: number;
  /** Los descuentos de la caja (0173). Una API de antes no los dice. */
  readonly descuentos?: LosDescuentosDeLaCaja;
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
  /** Pagada entera (0167): con «liberada» falsa, la mesa sigue abierta. Una API de antes no lo dice. */
  readonly pagada?: boolean;
  readonly cajonAbierto: boolean;
  /** Quién cobró (la API lo dice desde 0145): para «lo abrió Lucía» del cajón (0179). */
  readonly cobradoPor?: string;
  /** El nombre de quien tecleó su PIN (0260); sin PIN, o con una API de antes, nada. */
  readonly cobradoPorNombre?: string | null;
  /** La propina que se quedó (E5, 0152), y si fue al bote (0140). */
  readonly propina?: number;
  readonly propinaAlBote?: boolean;
  /** Lo descontado (0173); cero o nada sin descuento. */
  readonly descuento?: number;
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
  /** Los platos pagados enteros. */
  readonly lineas: readonly string[];
  /** A partes iguales, en la ronda de ahora (0167): de cuántas, y cuáles están pagadas. */
  readonly partes: { readonly de: number; readonly pagadas: readonly number[] } | null;
  /** **Los platos pagados a medias** (0167): «1 de 4 Cañas». Una API de antes no lo dice. */
  readonly unidades?: Readonly<Record<string, number>>;
  /**
   * **La ronda de ahora** (0167): lo cobrado en ella y cómo se empezó. Una mesa pagada que sigue
   * abierta empieza otra. Una API de antes no lo dice: entonces no se le manda nada nuevo.
   */
  readonly ronda?: {
    readonly importe: number;
    readonly como: 'sin_empezar' | 'platos' | 'partes' | 'importe';
  };
}

export type { ElRecuento, FormaDePago, MotivoDeLaDiferencia };
