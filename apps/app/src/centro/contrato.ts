import type {
  ComoEstaAhora,
  ComoEstaElPapel,
  LoQueSeCompara,
  PapelDelAppcc,
  PeriodoDelCentro,
  PeriodoParaComparar,
  UnaAtencion,
} from '@estook/dominio';
import { CLAVE_DE_MIS_CANALES, type CanalEnLista } from '../chat/contrato.ts';

/**
 * Lo que contesta la API del Centro de control (0230), tal como llega. La forma la manda
 * `servidor/aplicacion/consultas/centro-de-control.ts`; aquí se copia para no importar el servidor.
 */
export interface UnRestaurante {
  readonly id: string;
  readonly nombre: string;
  readonly area: string | null;
  readonly rol: string | null;
  readonly puesto: string | null;
  readonly ahora: ComoEstaAhora;
  /** Nulo si su puesto no ve las ventas de este restaurante. */
  readonly ventas: {
    readonly valor: number | null;
    readonly normal: number | null;
    readonly cambio: number | null;
    readonly sinAbrir: boolean;
  } | null;
  readonly genero: number | null;
  readonly personal: number | null;
  readonly objetivoDeGenero: number | null;
  readonly objetivoDePersonal: number | null;
  readonly ve: { readonly genero: boolean; readonly personal: boolean };
  readonly avisos: number;
  readonly atencion: readonly UnaAtencion[];
  readonly turnoDeHoy: { readonly entra: string; readonly sale: string } | null;
  readonly proximoTurno: { readonly dia: string; readonly entra: string } | null;
  /** Su plan (0232). Una API de antes no lo manda. */
  readonly plan?: string | null;
  readonly enGestion?: boolean;
  readonly totalesQueFaltan?: number;
  /** Si lleva el APPCC de este restaurante (0239). */
  readonly llevaElAppcc?: boolean;
}

export interface UnLocalConSuAppcc {
  readonly localId: string;
  readonly nombre: string;
  readonly como: 'al_dia' | 'problema' | 'tarde' | 'cerrado' | 'sin_preparar';
  readonly frase: string;
  readonly hechos: number;
  readonly de: number;
  readonly problema: {
    readonly titulo: string;
    readonly hora: string;
    readonly dia: string;
    readonly deHoy: boolean;
    readonly quien: string | null;
    readonly personaId: string | null;
    readonly pideMedir: boolean;
  } | null;
}

export interface AppccDeLosLocales {
  readonly cuando: 'hoy' | '30_dias';
  readonly hora: string;
  readonly locales: readonly UnLocalConSuAppcc[];
  readonly papeles: readonly {
    readonly localId: string;
    readonly nombre: string;
    readonly que: PapelDelAppcc;
    readonly persona: string | null;
    readonly estado: ComoEstaElPapel;
  }[];
}

export interface LaCifraDelGrupo {
  readonly valor: number;
  readonly objetivo: number | null;
}

export interface MisRestaurantes {
  readonly hoy: string;
  readonly hora: string;
  readonly periodo: PeriodoDelCentro;
  /** Con alguno en el plan de gestión, «hoy» es ayer para todos (0232). */
  readonly deAyer?: boolean;
  readonly conElDeAyer?: number;
  readonly grupo: {
    readonly ventas: { readonly valor: number; readonly cambio: number | null } | null;
    readonly genero: LaCifraDelGrupo | null;
    readonly personal: LaCifraDelGrupo | null;
    readonly de: 'esta_semana' | 'la_semana_pasada' | 'este_mes';
  };
  readonly restaurantes: readonly UnRestaurante[];
  readonly quienLleva: { readonly nombre: string; readonly correo: string } | null;
}

export interface UnoComparado {
  readonly id: string;
  readonly nombre: string;
  readonly valor: number | null;
  readonly suMedia: number | null;
  readonly cambio: number | null;
}

interface ElPrecioDeUno {
  readonly localId: string;
  readonly nombre: string;
  readonly precio: string;
}

export interface Comparacion {
  readonly sePuede: readonly LoQueSeCompara[];
  readonly que: LoQueSeCompara;
  readonly periodo: PeriodoParaComparar;
  readonly desde: string;
  readonly hasta: string;
  readonly laAnterior: boolean;
  readonly mediaDelGrupo: number | null;
  readonly restaurantes: readonly UnoComparado[];
  readonly quedaPorSumar: boolean;
  readonly mismoProducto: {
    readonly producto: string;
    readonly caro: ElPrecioDeUno;
    readonly barato: ElPrecioDeUno;
    readonly mismoProveedor: boolean;
    readonly diferencia: number;
  } | null;
}

export interface MisChats {
  readonly restaurantes: readonly {
    readonly localId: string;
    readonly restaurante: string;
    readonly canales: readonly CanalEnLista[];
  }[];
  readonly sinLeer: number;
}

/** Cuelga de la lista del chat: lo que la refresca a ella refresca también la de todos. */
export const CLAVE_DE_MIS_CHATS = [...CLAVE_DE_MIS_CANALES, 'de_todos'] as const;

/** Lo del Centro es de todos sus restaurantes: al entrar en uno y volver, no se tira. */
export function esDelCentro(clave: readonly unknown[]): boolean {
  return (
    clave[0] === 'mis_restaurantes' ||
    clave[0] === 'comparar_restaurantes' ||
    clave[1] === CLAVE_DE_MIS_CHATS[1]
  );
}
