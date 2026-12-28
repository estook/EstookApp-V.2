/** Lo que manda la API a Servicio › Jornadas (`las_jornadas`, 0240). */
import type { PeriodoDelServicio, UnTramoDelRitmo } from '@estook/dominio';

interface UnaComparada {
  readonly ahora: number | null;
  readonly antes: number | null;
}

export interface UnDiaDeLaJornada {
  readonly dia: string;
  readonly ventas: number | null;
  readonly normal: number | null;
  readonly porLlegar: boolean;
}

export interface LasJornadas {
  readonly periodo: PeriodoDelServicio;
  readonly desde: string;
  readonly hasta: string;
  readonly antesDesde: string;
  readonly hoy: string;
  readonly enCurso: boolean;
  readonly anteriorDel: string;
  readonly siguienteDel: string | null;
  readonly origen: 'tpv' | 'cierre' | 'nada';
  readonly cifras: {
    readonly ventas: UnaComparada;
    readonly personas: UnaComparada;
    readonly platos: UnaComparada;
    readonly ticketMedio: UnaComparada;
  };
  readonly ahoraMismo: {
    readonly hora: string;
    readonly desde: string | null;
    readonly mesas: number;
    readonly mesasDelLocal: number;
    readonly personas: number;
    readonly enCocina: number;
    readonly minutosDeCocina: number | null;
    readonly cerradaEn: string | null;
    readonly cerradaPor: string | null;
  } | null;
  readonly ritmo: readonly UnTramoDelRitmo[];
  readonly dias: readonly UnDiaDeLaJornada[];
  readonly cocina: {
    readonly conTiempo: number;
    readonly media: number | null;
    readonly normal: number | null;
    readonly tarde: number;
    readonly masLentos: readonly { readonly nombre: string; readonly minutos: number }[];
  };
  readonly incidencias: readonly {
    readonly cual: 'devueltos' | 'cambiados' | 'quitados' | 'anuladas';
    readonly cuantas: number;
    readonly loMas: string | null;
  }[];
  readonly loQueMasSale: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly uds: number;
    readonly foto: string | null;
  }[];
}
