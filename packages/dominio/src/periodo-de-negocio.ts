/**
 * **El periodo de Servicio y de Negocio** (0240): el día, la semana, el mes o el año, con sus flechas, y con qué
 * se compara: lo anterior o el año pasado. Uno solo para todas esas pantallas; antes había cinco distintos.
 *
 * Las fechas son jornadas del local y llegan del servidor (regla 10): aquí no se mira ningún reloj.
 */

import { alCentimo } from './lo-que-se-vende.ts';

export const PERIODOS_DE_NEGOCIO = ['dia', 'semana', 'mes', 'anio'] as const;
export type PeriodoDeNegocio = (typeof PERIODOS_DE_NEGOCIO)[number];

export const CON_QUE_SE_COMPARA = ['antes', 'anio'] as const;
export type ConQueSeCompara = (typeof CON_QUE_SE_COMPARA)[number];

export function esPeriodoDeNegocio(valor: unknown): valor is PeriodoDeNegocio {
  return typeof valor === 'string' && (PERIODOS_DE_NEGOCIO as readonly string[]).includes(valor);
}

export interface UnPeriodoDeNegocio {
  readonly desde: string;
  /** El último día del periodo, aunque no haya llegado. */
  readonly hasta: string;
  /** El último día que ya se conoce: hoy, si el periodo sigue en marcha. */
  readonly hastaHoy: string;
  readonly enCurso: boolean;
  readonly antesDesde: string;
  /** En un periodo a medias, lo de antes se corta en el mismo punto: se compara lo comparable. */
  readonly antesHasta: string;
  readonly anteriorDel: string;
  /** Nulo si el siguiente todavía no ha empezado. */
  readonly siguienteDel: string | null;
}

const UN_DIA = 86_400_000;

function comoFecha(fecha: string): number {
  const [a, m, d] = fecha.split('-').map(Number) as [number, number, number];
  return Date.UTC(a, m - 1, d);
}

const aFecha = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const masDias = (fecha: string, dias: number) => aFecha(comoFecha(fecha) + dias * UN_DIA);
const diasEntre = (desde: string, hasta: string) => (comoFecha(hasta) - comoFecha(desde)) / UN_DIA;

/** El día uno del mes de una fecha, tantos meses después. */
function primeroDelMes(fecha: string, meses = 0): string {
  const [a, m] = fecha.split('-').map(Number) as [number, number];
  return aFecha(Date.UTC(a, m - 1 + meses, 1));
}

/** Un año justo antes es otro día de la semana: 364 días sí son el mismo martes. */
const DIAS_DE_UN_ANO_DE_SEMANAS = 364;

export function elPeriodoDeNegocio(
  tipo: PeriodoDeNegocio,
  del: string | null,
  hoy: string,
  con: ConQueSeCompara = 'antes',
): UnPeriodoDeNegocio {
  const referencia = del === null || del > hoy ? hoy : del;
  let desde: string;
  let hasta: string;
  let antesDesde: string;
  let antesHastaEntero: string;
  if (tipo === 'dia') {
    desde = referencia;
    hasta = referencia;
    antesDesde = masDias(desde, con === 'anio' ? -DIAS_DE_UN_ANO_DE_SEMANAS : -7);
    antesHastaEntero = antesDesde;
  } else if (tipo === 'semana') {
    const diaDeLaSemana = (new Date(comoFecha(referencia)).getUTCDay() + 6) % 7;
    desde = masDias(referencia, -diaDeLaSemana);
    hasta = masDias(desde, 6);
    antesDesde = masDias(desde, con === 'anio' ? -DIAS_DE_UN_ANO_DE_SEMANAS : -7);
    antesHastaEntero = masDias(antesDesde, 6);
  } else if (tipo === 'mes') {
    desde = primeroDelMes(referencia);
    hasta = masDias(primeroDelMes(referencia, 1), -1);
    antesDesde = primeroDelMes(referencia, con === 'anio' ? -12 : -1);
    antesHastaEntero = masDias(primeroDelMes(antesDesde, 1), -1);
  } else {
    const ano = Number(referencia.slice(0, 4));
    desde = `${String(ano)}-01-01`;
    hasta = `${String(ano)}-12-31`;
    antesDesde = `${String(ano - 1)}-01-01`;
    antesHastaEntero = `${String(ano - 1)}-12-31`;
  }
  const enCurso = hoy >= desde && hoy <= hasta;
  const cortado = enCurso ? elMismoPunto(tipo, desde, hoy, antesDesde) : antesHastaEntero;
  const siguiente = masDias(hasta, 1);
  return {
    desde,
    hasta,
    hastaHoy: enCurso ? hoy : hasta,
    enCurso,
    antesDesde,
    antesHasta: cortado < antesHastaEntero ? cortado : antesHastaEntero,
    anteriorDel: masDias(desde, -1),
    siguienteDel: siguiente > hoy ? null : siguiente,
  };
}

/** El mismo punto de lo de antes. En el año, el mismo día y mes: los bisiestos no lo mueven. */
function elMismoPunto(
  tipo: PeriodoDeNegocio,
  desde: string,
  hoy: string,
  antesDesde: string,
): string {
  if (tipo !== 'anio') return masDias(antesDesde, diasEntre(desde, hoy));
  const mesYDia = hoy.slice(5) === '02-29' ? '02-28' : hoy.slice(5);
  return `${antesDesde.slice(0, 4)}-${mesYDia}`;
}

// ── Lo normal ese día ────────────────────────────────────────────────────────

/** Con cuántos días como ese se hace la media: los cuatro anteriores que se abrieron. */
export const DIAS_DE_LO_NORMAL = 4;
/** Hasta dónde se mira atrás para encontrarlos: si un martes cerró, vale el de cinco semanas antes. */
export const SEMANAS_DE_LO_NORMAL = 5;

/** Los días que dicen lo normal de uno: los mismos de la semana, de las cinco anteriores. */
export function losDiasComoEse(dia: string): readonly string[] {
  return Array.from({ length: SEMANAS_DE_LO_NORMAL }, (_, i) => masDias(dia, -7 * (i + 1)));
}

/** Lo normal ese día, de lo vendido en los que son como él. Nulo si no se abrió ninguno. */
export function loNormalEseDia(vendidos: readonly (number | null)[]): number | null {
  const abiertos = vendidos.filter((v): v is number => v !== null && v > 0);
  const usados = abiertos.slice(0, DIAS_DE_LO_NORMAL);
  if (usados.length === 0) return null;
  return alCentimo(usados.reduce((s, v) => s + v, 0) / usados.length);
}

// ── El ritmo del día ─────────────────────────────────────────────────────────

export interface UnTramoDelRitmo {
  /** «12:30»: la media hora que empieza ahí. */
  readonly desde: string;
  readonly hasta: string;
  /** Nulo si aún no ha llegado. */
  readonly vendido: number | null;
  readonly normal: number | null;
  /** Si entre este y el de antes hubo un rato sin servicio: la raya de lo normal se corta. */
  readonly trasUnaPausa: boolean;
}

const MEDIAS_HORAS = 48;

const laHoraDe = (corte: string, media: number): string => {
  const [h = 0, m = 0] = corte.split(':').map(Number);
  const minutos = (h * 60 + m + media * 30) % (24 * 60);
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
};

/** Los cuartos de hora de un día, de dos en dos: 96 a 48. Lo que quede en menos (una devolución), a cero. */
export function enMediasHoras(cuartos: readonly number[]): readonly number[] {
  return Array.from({ length: MEDIAS_HORAS }, (_, i) =>
    Math.max(0, (cuartos[2 * i] ?? 0) + (cuartos[2 * i + 1] ?? 0)),
  );
}

/**
 * **El ritmo del día**: lo vendido cada media hora frente a lo normal. Solo las que tienen algo, del primer
 * plato al último: las horas en que se cierra entre la comida y la cena no se dibujan.
 *
 * `hastaElMinuto`, si es hoy: lo de después no es cero, es que no ha llegado.
 */
export function elRitmoDelDia(
  corte: string,
  vendido: readonly number[],
  normales: readonly (readonly number[])[],
  hastaElMinuto: number | null,
): readonly UnTramoDelRitmo[] {
  const usados = normales.slice(0, DIAS_DE_LO_NORMAL);
  const normal = Array.from({ length: MEDIAS_HORAS }, (_, i) =>
    usados.length === 0
      ? null
      : alCentimo(usados.reduce((s, dia) => s + (dia[i] ?? 0), 0) / usados.length),
  );
  const tramos: UnTramoDelRitmo[] = [];
  let ultimo: number | null = null;
  for (let i = 0; i < MEDIAS_HORAS; i += 1) {
    const suyo = vendido[i] ?? 0;
    const suNormal = normal[i] ?? null;
    if (suyo <= 0 && (suNormal ?? 0) <= 0) continue;
    const porLlegar = hastaElMinuto !== null && i * 30 > hastaElMinuto;
    tramos.push({
      desde: laHoraDe(corte, i),
      hasta: laHoraDe(corte, i + 1),
      vendido: porLlegar ? null : suyo,
      normal: suNormal,
      trasUnaPausa: ultimo !== null && i - ultimo > 1,
    });
    ultimo = i;
  }
  return tramos;
}
