import { laDiferenciaEnTexto } from './caja.ts';
import { cuantoCambia } from './lo-que-se-vende.ts';
import { enPuntos } from './objetivos.ts';
import { enumerar, plural } from './textos.ts';
import { diaDeLaSemana, masDias, type FechaOperativa } from './tiempo.ts';

/**
 * **El Centro de control** · las reglas de quien lleva varios restaurantes (decisión 0230).
 *
 * Tres preguntas, en este orden: ¿va bien el grupo?, ¿a cuál tengo que entrar y por qué?, ¿cómo va cada
 * uno? Aquí está lo que se decide: qué es lo normal de un local, cuándo necesita atención y con qué
 * palabras se dice. Lo que se lee de la base, en el servidor.
 *
 * **Cada restaurante se compara consigo mismo**: un bar de barrio no vende menos «que el grupo», vende
 * menos o más que uno de sus viernes.
 */

// ── Lo normal ────────────────────────────────────────────────────────────────

/** El día del local partido en cuartos de hora, desde su hora de corte. */
export const CUARTOS_DEL_DIA = 96;

/** Cuántos días iguales de antes se miran: los últimos ocho viernes. */
export const DIAS_IGUALES = 8;

/** Con menos, no hay con qué comparar y se dice. */
export const DIAS_IGUALES_PARA_FIARSE = 3;

/** En qué cuarto de hora cae un minuto de la jornada (0 es la hora de corte). */
export function elCuartoDeHora(minutoDeLaJornada: number): number {
  return Math.min(CUARTOS_DEL_DIA - 1, Math.max(0, Math.floor(minutoDeLaJornada / 15)));
}

/**
 * Lo vendido hasta un minuto de la jornada, sabiendo lo de cada cuarto de hora. El cuarto que va por la
 * mitad cuenta la mitad: a las 14:07 no se da por vendido lo de las 14:15.
 */
export function loLlevadoHasta(porCuartos: readonly number[], minutoDeLaJornada: number): number {
  const enteros = Math.floor(minutoDeLaJornada / 15);
  const resto = (minutoDeLaJornada % 15) / 15;
  return porCuartos.reduce(
    (suma, lo, i) => suma + (i < enteros ? lo : i === enteros ? lo * resto : 0),
    0,
  );
}

/**
 * **Lo normal: la del medio de los últimos días iguales.** La del medio y no la media: un viernes de feria
 * o uno cerrado por obras no cambian lo que es un viernes normal. Los días sin ventas no cuentan: estaba
 * cerrado. Nulo si hay menos de tres.
 */
export function loNormal(deEsosDias: readonly number[]): number | null {
  const conVentas = deEsosDias.filter((v) => v > 0).sort((a, b) => a - b);
  if (conVentas.length < DIAS_IGUALES_PARA_FIARSE) return null;
  const medio = Math.floor(conVentas.length / 2);
  const alto = conVentas[medio] ?? 0;
  return conVentas.length % 2 === 1 ? alto : ((conVentas[medio - 1] ?? 0) + alto) / 2;
}

export interface UnDiaDeVentas {
  readonly dia: FechaOperativa;
  /** Lo vendido ese día entero. */
  readonly ventas: number;
  /** Lo de cada cuarto de hora. Nulo si solo se sabe el total (el cierre de caja). */
  readonly porCuartos: readonly number[] | null;
}

/**
 * Lo normal de un periodo: la suma de lo normal de cada uno de sus días, y el de hoy solo hasta esta hora.
 * `historia` son los días de antes del periodo. Nulo si no se sabe el de ninguno.
 */
export function loNormalDelPeriodo(a: {
  readonly dias: readonly FechaOperativa[];
  readonly hoy: FechaOperativa;
  readonly minutoDeHoy: number;
  readonly historia: readonly UnDiaDeVentas[];
}): number | null {
  const iguales = new Map<number, UnDiaDeVentas[]>();
  for (const d of [...a.historia].sort((x, y) => y.dia.localeCompare(x.dia))) {
    if (d.ventas <= 0) continue;
    const suyos = iguales.get(diaDeLaSemana(d.dia)) ?? [];
    if (suyos.length < DIAS_IGUALES) iguales.set(diaDeLaSemana(d.dia), [...suyos, d]);
  }
  let suma: number | null = null;
  for (const dia of a.dias) {
    const suyos = iguales.get(diaDeLaSemana(dia)) ?? [];
    const normal =
      dia === a.hoy
        ? // Un día que aún no vendía nada a esta hora no es un día cerrado: cuenta como cero.
          loNormalAEstaHora(suyos, a.minutoDeHoy)
        : loNormal(suyos.map((d) => d.ventas));
    if (normal !== null) suma = (suma ?? 0) + normal;
  }
  return suma;
}

function loNormalAEstaHora(iguales: readonly UnDiaDeVentas[], minuto: number): number | null {
  const conHoras = iguales.flatMap((d) => (d.porCuartos === null ? [] : [d.porCuartos]));
  if (conHoras.length < DIAS_IGUALES_PARA_FIARSE) return null;
  const llevado = conHoras.map((c) => loLlevadoHasta(c, minuto)).sort((x, y) => x - y);
  const medio = Math.floor(llevado.length / 2);
  const alto = llevado[medio] ?? 0;
  return llevado.length % 2 === 1 ? alto : ((llevado[medio - 1] ?? 0) + alto) / 2;
}

/** Los días que hacen falta de antes para saber lo normal. */
export function desdeCuandoSeMiraLoNormal(desde: FechaOperativa): FechaOperativa {
  return masDias(desde, -7 * DIAS_IGUALES);
}

/** Un decimal, que es como se dicen los puntos: «1,3 puntos». */
export function conUnDecimal(puntos: number): number {
  // eslint-disable-next-line no-restricted-syntax -- son puntos de un porcentaje, no dinero
  return Math.round(puntos * 10) / 10;
}

/** Cuánto vende de más o de menos que lo suyo, en %, sin decimales. Nulo sin nada con qué comparar. */
export function frenteALoNormal(ventas: number | null, normal: number | null): number | null {
  if (normal === null || normal <= 0) return null;
  const cambio = cuantoCambia(ventas, normal);
  // eslint-disable-next-line no-restricted-syntax -- es un porcentaje, no dinero
  return cambio === null ? null : Math.round(cambio) + 0;
}

/** «+4 %», «−22 %», «0 %». Con el signo menos de verdad, que no se confunde con un guion. */
export function comoCambiaEnPorcentaje(cambio: number): string {
  return cambio === 0 ? '0 %' : `${cambio < 0 ? '−' : '+'}${String(Math.abs(cambio))} %`;
}

// ── De quién se habla: el día ────────────────────────────────────────────────

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const;

export function nombreDelDia(fecha: FechaOperativa): string {
  return DIAS[(diaDeLaSemana(fecha) + 6) % 7] ?? 'día';
}

export const PERIODOS_DEL_CENTRO = ['hoy', 'semana', 'mes'] as const;
export type PeriodoDelCentro = (typeof PERIODOS_DEL_CENTRO)[number];

/** «que un viernes normal a esta hora», para decir con qué se compara. */
export function conQueSeCompara(periodo: PeriodoDelCentro, hoy: FechaOperativa): string {
  switch (periodo) {
    case 'hoy':
      return `un ${nombreDelDia(hoy)} normal a esta hora`;
    case 'semana':
      return 'una semana normal hasta hoy';
    case 'mes':
      return 'un mes normal hasta hoy';
  }
}

// ── Cuándo necesita atención ─────────────────────────────────────────────────

/** Desde cuánto menos que lo suyo se avisa: un 10 %, o peor. */
export const VENDE_MENOS_DESDE = -10;

/** Cuántos puntos por encima de su objetivo se avisa: más de tres. */
export const PUNTOS_DE_MAS = 3;

/** Con menos días de caja cerrada, la semana no dice nada todavía: se mira la anterior. */
export const DIAS_PARA_JUZGAR_LA_SEMANA = 3;

/** Lo vendido tiene que ser algo para compararlo: a las 12:05, dos cafés menos son un 60 %. */
export const LO_NORMAL_PARA_COMPARAR = 10_000;

export const MOTIVOS_DE_ATENCION = [
  'total',
  'genero',
  'ventas',
  'personal',
  'caja',
  'equipo',
] as const;
export type MotivoDeAtencion = (typeof MOTIVOS_DE_ATENCION)[number];

/** Un porcentaje de la semana (género o personal), en puntos, con su objetivo y su media. */
export interface UnPorcentajeDeLaSemana {
  readonly valor: number | null;
  /** En puntos: 30 es el 30 %. */
  readonly objetivo: number | null;
  readonly suMedia: number | null;
  /** De qué semana es: con la de ahora recién empezada, la anterior. */
  readonly semana: 'esta' | 'pasada';
}

export interface LoQueSeSabeDeUnRestaurante {
  readonly hoy: FechaOperativa;
  /** Lo de hoy, sin IVA y en céntimos. Nulo si su puesto no lo ve o no se sabe. */
  readonly ventas: { readonly hoy: number | null; readonly normal: number | null } | null;
  readonly genero: UnPorcentajeDeLaSemana | null;
  readonly personal: UnPorcentajeDeLaSemana | null;
  /** Lo que más ha subido de precio: «el pulpo, de 14,20 a 17,90 € el kilo». */
  readonly loQueMasSube: string | null;
  /** La última caja que no cuadró, de ayer o de hoy. */
  readonly caja: {
    readonly fecha: FechaOperativa;
    readonly diferencia: number;
    readonly quien: string | null;
    readonly hora: string;
  } | null;
  /** La gente del horario de hoy cuya hora ya ha pasado y que no ha fichado. */
  readonly equipo: { readonly esperados: number; readonly fichados: number } | null;
  /** Los días sin su total, el más antiguo primero (0232). Solo en el plan de gestión: los demás, nada. */
  readonly totalesQueFaltan?: readonly FechaOperativa[];
}

export interface UnaAtencion {
  readonly motivo: MotivoDeAtencion;
  /** «El género se ha ido al 38 %». */
  readonly que: string;
  /** El porqué, siempre: nunca un color solo. */
  readonly porque: string;
  /** A dónde se va a mirarlo dentro de ese restaurante. */
  readonly ir: string;
  readonly boton: string;
}

const enEurosSinCentimos = (centimos: number): string =>
  // eslint-disable-next-line no-restricted-syntax -- solo se enseña: de aquí no sale ninguna cuenta
  `${Math.round(centimos / 100).toLocaleString('es-ES', { useGrouping: 'always' })} €`;

/** Un importe como se lee de un vistazo: «7.825 €». */
export const deUnVistazo = enEurosSinCentimos;

function hanFichado(e: { readonly esperados: number; readonly fichados: number }): string {
  const quienes = `${plural(e.esperados, 'persona', 'personas')} del horario`;
  if (e.fichados === 0) return `No ha fichado nadie: se esperaba a ${quienes}.`;
  return `${e.fichados === 1 ? 'Ha' : 'Han'} fichado ${String(e.fichados)} de las ${quienes}.`;
}

function unPorcentaje(
  que: 'genero' | 'personal',
  cifra: UnPorcentajeDeLaSemana | null,
  sube: string | null,
): UnaAtencion | null {
  if (cifra === null || cifra.valor === null || cifra.objetivo === null) return null;
  // Con una décima de holgura, como el semáforo: 33,0 contra 30 son tres puntos, no más de tres.
  if (cifra.valor <= cifra.objetivo + PUNTOS_DE_MAS + 0.05) return null;
  const pasada = cifra.semana === 'pasada';
  const nombre = que === 'genero' ? 'El género' : 'El personal';
  const porque = [
    pasada ? 'Es de la semana pasada, de lunes a domingo.' : null,
    cifra.suMedia === null
      ? `Su objetivo es el ${enPuntos(cifra.objetivo)}.`
      : `Su media es el ${enPuntos(cifra.suMedia)} y su objetivo, el ${enPuntos(cifra.objetivo)}.`,
    que === 'genero' && sube !== null ? `Lo que más ha subido: ${sube}.` : null,
  ];
  return {
    motivo: que,
    que: pasada
      ? `${nombre} se fue al ${enPuntos(cifra.valor)} la semana pasada`
      : `${nombre} se ha ido al ${enPuntos(cifra.valor)}`,
    porque: porque.filter((p): p is string => p !== null).join(' '),
    ir: que === 'genero' ? '/almacen/compras/precios' : '/equipo/resumen',
    boton: que === 'genero' ? 'Ver los precios' : 'Ver el equipo',
  };
}

/**
 * El plan de gestión no sabe lo que se vende si nadie lo pone: es lo primero que se pide (0232, láminas 12 y
 * 13). «Falta el total de ayer», «Faltan los totales del miércoles y del jueves», y con más de tres, cuántos.
 */
function losTotales(faltan: readonly FechaOperativa[], hoy: FechaOperativa): UnaAtencion | null {
  const [uno, ...mas] = faltan;
  if (uno === undefined) return null;
  const solo = mas.length === 0;
  const que = solo
    ? uno === masDias(hoy, -1)
      ? 'Falta el total de ayer'
      : `Falta el total del ${nombreDelDia(uno)}`
    : faltan.length > 3
      ? `Faltan los totales de ${String(faltan.length)} días`
      : `Faltan los totales ${enumerar(faltan.map((dia) => `del ${nombreDelDia(dia)}`))}`;
  return {
    motivo: 'total',
    que,
    porque: `Sin ${solo ? 'él' : 'ellos'} no se sabe cuánto se va en género esta semana.`,
    ir: '/?hacer=total',
    boton: solo ? 'Ponerlo' : 'Ponerlos',
  };
}

/**
 * **Por qué necesita atención un restaurante**, de lo que más pesa a lo que menos. Vacío si no la necesita.
 * No depende de si se está mirando el día, la semana o el mes: lo que hay que mirar hoy es lo que es.
 */
export function porQueNecesitaAtencion(sabe: LoQueSeSabeDeUnRestaurante): readonly UnaAtencion[] {
  const salida: UnaAtencion[] = [];
  const falta =
    sabe.equipo !== null && sabe.equipo.fichados < sabe.equipo.esperados ? sabe.equipo : null;

  const totales = losTotales(sabe.totalesQueFaltan ?? [], sabe.hoy);
  if (totales !== null) salida.push(totales);

  const genero = unPorcentaje('genero', sabe.genero, sabe.loQueMasSube);
  if (genero !== null) salida.push(genero);

  const { ventas } = sabe;
  let ventasDichas = false;
  if (ventas !== null && ventas.normal !== null && ventas.normal >= LO_NORMAL_PARA_COMPARAR) {
    const cambio = frenteALoNormal(ventas.hoy ?? 0, ventas.normal);
    if (cambio !== null && cambio <= VENDE_MENOS_DESDE) {
      ventasDichas = true;
      salida.push({
        motivo: 'ventas',
        que: `Vende un ${String(Math.abs(cambio))} % menos que ${conQueSeCompara('hoy', sabe.hoy)}`,
        porque: [
          `${enEurosSinCentimos(ventas.hoy ?? 0)} frente a ${enEurosSinCentimos(ventas.normal)}.`,
          falta === null ? null : hanFichado(falta),
        ]
          .filter((p): p is string => p !== null)
          .join(' '),
        ir: falta === null ? '/servicio/jornada' : '/calendario/turnos',
        boton: falta === null ? 'Ver el servicio' : 'Ver el horario',
      });
    }
  }

  const personal = unPorcentaje('personal', sabe.personal, null);
  if (personal !== null) salida.push(personal);

  if (sabe.caja !== null && sabe.caja.diferencia !== 0) {
    const { fecha, diferencia, quien, hora } = sabe.caja;
    const cuando =
      fecha === sabe.hoy
        ? 'La caja de hoy'
        : fecha === masDias(sabe.hoy, -1)
          ? 'La caja de ayer'
          : `La caja del ${nombreDelDia(fecha)}`;
    salida.push({
      motivo: 'caja',
      que: `${cuando} no cuadró: ${laDiferenciaEnTexto(diferencia).toLowerCase()}`,
      porque: quien === null ? `Se cerró a las ${hora}.` : `La cerró ${quien} a las ${hora}.`,
      ir: `/servicio/jornada/cierre?dia=${fecha}`,
      boton: 'Ver el cierre',
    });
  }

  if (falta !== null && !ventasDichas) {
    const faltan = falta.esperados - falta.fichados;
    salida.push({
      motivo: 'equipo',
      que: `${faltan === 1 ? 'Falta 1 persona' : `Faltan ${String(faltan)} personas`} por fichar`,
      porque: hanFichado(falta),
      ir: '/calendario/turnos',
      boton: 'Ver el horario',
    });
  }
  return salida;
}

// ── Cómo está ahora ──────────────────────────────────────────────────────────

/** Sin noticias de su caja desde hace más de esto, lo que se ve es de esa hora, y se dice. */
export const MINUTOS_SIN_NOTICIAS = 10;

export interface ComoEstaAhora {
  /** Nulo si no se sabe: no tiene su ficha de Google puesta y no hay mesas abiertas. */
  readonly abierto: boolean | null;
  /** Cuándo abre hoy, si está cerrado y hoy abre. */
  readonly abreALas: string | null;
  readonly mesas: number | null;
  /** «13:52», si su caja no manda nada desde entonces. */
  readonly sinNoticiasDesde: string | null;
}

/** «Abierto · 9 mesas», «Abre a las 19:00», «Cerrado», «Sin noticias desde las 13:52». */
export function comoEstaAhoraEnTexto(a: ComoEstaAhora): string {
  if (a.sinNoticiasDesde !== null) return `Sin noticias desde las ${a.sinNoticiasDesde}`;
  if (a.abierto === true) {
    return a.mesas === null || a.mesas === 0
      ? 'Abierto'
      : `Abierto · ${plural(a.mesas, 'mesa', 'mesas')}`;
  }
  if (a.abreALas !== null) return `Abre a las ${a.abreALas}`;
  return a.abierto === false ? 'Cerrado' : '—';
}

/** «4 abiertos y 1 que abre a las 19:00». Nulo si no se sabe de ninguno. */
export function cuantosAbiertos(locales: readonly ComoEstaAhora[]): string | null {
  const abiertos = locales.filter((l) => l.abierto === true).length;
  const luego = locales.filter((l) => l.abierto !== true && l.abreALas !== null);
  const cerrados = locales.filter((l) => l.abierto === false && l.abreALas === null).length;
  const horas = [...new Set(luego.map((l) => l.abreALas))];
  const trozos = [
    abiertos === 0 ? null : plural(abiertos, 'abierto', 'abiertos'),
    luego.length === 0
      ? null
      : horas.length === 1
        ? `${String(luego.length)} que ${luego.length === 1 ? 'abre' : 'abren'} a las ${horas[0] ?? ''}`
        : `${String(luego.length)} que abren más tarde`,
    cerrados === 0 ? null : plural(cerrados, 'cerrado', 'cerrados'),
  ].filter((t): t is string => t !== null);
  return trozos.length === 0 ? null : enumerar(trozos);
}

// ── Las cifras del grupo ─────────────────────────────────────────────────────

/** Lo que se busca en género y personal juntos: menos del 60 % de lo vendido. */
export const LO_QUE_SE_BUSCA_EN_LOS_DOS = 60;

/** «1,3 puntos sobre tu objetivo», «3 puntos bajo tu objetivo», «En tu objetivo». */
export function frenteAlObjetivo(
  valor: number,
  objetivo: number,
): { readonly texto: string; readonly como: 'bien' | 'atencion' | 'mal' } {
  const puntos = conUnDecimal(valor - objetivo);
  if (puntos === 0) return { texto: 'En tu objetivo', como: 'bien' };
  const cuantos = Math.abs(puntos);
  const escritos = `${String(cuantos).replace('.', ',')} ${cuantos === 1 ? 'punto' : 'puntos'}`;
  return puntos < 0
    ? { texto: `${escritos} bajo tu objetivo`, como: 'bien' }
    : {
        texto: `${escritos} sobre tu objetivo`,
        como: puntos > PUNTOS_DE_MAS ? 'mal' : 'atencion',
      };
}

// ── Comparar ─────────────────────────────────────────────────────────────────

export const LO_QUE_SE_COMPARA = [
  'genero',
  'ventas',
  'personal',
  'genero_y_personal',
  'ticket',
  'merma',
] as const;
export type LoQueSeCompara = (typeof LO_QUE_SE_COMPARA)[number];

export const PERIODOS_PARA_COMPARAR = ['semana', 'mes', 'ano'] as const;
export type PeriodoParaComparar = (typeof PERIODOS_PARA_COMPARAR)[number];

export interface ComoEsLaComparacion {
  readonly nombre: string;
  /** La pregunta entera, en la cabecera. */
  readonly pregunta: string;
  readonly preguntaCorta: string;
  readonly enQue: 'porcentaje' | 'euros';
  /** Si subir es bueno: en ventas, sí; en género, no. */
  readonly subirEsBueno: boolean;
}

export const COMO_ES_LA_COMPARACION: Readonly<Record<LoQueSeCompara, ComoEsLaComparacion>> = {
  genero: {
    nombre: 'Género',
    pregunta: 'De cada 100 € que se venden, cuánto se va en género',
    preguntaCorta: 'De cada 100 €, cuánto se va en género',
    enQue: 'porcentaje',
    subirEsBueno: false,
  },
  ventas: {
    nombre: 'Ventas',
    pregunta: 'Cuánto vende cada uno, sin IVA',
    preguntaCorta: 'Cuánto vende cada uno, sin IVA',
    enQue: 'euros',
    subirEsBueno: true,
  },
  personal: {
    nombre: 'Personal',
    pregunta: 'De cada 100 € que se venden, cuánto se va en personal',
    preguntaCorta: 'De cada 100 €, cuánto se va en personal',
    enQue: 'porcentaje',
    subirEsBueno: false,
  },
  genero_y_personal: {
    nombre: 'Género y personal',
    pregunta: 'De cada 100 € que se venden, cuánto se va en género y personal',
    preguntaCorta: 'De cada 100 €, cuánto se va en los dos',
    enQue: 'porcentaje',
    subirEsBueno: false,
  },
  ticket: {
    nombre: 'Ticket medio',
    pregunta: 'Cuánto deja cada mesa, con IVA',
    preguntaCorta: 'Cuánto deja cada mesa, con IVA',
    enQue: 'euros',
    subirEsBueno: true,
  },
  merma: {
    nombre: 'Merma',
    pregunta: 'De cada 100 € que se compran, cuánto se tira',
    preguntaCorta: 'De cada 100 € comprados, cuánto se tira',
    enQue: 'porcentaje',
    subirEsBueno: false,
  },
};

/**
 * Los días de un periodo para comparar y los de antes, con los que sale «Su media»: las ocho semanas de
 * antes, los tres meses de antes o el mismo trozo del año pasado.
 */
export function losDiasQueSeComparan(
  periodo: PeriodoParaComparar,
  hoy: FechaOperativa,
): {
  readonly desde: FechaOperativa;
  readonly hasta: FechaOperativa;
  readonly antesDesde: FechaOperativa;
  readonly antesHasta: FechaOperativa;
  /** Cuántos periodos como el de ahora caben en lo de antes: las ventas se dividen entre ellos. */
  readonly veces: number;
} {
  const [ano = 0, mes = 1, dia = 1] = hoy.split('-').map(Number);
  const f = (a: number, m: number, d: number) =>
    new Date(Date.UTC(a, m, d)).toISOString().slice(0, 10) as FechaOperativa;
  switch (periodo) {
    case 'semana': {
      const lunes = masDias(hoy, -((diaDeLaSemana(hoy) + 6) % 7));
      return {
        desde: lunes,
        hasta: hoy,
        antesDesde: masDias(lunes, -56),
        antesHasta: masDias(lunes, -1),
        veces: 8,
      };
    }
    case 'mes':
      return {
        desde: f(ano, mes - 1, 1),
        hasta: hoy,
        antesDesde: f(ano, mes - 4, 1),
        antesHasta: f(ano, mes - 1, 0),
        veces: 3,
      };
    case 'ano':
      return {
        desde: f(ano, 0, 1),
        hasta: hoy,
        antesDesde: f(ano - 1, 0, 1),
        antesHasta: f(ano - 1, mes - 1, dia),
        veces: 1,
      };
  }
}
