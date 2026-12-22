import {
  comoSeLeenLasHoras,
  conSimbolo,
  centimos,
  type Jornada,
  type SaldoDeVacaciones,
  type TipoDeContrato,
  type TipoDeIncidencia,
  type VacacionesEn,
} from '@estook/dominio';

/**
 * Lo que Equipo recibe del servidor (M6½).
 *
 * Los tipos son la copia de lo que devuelven `mi_fichaje`, `fichajes_de_hoy`,
 * `resumen_del_equipo` y `una_persona`. Están aquí y no en un paquete compartido
 * por la regla de dependencias: **la aplicación no importa del servidor**, habla
 * con él por `@estook/cliente-api`.
 *
 * Y ojo con lo mismo que en Almacén: **los campos de dinero llegan
 * opcionales**. Un jefe de cocina ve las horas de su equipo y no recibe ni un
 * euro, porque el servidor no se los envía. Que el tipo lo diga es lo que evita
 * pintar un «0,00 €» donde lo correcto es no pintar nada.
 */

export interface TramoDelHorario {
  /** 1 lunes … 7 domingo, como `isodow`. */
  readonly dia: number;
  readonly entra: string;
  readonly sale: string;
}

export interface MiFichaje {
  readonly abierto: {
    readonly fichajeId: string;
    readonly entroEn: string;
    readonly local: string;
    readonly localId: string;
    readonly minutos: number;
    readonly metros: number | null;
  } | null;
  readonly minutosDeHoy: number;
  readonly minutosDeLaSemana: number;
  readonly jornada: string;
  /** La hora del local, «HH:MM». La decide el servidor (regla 10). */
  readonly horaDelLocal: string;
  readonly diaDeLaSemana: number;
  /** Mis tramos de esta semana, de lo publicado en Horarios. Vacío sin publicar (0081). */
  readonly horario: readonly TramoDelHorario[];
  readonly elLocalSabeDondeEsta: boolean;
  readonly radioMetros: number;
  /** Los minutos de margen antes de contar un retraso (0040). */
  readonly margenDeRetrasoMinutos: number;
  readonly puedoFichar: boolean;
  /**
   * La pausa de descanso (0068). Opcionales: la web se publica al fusionar y la API
   * se despliega después, y en ese rato la respuesta todavía no los trae.
   */
  readonly pausasEnUso?: boolean;
  readonly pausaCuentaComoTrabajo?: boolean;
  readonly enPausaDesde?: string | null;
  /** La hora del servidor al leer (0171): «Hoy llevas…» corre en vivo con ella. Una API de antes no la dice. */
  readonly leidoEn?: string;
}

export interface QuienEstaTrabajando {
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  readonly rolNombre: string;
  readonly dentro: boolean;
  readonly desde: string | null;
  readonly minutos: number | null;
  readonly metros: number | null;
  readonly enElLocal: boolean | null;
  readonly minutosDeHoy: number;
  readonly ultimoAccesoEn: string | null;
  readonly enLinea: boolean;
  readonly entraHoyALas: string | null;
  readonly turnoSospechoso: boolean;
  /** Su foto, firmada (0083). */
  readonly foto?: string | null;
  /** En su pausa ahora (0148). Opcional: la API se despliega después de la web. */
  readonly enPausa?: boolean;
}

/** Un fichaje hecho con más de doce horas sin señal, por revisar (0070). */
export interface FichajePorRevisar {
  readonly fichajeId: string;
  readonly personaId: string;
  readonly nombre: string;
  readonly fecha: string;
  readonly entroEn: string;
  readonly salioEn: string | null;
}

export interface FichajesDeHoy {
  readonly gente: readonly QuienEstaTrabajando[];
  readonly jornada: string;
  readonly horaDelLocal: string;
  /** La hora del servidor al leer (0171). Una API de antes no la dice. */
  readonly leidoEn?: string;
  readonly dentro: number;
  readonly fuera: number;
  /** I (0070). Opcional: la web se publica antes que la API. */
  readonly porRevisar?: readonly FichajePorRevisar[];
}

export interface FilaDelResumen {
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  readonly rolNombre: string;
  readonly minutos: number;
  readonly turnos: number;
  readonly sinCerrar: number;
  readonly corregidos: number;
  readonly fueraDelLocal: number;
  readonly sinUbicacion: number;
  readonly horasSemanales: number | null;
  readonly frenteAlContrato: number | null;
  /**
   * Veces que llegó tarde frente al horario publicado, sin las justificadas. Nulo sin
   * horario publicado (0040, 0081).
   * Opcional porque la web se publica sola al fusionar y la API se despliega
   * después: en ese rato la respuesta todavía no lo trae, y no se pinta.
   */
  readonly retrasos?: number | null;
  readonly costeCentimos?: number | null;
  readonly costeDeLaHoraCentimos?: number | null;
}

export interface ResumenDelEquipo {
  readonly filas: readonly FilaDelResumen[];
  readonly desde: string;
  readonly hasta: string;
  readonly dias: number;
  readonly minutosTotales: number;
  /** Los minutos de margen del local antes de contar un retraso. Opcional por lo mismo. */
  readonly margenDeRetraso?: number;
  readonly puedeVerCostes: boolean;
  readonly costeTotalCentimos?: number | null;
}

export interface FichajeDeLaFicha {
  readonly fichajeId: string;
  readonly fecha: string;
  readonly entroEn: string;
  readonly salioEn: string | null;
  readonly minutos: number | null;
  readonly metros: number | null;
  readonly enElLocal: boolean | null;
  readonly sinUbicacion: string | null;
  readonly corregidoPor: string | null;
  readonly motivoDeLaCorreccion: string | null;
  /** H1 (0068). Opcionales por lo mismo que las pausas de `MiFichaje`. */
  readonly aparato?: string | null;
  readonly pausas?: readonly { readonly empezoEn: string; readonly acaboEn: string | null }[];
  readonly correcciones?: readonly CorreccionDeUnFichaje[];
  /** I (0070): hecho sin señal, por revisar, o apuntado a mano porque faltaba. */
  readonly sinConexion?: { readonly entrada: boolean; readonly salida: boolean };
  readonly porRevisar?: boolean;
  readonly aMano?: { readonly quien: string | null; readonly motivo: string } | null;
}

/** Una corrección, con lo de antes y lo de después: el original no se borra (0062). */
export interface CorreccionDeUnFichaje {
  readonly numero: number;
  readonly entroAntes: string;
  readonly salioAntes: string | null;
  readonly entroDespues: string;
  readonly salioDespues: string | null;
  readonly motivo: string;
  readonly quien: string | null;
  readonly cuando: string;
}

/** Una página del historial de fichajes de una persona: el «Ver todos» de su ficha. */
export interface FichajesDeUnaPersona {
  readonly fichajes: readonly FichajeDeLaFicha[];
  readonly cuantos: number;
  readonly hayMas: boolean;
}

export interface UnaPersona {
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  /** Su foto, firmada (0083). Opcional mientras la API no esté desplegada. */
  readonly foto?: string | null;
  readonly puedeCambiarLaFoto?: boolean;
  /** Nulo: no tiene correo (0057). Sin la propiedad: quien mira no ve los datos. */
  readonly correo?: string | null;
  /** H1 (0057, 0068). Opcionales mientras la API no esté desplegada. */
  readonly sinCorreo?: boolean;
  readonly puedePonerCorreo?: boolean;
  readonly rolNombre: string;
  readonly rol: string;
  readonly estado: 'dentro' | 'sin_estrenar' | 'fuera';
  readonly enLinea: boolean;
  readonly ultimoAccesoEn: string | null;
  readonly desde: string;
  readonly trabajandoDesde: string | null;
  readonly minutosDelTurno: number | null;
  readonly minutosDeLaSemana: number;
  readonly minutosDelMes: number;
  readonly ultimosFichajes: readonly FichajeDeLaFicha[];
  /** Cuántos tiene en total: si pasan de los tres de la ficha, sale «Ver todos». */
  readonly cuantosFichajes: number;
  readonly retribucion?: {
    readonly forma: 'por_hora' | 'mensual';
    readonly importeCentimos: number;
    readonly horasSemanales: number | null;
    readonly puesto: string | null;
    readonly desde: string;
  } | null;
  readonly costeDelMesCentimos?: number | null;
  readonly puedeVerCostes: boolean;
  readonly puedePonerRetribucion: boolean;
  readonly puedeEditar: boolean;
  readonly radioMetros: number;
  /**
   * La ficha del trabajador (la Ampliación 3, 0153). Opcional: la web se publica al
   * fusionar y la API se despliega después, y en ese rato la respuesta no la trae.
   */
  readonly ficha?: LaFichaDelTrabajador;
}

// ── La ficha del trabajador (la Ampliación 3, 0153) ──────────────────────────

export interface FichaLaboral {
  readonly incorporacion: string | null;
  readonly contrato: TipoDeContrato | null;
  readonly jornada: Jornada | null;
  readonly horasSemanales: number | null;
  readonly categoria: string | null;
  readonly convenio: string | null;
  readonly vacacionesAlAno: number | null;
  readonly vacacionesEn: VacacionesEn;
  readonly pendientesAnteriores: number;
  readonly origen: 'a_mano' | 'contrato';
  readonly cambiadaEn: string;
  readonly cambiadaPor: string | null;
}

export interface FichaPrivada {
  readonly dni: string | null;
  readonly telefono: string | null;
  readonly domicilio: string | null;
  readonly sueldoCentimos: number | null;
  readonly sueldoEs: 'bruto' | 'neto' | null;
  readonly sueldoCada: 'mes' | 'ano' | null;
  readonly pagas: number | null;
}

export interface DocumentoDeLaFicha {
  readonly documentoId: string;
  readonly tipo: 'contrato' | 'nomina';
  readonly nombre: string;
  readonly mime: string;
  readonly bytes: number;
  readonly subidoEn: string;
  readonly subidoPor: string | null;
  /** Solo en las nóminas (0128): «AAAA-MM», y su bruto y su neto si se saben. */
  readonly mes?: string;
  readonly brutoCentimos?: number | null;
  readonly netoCentimos?: number | null;
}

/**
 * Lo privado **llega o no llega**: sin `privada` ni `documentos`, quien mira no los ve
 * (un jefe de sala), y no se pinta ni el hueco.
 */
export interface LaFichaDelTrabajador {
  readonly laboral: FichaLaboral | null;
  readonly privada?: FichaPrivada | null;
  readonly documentos?: readonly DocumentoDeLaFicha[];
  /** Sus nóminas, de la más nueva a la más vieja (la 3 · 2). Como el contrato: llegan o no. */
  readonly nominas?: readonly DocumentoDeLaFicha[];
  readonly vacaciones: SaldoDeVacaciones | null;
  readonly veLoPrivado: boolean;
  readonly puedeRellenarla: boolean;
}

/** Un campo que Fogón ha leído del contrato, con la página donde lo vio. */
export interface CampoLeido<T> {
  readonly valor: T | null;
  readonly pagina: number | null;
}

export interface ElContratoLeido {
  readonly trabajador: string | null;
  readonly pareceDeOtro: boolean;
  readonly campos: {
    readonly incorporacion: CampoLeido<string>;
    readonly contrato: CampoLeido<TipoDeContrato>;
    readonly jornada: CampoLeido<Jornada>;
    readonly horasSemanales: CampoLeido<number>;
    readonly categoria: CampoLeido<string>;
    readonly convenio: CampoLeido<string>;
    readonly vacacionesAlAno: CampoLeido<number>;
    readonly vacacionesEn: CampoLeido<VacacionesEn>;
    readonly dni: CampoLeido<string>;
    readonly domicilio: CampoLeido<string>;
    readonly sueldoCentimos: CampoLeido<number>;
    readonly sueldoEs: CampoLeido<'bruto' | 'neto'>;
    readonly sueldoCada: CampoLeido<'mes' | 'ano'>;
    readonly pagas: CampoLeido<number>;
  };
  readonly queda: { readonly hoy: number; readonly mes: number; readonly delMes: number };
}

// ── Las nóminas (la Ampliación 3 · 2, 0153) ──────────────────────────────────

export interface PersonaParaLaNomina {
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  readonly categoria: string | null;
  readonly convenio: string | null;
}

export interface NominaLeida {
  readonly pagina: number;
  readonly trabajador: string | null;
  readonly dni: string | null;
  readonly mes: string | null;
  readonly brutoCentimos: number | null;
  readonly netoCentimos: number | null;
  readonly categoria: string | null;
  readonly convenio: string | null;
  readonly personaId: string | null;
  readonly coincide: 'dni' | 'nombre' | null;
}

export interface LasNominasLeidas {
  readonly nominas: readonly NominaLeida[];
  readonly personas: readonly PersonaParaLaNomina[];
  readonly queda: { readonly hoy: number; readonly mes: number; readonly delMes: number };
}

export interface NominaDelEquipo {
  readonly documentoId: string;
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  readonly brutoCentimos: number | null;
  readonly netoCentimos: number | null;
  readonly subidaEn: string;
  readonly mime: string;
}

/** Alguien a quien se le sube la nómina. Su puesto y su ficha, desde la 0204. */
export interface QuienLlevaNomina {
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  readonly rolNombre?: string;
  readonly sinFicha?: boolean;
}

export interface UnMesDeNominas {
  readonly mes: string;
  readonly nominas: readonly NominaDelEquipo[];
  readonly faltan: readonly QuienLlevaNomina[];
}

export interface LasNominasDelEquipo {
  readonly mesPropuesto: string;
  readonly meses: readonly UnMesDeNominas[];
  /** Todos a los que se les puede subir, uno mismo incluido (0204). La API de antes no lo dice. */
  readonly equipo?: readonly QuienLlevaNomina[];
  /** De esos, quién no lleva nómina. Sin esto, la API es la de antes y no hay «⋯». */
  readonly noLlevan?: readonly string[];
}

// ── Cómo se enseña cada cosa ─────────────────────────────────────────────────

/** «6 h 12 min». Lo compone el motor del dominio, que es su único dueño. */
/** Por qué no vino o llegó tarde, y quién lo dijo (repaso del 9-oct · 0081). */
export interface Justificacion {
  readonly motivo: string;
  readonly nota: string | null;
  readonly puestaPor: string | null;
  readonly puestaEn: string;
}

/** Una incidencia, como la devuelve la consulta de las incidencias. */
export interface UnaIncidencia {
  readonly id: string;
  readonly tipo: TipoDeIncidencia;
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  readonly fecha: string;
  readonly cuando: string;
  readonly entra: string | null;
  readonly sale: string | null;
  readonly minutosTarde: number | null;
  readonly fichoA: string | null;
  readonly metros: number | null;
  readonly fichajeId: string | null;
  readonly justificacion: Justificacion | null;
}

export interface LasIncidencias {
  readonly desde: string;
  readonly hasta: string;
  readonly margenDeRetraso: number;
  readonly incidencias: readonly UnaIncidencia[];
  readonly sinJustificar: number;
  readonly hayHorarioPublicado: boolean;
  readonly puedeJustificar: boolean;
}

export function comoSeLeenMinutos(minutos: number): string {
  return comoSeLeenLasHoras(minutos);
}

export function comoDinero(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—';
  return conSimbolo(centimos(Math.trunc(valor)));
}

/**
 * La hora de un instante, en la hora de quien mira.
 *
 * ── Y por qué esto sí puede leer el reloj del navegador ─────────────────────
 *
 * Porque no decide nada: solo pinta un instante que ya viene decidido por el
 * servidor. Lo que la regla 10 prohíbe es **calcular** con el reloj de aquí —a qué
 * jornada pertenece algo, si un turno ya empezó—, y eso se hace en el servidor y
 * llega hecho. Enseñar «entró a las 09:12» en la hora del aparato es lo correcto:
 * es la hora que ve la persona en su muñeca.
 */
export function comoSeLeeLaHora(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

/** «Nunca», «hace 4 min», «ayer». Para la última vez que se vio a alguien. */
export function ultimaVez(iso: string | null): string {
  if (iso === null) return 'Nunca ha entrado';

  const cuando = new Date(iso);
  const minutos = Math.trunc((Date.now() - cuando.getTime()) / 60_000);

  if (minutos < 1) return 'Ahora mismo';
  if (minutos < 60) return `Hace ${minutos} min`;

  const horas = Math.trunc(minutos / 60);
  if (horas < 24) return `Hace ${horas} ${horas === 1 ? 'hora' : 'horas'}`;

  const dias = Math.trunc(horas / 24);
  if (dias === 1) return 'Ayer';
  if (dias < 7) return `Hace ${dias} días`;
  return cuando.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

/** Por qué no había ubicación, en cristiano. */
export const POR_QUE_SIN_UBICACION: Readonly<Record<string, string>> = {
  la_nego: 'No dio permiso de ubicación',
  sin_senal: 'Sin señal de GPS',
  no_la_da_el_aparato: 'El aparato no sabe dar la ubicación',
  // I (0070): lo apuntó quien lleva el equipo, porque faltaba.
  a_mano: 'Apuntado a mano',
};

/** Cómo se dice a cuántos metros del local se fichó. */
export function comoSeLeeDonde(
  metros: number | null,
  enElLocal: boolean | null,
  sinUbicacion: string | null,
  aparato?: string | null,
): string {
  // En el aparato del local no se pide: está en el local (0068).
  if (sinUbicacion === 'aparato_del_local') {
    return aparato === null || aparato === undefined || aparato === 'el aparato del local'
      ? 'En el aparato del local'
      : `En «${aparato}», el aparato del local`;
  }
  if (sinUbicacion !== null) return POR_QUE_SIN_UBICACION[sinUbicacion] ?? 'Sin ubicación';
  if (metros === null) return 'El local no tiene su posición puesta';
  if (metros < 25) return 'En el local';
  if (enElLocal === true) return `A ${metros} m, dentro del radio`;
  return `A ${metros} m del local`;
}

// ── Las horas del mes (0204) ─────────────────────────────────────────────────

export interface HorasDeUnMes {
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  readonly rolNombre: string;
  readonly minutos: number;
  readonly sinCerrar: number;
  readonly horasSemanales: number | null;
  readonly diasDeVacaciones: number;
  readonly delContrato: number | null;
  readonly diferencia: number | null;
  readonly semanas: readonly {
    readonly desde: string;
    readonly hasta: string;
    readonly minutos: number;
  }[];
}

export interface LasHorasDelMes {
  readonly mes: string;
  readonly mesPropuesto: string;
  readonly hoy: string;
  readonly personas: readonly HorasDeUnMes[];
}
