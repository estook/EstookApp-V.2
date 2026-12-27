import type {
  CadaCuanto,
  DeQueEsElProblema,
  ElLimite,
  EstadoDelDia,
  FormaDelAppcc,
  LoQueHaceElLocal,
  LoQueSeGuarda,
  QueSeApunta,
  SitioDelEquipo,
  TareaDelAppcc,
} from '@estook/dominio';

/** Lo que contesta la API del APPCC (0236), como lo lee la app. */

export interface QuienLoHizo {
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly hora: string;
  readonly tarde: boolean;
  /** Apuntado en este móvil y todavía sin subir. */
  readonly porSubir?: boolean;
}

export interface EquipoDeFrio {
  readonly id: string;
  readonly nombre: string;
  readonly sitio: SitioDelEquipo;
  readonly guarda: readonly LoQueSeGuarda[];
  readonly limite: number;
  readonly motivo: string | null;
}

export interface ZonaDeLimpieza {
  readonly id: string;
  readonly nombre: string;
  readonly conQue: string | null;
  readonly cada: CadaCuanto;
  readonly diaDeLaSemana: number | null;
  readonly diaDelMes: number | null;
  readonly pasos: readonly string[];
  readonly personaId: string | null;
}

export type TareaDeHoy = TareaDelAppcc & {
  readonly hizo: QuienLoHizo | null;
  readonly bien: boolean;
};

export interface PedidoDeHoy {
  readonly clave: string;
  readonly albaranId: string | null;
  readonly proveedor: string;
  readonly estado: 'por_llegar' | 'por_revisar' | 'revisado' | 'sin_revisar' | 'no_hace_falta';
  readonly hora: string | null;
  readonly bien: boolean;
  readonly grados: number | null;
  readonly hizo: QuienLoHizo | null;
}

export interface PasoDelProblema {
  readonly que: 'causa' | 'comida' | 'medida' | 'para_manana' | 'resuelto';
  readonly texto: string;
  readonly grados: number | null;
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly hora: string;
  readonly dia: string;
}

export interface Problema {
  readonly id: string;
  readonly dia: string;
  readonly deQue: DeQueEsElProblema;
  readonly titulo: string;
  readonly equipoId: string | null;
  readonly albaranId: string | null;
  readonly grados: number | null;
  readonly limite: number | null;
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly hora: string;
  readonly abiertoEn: string;
  readonly pasos: readonly PasoDelProblema[];
  readonly resuelto: {
    readonly hora: string;
    readonly en: string;
    readonly minutos: number;
  } | null;
  readonly medirEn: { readonly hora: string; readonly en: string } | null;
  readonly fotos: readonly string[];
}

export interface AppccDeHoy {
  readonly listo: boolean;
  readonly puede: {
    readonly apunta: boolean;
    readonly lleva: boolean;
    readonly configura: boolean;
  };
  readonly plan: {
    readonly forma: FormaDelAppcc;
    readonly apuntaTemperaturas: boolean;
    readonly abreA: string | null;
    readonly cierraA: string | null;
    readonly zonaHoraria: string;
    readonly corte: string;
  } | null;
  readonly dia: string;
  readonly hora: string;
  readonly equipos: readonly EquipoDeFrio[];
  readonly zonas: readonly ZonaDeLimpieza[];
  readonly tareas: readonly TareaDeHoy[];
  readonly pedidos: readonly PedidoDeHoy[];
  readonly problemas: readonly Problema[];
  readonly ayer: readonly { readonly clave: string; readonly nombre: string }[];
  readonly noSeAbre: boolean;
  readonly cierre: QuienLoHizo | null;
}

export interface ProductoDeDentro {
  readonly id: string;
  readonly nombre: string;
  readonly cantidad: number;
  readonly unidadDeUso: string;
  readonly encaja: boolean;
  readonly centimos?: number | null;
}

export interface LaRevision {
  readonly albaranId: string;
  readonly proveedor: string;
  readonly hora: string;
  readonly hace: boolean;
  readonly mide: boolean;
  readonly limite: ElLimite | null;
  readonly delicados: readonly string[];
  readonly productos: readonly { readonly id: string; readonly nombre: string }[];
  readonly etiquetas: readonly string[];
  readonly hecha: boolean;
  readonly puedeDevolver: boolean;
}

export interface AppccDelMes {
  readonly hoy: string;
  readonly empezo: string;
  readonly dias: readonly { readonly dia: string; readonly estado: EstadoDelDia }[];
}

export interface RegistroDelDia {
  readonly id: string;
  readonly que: QueSeApunta;
  readonly equipoId: string | null;
  readonly bien: boolean;
  readonly grados: number | null;
  readonly limite: number | null;
  readonly nota: string | null;
  readonly corrige: string | null;
  readonly tarde: boolean;
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly hora: string;
  readonly de: string;
  readonly corregidoPor: string | null;
  readonly fotos: readonly string[];
}

export interface AppccDelDia {
  readonly dia: string;
  readonly estado: EstadoDelDia;
  readonly registros: readonly RegistroDelDia[];
  readonly problemas: readonly Problema[];
  readonly faltan: readonly string[];
}

export interface ParaConfigurar {
  readonly nombreDelLocal: string;
  readonly version: number | null;
  readonly propone: {
    readonly forma: FormaDelAppcc;
    readonly apuntaTemperaturas: boolean;
    readonly hace: readonly LoQueHaceElLocal[];
    readonly abreA: string | null;
    readonly cierraA: string | null;
    readonly noAbreLos: readonly number[];
    readonly equipos: readonly {
      readonly id: string | null;
      readonly nombre: string;
      readonly sitio: SitioDelEquipo;
      readonly guarda: readonly LoQueSeGuarda[];
      readonly limite: number | null;
      readonly motivo: string | null;
    }[];
    readonly zonas: readonly (Omit<ZonaDeLimpieza, 'id'> & { readonly id: string | null })[];
    readonly encargados: readonly {
      readonly personaId: string;
      readonly que: 'abrir' | 'cerrar' | 'genero';
    }[];
  };
  readonly admiteSinTemperaturas: string | null;
  readonly personas: readonly {
    readonly personaId: string;
    readonly nombre: string;
    readonly rol: string;
    readonly lleva: boolean;
  }[];
}
