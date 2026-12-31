/**
 * **Uber Eats** (M29 · 1 · 2; decisiones 0180 y 0183): lo que comparten la API y Estook TPV para que
 * digan lo mismo. Lo de Uber (sus rutas y sus nombres) vive en el conector de la API; aquí, lo que ve
 * la sala: los motivos de rechazo, la pausa, el retraso y la cuenta atrás.
 */

/** Los cuatro motivos de «Rechazar el pedido» (maqueta), en su orden. */
export const MOTIVOS_DE_RECHAZO_DE_UBER = [
  'falta_un_plato',
  'cocina_a_tope',
  'vamos_a_cerrar',
  'otro',
] as const;

export type MotivoDeRechazoDeUber = (typeof MOTIVOS_DE_RECHAZO_DE_UBER)[number];

export const NOMBRE_DEL_MOTIVO_DE_RECHAZO: Readonly<Record<MotivoDeRechazoDeUber, string>> = {
  falta_un_plato: 'Falta algún plato',
  cocina_a_tope: 'Cocina a tope',
  vamos_a_cerrar: 'Vamos a cerrar',
  otro: 'Otro motivo',
};

/**
 * Hasta cuándo se pausa una tienda (Uber Eats, Glovo o la online): 15 min, 30, 1 hora, hasta mañana o, desde
 * la 0265, hasta que la abra el local.
 */
export const PAUSAS_DE_UBER = ['15', '30', '60', 'manana', 'a_mano'] as const;
export type PausaDeUber = (typeof PAUSAS_DE_UBER)[number];

export const NOMBRE_DE_LA_PAUSA: Readonly<Record<PausaDeUber, string>> = {
  '15': '15 min',
  '30': '30 min',
  '60': '1 h',
  manana: 'Hasta mañana',
  a_mano: 'Hasta que la abra yo',
};

/** «Vamos con retraso»: +10, +20 o +30 minutos (Uber no deja más de 30), durante una hora. */
export const RETRASOS_DE_UBER = [10, 20, 30] as const;
export type RetrasoDeUber = (typeof RETRASOS_DE_UBER)[number];
export const MINUTOS_QUE_DURA_EL_RETRASO = 60;

/** A los 90 segundos de entrar, Uber llama por teléfono al local si nadie lo ha aceptado (0180). */
export const SEGUNDOS_ANTES_DE_QUE_LLAME_UBER = 90;

const MINUTO = 60_000;

/** Lo que se le dice a Uber y a Glovo cuando la pausa no tiene hora. */
export const HORAS_DE_UNA_PAUSA_A_MANO = 24;
/** El reloj pasa cada hora: con seis de margen, si la plataforma falla se vuelve a probar varias veces. */
export const HORAS_ANTES_DE_RENOVAR_LA_PAUSA = 6;

/**
 * **Hasta cuándo se pausa**: los minutos elegidos desde ahora; «hasta mañana», hasta la hora de corte
 * de la jornada siguiente del local (cuando empieza su día), que es cuando vuelve a abrir.
 *
 * **«Hasta que la abra yo»** no tiene hora, pero Uber y Glovo la exigen siempre: se les da un día entero y el
 * reloj la renueva antes de que venza (`HORAS_ANTES_DE_RENOVAR_LA_PAUSA`).
 */
export function hastaCuandoSePausa(
  pausa: PausaDeUber,
  ahoraMs: number,
  laJornadaSiguienteEmpiezaMs: number,
): number {
  if (pausa === 'manana') return laJornadaSiguienteEmpiezaMs;
  if (pausa === 'a_mano') return ahoraMs + HORAS_DE_UNA_PAUSA_A_MANO * 60 * MINUTO;
  return ahoraMs + Number(pausa) * MINUTO;
}

/** Los segundos que quedan para que llame Uber (nunca menos de cero). */
export function losSegundosParaQueLlame(llegoEnMs: number, ahoraMs: number): number {
  const pasados = Math.floor((ahoraMs - llegoEnMs) / 1000);
  // Nunca más de 90: con la hora del aparato un poco por detrás, saldría «1:37».
  return Math.min(
    SEGUNDOS_ANTES_DE_QUE_LLAME_UBER,
    Math.max(0, SEGUNDOS_ANTES_DE_QUE_LLAME_UBER - pasados),
  );
}

/** «0:48»: la cuenta atrás, en minutos y segundos. */
export function laCuentaAtras(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  return `${String(Math.floor(s / 60))}:${String(s % 60).padStart(2, '0')}`;
}

/** Cómo está la tienda ahora: abierta, pausada hasta una hora o con retraso hasta una hora. */
export type EstadoDeLaTienda =
  | { readonly es: 'abierta' }
  | { readonly es: 'pausada'; readonly hastaMs: number }
  | { readonly es: 'con_retraso'; readonly minutos: number; readonly hastaMs: number };

export function elEstadoDeLaTienda(
  tienda: {
    readonly pausadaHasta: string | null;
    readonly retrasoMinutos: number | null;
    readonly retrasoHasta: string | null;
  },
  ahoraMs: number,
): EstadoDeLaTienda {
  if (tienda.pausadaHasta !== null && Date.parse(tienda.pausadaHasta) > ahoraMs) {
    return { es: 'pausada', hastaMs: Date.parse(tienda.pausadaHasta) };
  }
  if (
    tienda.retrasoMinutos !== null &&
    tienda.retrasoHasta !== null &&
    Date.parse(tienda.retrasoHasta) > ahoraMs
  ) {
    return {
      es: 'con_retraso',
      minutos: tienda.retrasoMinutos,
      hastaMs: Date.parse(tienda.retrasoHasta),
    };
  }
  return { es: 'abierta' };
}
