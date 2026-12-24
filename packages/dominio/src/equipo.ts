import { centimos, type Centimos } from './dinero.ts';

/**
 * El motor de horas y de lo que cuestan (M6½, anticipando M15).
 *
 * ── Por qué esto vive en el dominio y no en el servidor ─────────────────────
 *
 * Porque **las mismas cuentas se hacen en tres sitios**: el servidor, cuando
 * resume las horas de un mes; la pantalla del fichaje, que tiene que decir «llevas
 * 6 h 12 min» sin pedirle nada a nadie; y el perfil de cada persona, que enseña lo
 * que lleva esta semana. Tres implementaciones de «cuántas horas son esto» acaban
 * dando tres números distintos, y el que sale en la nómina es uno solo.
 *
 * Es la regla 6, la misma que ya obligó a que el precio medio ponderado viviera
 * aquí y no dentro de una consulta.
 *
 * ── Y la regla que ordena el fichero entero ─────────────────────────────────
 *
 * **Los minutos son enteros y el dinero son céntimos enteros.** Nunca una hora
 * con coma flotante multiplicada por un precio con coma flotante: eso es
 * exactamente lo que la regla 9 prohíbe, y en una nómina se nota. Se cuentan
 * minutos, se redondea **una sola vez y al final**, y ese redondeo tiene un
 * único dueño, que es este fichero.
 */

/** Minutos trabajados. Enteros, siempre. */
export type Minutos = number & { readonly __minutos: unique symbol };

export function minutos(valor: number): Minutos {
  if (!Number.isInteger(valor)) {
    throw new Error(`Los minutos se cuentan enteros, y ha llegado ${valor}.`);
  }
  if (valor < 0) throw new Error(`No se pueden trabajar ${valor} minutos.`);
  return valor as Minutos;
}

const MINUTOS_POR_HORA = 60;
/** Cincuenta y dos semanas repartidas en doce meses. Es la cuenta de convenio. */
const SEMANAS_POR_MES = 52 / 12;

/**
 * Cuánto duró un turno, en minutos.
 *
 * Sin salida devuelve nulo, y **eso es un dato, no un cero**: un turno abierto no
 * dura cero minutos, dura «todavía no se sabe». Poner cero ahí hace que un resumen
 * de horas mienta hacia abajo justo el día que alguien se olvidó de fichar la
 * salida, que es cuando más falta hace verlo.
 */
export function duracionDelTurno(entro: Date, salio: Date | null): Minutos | null {
  if (salio === null) return null;
  const diferencia = salio.getTime() - entro.getTime();
  if (diferencia < 0) {
    throw new Error('Un turno no puede acabar antes de empezar. Eso es un fallo de datos.');
  }
  // `trunc` y no `round`: los segundos sueltos de un fichaje no son medio minuto
  // trabajado, son ruido del reloj. Y hacia abajo siempre, para que nadie cobre
  // un minuto que no hizo por cómo redondea una función.
  return minutos(Math.trunc(diferencia / 60_000));
}

/**
 * Cuánto lleva abierto un turno **ahora**.
 *
 * Recibe el instante, no lo mira: la regla 10 prohíbe leer el reloj aquí, y no es
 * una formalidad. La tableta de una cocina puede estar en otra zona horaria, y las
 * horas de alguien no pueden depender de eso.
 */
export function loQueLlevaDentro(entro: Date, ahora: Date): Minutos {
  return duracionDelTurno(entro, ahora) ?? minutos(0);
}

/**
 * «6 h 12 min», «45 min», «8 h».
 *
 * En horas y minutos y no en decimal, porque nadie dice «he hecho seis coma dos
 * horas». El decimal es para las cuentas; esto es para leerlo.
 */
export function comoSeLeenLasHoras(cuantos: Minutos | number): string {
  const total = Math.max(0, Math.trunc(cuantos));
  const horas = Math.trunc(total / MINUTOS_POR_HORA);
  const resto = total % MINUTOS_POR_HORA;
  if (horas === 0) return `${resto} min`;
  if (resto === 0) return `${horas} h`;
  return `${horas} h ${resto} min`;
}

/** Las mismas horas en decimal, para comparar con un contrato. Dos decimales. */
export function enHoras(cuantos: Minutos | number): number {
  return Math.round((Math.max(0, cuantos) / MINUTOS_POR_HORA) * 100) / 100;
}

// ── Lo que cuesta una hora ───────────────────────────────────────────────────

export type FormaDeRetribucion = 'por_hora' | 'mensual';

export interface Retribucion {
  readonly forma: FormaDeRetribucion;
  /** Por hora, o al mes, según `forma`. */
  readonly importeCentimos: number;
  /** Las de contrato. Hacen falta para repartir un sueldo mensual. */
  readonly horasSemanales: number | null;
}

/**
 * Lo que cuesta **una hora** de esta persona, en céntimos.
 *
 * ── Por qué un sueldo mensual necesita las horas de contrato ────────────────
 *
 * Porque repartirlo sin ellas obliga a suponer una jornada, y suponer cuarenta
 * horas a quien tiene veinte le duplica el coste por hora en el food cost. Sin ese
 * dato devuelve **nulo**, que quiere decir «no lo sé», y quien lo pinta enseña una
 * raya en vez de un número inventado. Es la misma regla que el producto sin precio:
 * cuenta cero y se dice, nunca se rellena a ojo.
 *
 * Y la restricción de la base ya lo impide en la práctica —un mensual sin horas no
 * se puede guardar—, así que este nulo es el cinturón por si algún día entra por
 * otro sitio.
 */
export function costeDeUnaHora(retribucion: Retribucion): Centimos | null {
  if (retribucion.forma === 'por_hora') return centimos(Math.trunc(retribucion.importeCentimos));

  const semanales = retribucion.horasSemanales;
  if (semanales === null || semanales <= 0) return null;

  const horasAlMes = semanales * SEMANAS_POR_MES;
  // Un solo redondeo, y al final. Es la regla 9, y aquí es la diferencia entre
  // que el coste de personal de un mes cuadre o se vaya unos euros.
  return centimos(Math.round(retribucion.importeCentimos / horasAlMes));
}

/**
 * Lo que ha costado un rato de trabajo.
 *
 * Nulo cuando no se sabe lo que cuesta la hora. Y **por minutos, no por horas
 * redondeadas**: cobrar por horas enteras hacia arriba o hacia abajo son varios
 * euros al mes por persona.
 */
export function loQueCuesta(cuantos: Minutos | number, retribucion: Retribucion): Centimos | null {
  const hora = costeDeUnaHora(retribucion);
  if (hora === null) return null;
  return centimos(Math.round((hora * Math.max(0, cuantos)) / MINUTOS_POR_HORA));
}

/** Lo que cobra alguien **y desde cuándo hasta cuándo**: una subida no toca lo de antes. */
export interface SueldoConFechas extends Retribucion {
  /** `2026-12-24`, los dos incluidos. Sin `hasta`, sigue vigente. */
  readonly desde: string;
  readonly hasta: string | null;
  /** El que tiene puesto en este local manda sobre el de toda la empresa. */
  readonly deEsteLocal: boolean;
}

/**
 * El sueldo que tenía **ese día** (0213). Si ese día aún no se le había puesto ninguno, el primero que se
 * le puso después: quien trabaja desde el lunes y tiene el sueldo apuntado el jueves cuesta la semana entera.
 */
export function elSueldoDeEseDia<T extends SueldoConFechas>(
  dia: string,
  sueldos: readonly T[],
): T | null {
  const elPrimero = (de: readonly T[], porDelante: (a: T, b: T) => number): T | null =>
    [...de].sort((a, b) => Number(b.deEsteLocal) - Number(a.deEsteLocal) || porDelante(a, b))[0] ??
    null;
  return (
    elPrimero(
      sueldos.filter((s) => s.desde <= dia && (s.hasta === null || s.hasta >= dia)),
      (a, b) => b.desde.localeCompare(a.desde),
    ) ??
    elPrimero(
      sueldos.filter((s) => s.desde > dia),
      (a, b) => a.desde.localeCompare(b.desde),
    )
  );
}

/**
 * **Lo que cuestan unos días de alguien, cada uno con el sueldo de ese día** (Richi, 24-dic: «si tenía un
 * sueldo antes se calcula el de antes, y en cuanto se cambia empieza a calcular el nuevo»). Se redondea una
 * vez por sueldo, no por día: con uno solo da lo mismo que siempre. Nulo si no se sabe lo que cobra.
 */
export function loQueCuestanSusDias(
  dias: readonly { readonly fecha: string; readonly segundos: number }[],
  sueldos: readonly SueldoConFechas[],
): Centimos | null {
  const segundosCon = new Map<SueldoConFechas, number>();
  for (const { fecha, segundos } of dias) {
    const sueldo = elSueldoDeEseDia(fecha, sueldos);
    if (sueldo !== null) segundosCon.set(sueldo, (segundosCon.get(sueldo) ?? 0) + segundos);
  }
  if (dias.length === 0 && sueldos.length > 0) return centimos(0);
  let total: number | null = null;
  for (const [sueldo, segundos] of segundosCon) {
    const cuesta = loQueCuesta(minutosDeSegundos(segundos), sueldo);
    if (cuesta !== null) total = (total ?? 0) + cuesta;
  }
  return total === null ? null : centimos(total);
}

// ── Si alguien se está pasando ───────────────────────────────────────────────

/**
 * Cuántos minutos de más o de menos lleva alguien frente a su contrato.
 *
 * Positivo es de más. Nulo si no hay contrato con horas, que otra vez es «no lo
 * sé» y no «cero»: la pregunta del resumen de Equipo es «¿quién se está pasando?»,
 * y contestar «nadie» porque falta un dato es la peor de las respuestas.
 */
export function comoVaConSuContrato(
  trabajados: Minutos | number,
  horasSemanales: number | null,
  diasDelPeriodo: number,
): number | null {
  if (horasSemanales === null || horasSemanales <= 0 || diasDelPeriodo <= 0) return null;
  const esperados = (horasSemanales / 7) * diasDelPeriodo * MINUTOS_POR_HORA;
  return Math.round(trabajados - esperados);
}

const SEGUNDOS_POR_MINUTO = 60;

/**
 * Los minutos de unos segundos fichados, **al más cercano**.
 *
 * Es como los cuenta el Resumen de Equipo, que suma en Postgres y convierte con
 * `::int` —que redondea al más cercano—. La cifra de horas del equipo suma los
 * segundos de cada persona y redondea aquí, y así las dos pantallas dicen lo mismo.
 */
export function minutosDeSegundos(segundos: number): number {
  return Math.round(Math.max(0, segundos) / SEGUNDOS_POR_MINUTO);
}

// ── Llegar tarde ─────────────────────────────────────────────────────────────

/**
 * El margen de fábrica, en minutos (0040). Lo decidió Richi el 23 de septiembre
 * de 2026: cinco, y cada local lo cambia en Ajustes.
 */
export const MARGEN_DE_RETRASO_DE_FABRICA = 5;

/** Los márgenes que se ofrecen en Ajustes. La base acepta de 0 a 60. */
export const MARGENES_DE_RETRASO = [0, 5, 10, 15] as const;

/**
 * Si una entrada cuenta como retraso.
 *
 * `minutosTarde` es cuánto después de su hora del horario de siempre se fichó:
 * negativo si se llegó antes. **Es retraso pasar del margen, no llegar a él**: con
 * cinco minutos, fichar a las 9:05 de un turno de las 9:00 es llegar a tiempo, y
 * a las 9:06, tarde. Es como lo cuenta cualquiera en un bar, y es lo que dice el
 * texto de Ajustes.
 *
 * Lo que no decide: **quién faltó**. Una entrada que no se fichó no es un retraso,
 * es una ausencia, y eso lo contará Horarios (entrega H) con el cuadrante.
 */
export function llegoTarde(minutosTarde: number, margen: number): boolean {
  return minutosTarde > Math.max(0, margen);
}

// ── El horario de siempre ────────────────────────────────────────────────────

/** 1 lunes … 7 domingo, como `isodow` de Postgres. */
export const DIAS_DE_LA_SEMANA = [
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
  'domingo',
] as const;

export function comoSeLlamaElDia(isodow: number): string {
  return DIAS_DE_LA_SEMANA[isodow - 1] ?? '';
}

/**
 * Cuántos minutos faltan para una hora del día, desde otra hora del día.
 *
 * Las dos en `HH:MM`. Si la hora ya pasó devuelve negativo, y eso también sirve:
 * «entraste hace veinte minutos y no has fichado» es un aviso tan útil como
 * «entras en cinco».
 */
export function minutosHasta(ahora: string, hora: string): number {
  const enMinutos = (valor: string): number => {
    const [h = '0', m = '0'] = valor.split(':');
    return Number(h) * MINUTOS_POR_HORA + Number(m);
  };
  return enMinutos(hora) - enMinutos(ahora);
}

/**
 * Cuándo hay que avisar de que toca fichar.
 *
 * Media hora antes. Es lo que da tiempo a llegar y no tanto como para que el aviso
 * se vea a media mañana y se olvide.
 */
export const AVISAR_ANTES_DE_ENTRAR = 30;

/**
 * A partir de cuántas horas un turno abierto es sospechoso.
 *
 * Doce. Nadie hace un turno de doce horas seguidas sin descanso, así que lo que
 * casi siempre significa es «se ha ido y no ha fichado la salida», y eso hay que
 * decirlo antes de que se convierta en una discusión a fin de mes. **Y desde ahí deja de sumar**
 * (0213): la misma cuenta que `estook.segundos_trabajados` (0185).
 */
export const TURNO_SOSPECHOSO_DESDE = 12 * MINUTOS_POR_HORA;

/**
 * Si entró hace tanto que se fue sin fichar. **Desde que entró, y no lo trabajado**: lo trabajado se para a
 * las doce horas y quita las pausas, así que con una pausa no llegaría nunca. Las dos horas, en ISO.
 */
export function laSalidaSeHaOlvidado(entroEn: string, ahora: string): boolean {
  return Date.parse(ahora) - Date.parse(entroEn) >= TURNO_SOSPECHOSO_DESDE * 60_000;
}
