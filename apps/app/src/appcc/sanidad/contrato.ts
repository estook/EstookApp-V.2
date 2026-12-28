import type {
  ComoEstaElPapel,
  ElPlanEscrito,
  EstadoDelDia,
  InstruccionDelAppcc,
  PapelDelAppcc,
  PasoDeLaRetirada,
  QueHayQueMirar,
  QuienAvisaDeLaRetirada,
  UnCambioDelPlan,
} from '@estook/dominio';
import type { AppccDeHoy } from '@estook/appcc';

/**
 * Lo que contesta la API del APPCC para Sanidad (0239), tal como llega. La forma la manda
 * `servidor/aplicacion/consultas/appcc-sanidad.ts`; aquí se copia para no importar el servidor.
 */

export interface UnPapel {
  readonly id: string;
  readonly que: PapelDelAppcc;
  readonly dePersonaId: string | null;
  readonly de: string | null;
  readonly fecha: string;
  readonly caducaEl: string | null;
  readonly detalle: string | null;
  readonly tipo: string | null;
  readonly personaId: string | null;
  readonly quien: string | null;
  /** Dura minutos: se vuelve a pedir al abrir Papeles. */
  readonly enlace: string | null;
}

export interface UnaPersona {
  readonly personaId: string;
  readonly nombre: string;
  readonly rol: string;
  readonly desde: string | null;
  readonly llevaElPlan: boolean;
  readonly estado: ComoEstaElPapel;
  readonly porLeer: readonly InstruccionDelAppcc[];
  readonly papeles: readonly UnPapel[];
}

export interface UnoDelLocal {
  readonly que: PapelDelAppcc;
  readonly estado: ComoEstaElPapel;
  readonly papeles: readonly UnPapel[];
}

export interface LosPapelesDelAppcc {
  readonly listo: boolean;
  readonly hoy: string;
  readonly puede: { readonly pone: boolean; readonly configura: boolean };
  readonly plan: {
    readonly version: number;
    readonly personaId: string | null;
    readonly quien: string | null;
    readonly dia: string;
    readonly hayQueRevisarlo: boolean;
  } | null;
  readonly delLocal: readonly UnoDelLocal[];
  readonly delEquipo: readonly UnaPersona[];
}

export interface PapelLeido {
  readonly que: PapelDelAppcc;
  readonly de: string | null;
  readonly fecha: string | null;
  readonly caducaEl: string | null;
  readonly detalle: string | null;
  readonly personaId: string | null;
  readonly persona: string | null;
}

export interface QuienHaLeido {
  readonly listo: boolean;
  readonly leido: readonly {
    readonly instruccion: InstruccionDelAppcc;
    readonly personas: readonly { readonly personaId: string; readonly quien: string | null }[];
  }[];
}

export interface ElPlanParaLeer {
  readonly version: number;
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly dia: string;
  readonly pasos: ElPlanEscrito;
  readonly cambios: readonly UnCambioDelPlan[];
  readonly sinPeligros: boolean;
  readonly pasaAHacer: readonly string[];
  readonly puedeAprobar: boolean;
}

export interface ElRepasoDelMes {
  readonly listo: boolean;
  readonly mes: string;
  readonly bien: boolean;
  readonly frase: string;
  readonly temperaturas: number | null;
  readonly limpieza: number | null;
  readonly genero: number | null;
  readonly cosas: readonly QueHayQueMirar[];
  readonly hecho: {
    readonly personaId: string | null;
    readonly quien: string | null;
    readonly dia: string;
  } | null;
  readonly sePuede: boolean;
}

export interface UnLote {
  readonly id: string;
  readonly productoId: string;
  readonly producto: string;
  readonly codigo: string | null;
  readonly unidad: string;
  readonly recibidoEl: string;
  readonly queda: number | null;
  readonly proveedor: string | null;
}

export interface UnPlatoDelLote {
  readonly platoId: string | null;
  readonly nombre: string;
  readonly servidos: number | null;
  readonly agotado: boolean;
}

export interface ElLoteEntero {
  readonly lotes: readonly UnLote[];
  readonly producto: string;
  readonly codigo: string | null;
  readonly unidad: string;
  readonly proveedor: string | null;
  readonly albaran: string | null;
  readonly llegada: {
    readonly dia: string;
    readonly hora: string | null;
    readonly grados: number | null;
    readonly cantidad: number | null;
  };
  readonly queda: number | null;
  readonly hecho: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly dia: string;
    readonly cantidad: string | null;
    readonly codigo: string;
    readonly vale: boolean;
  }[];
  readonly platos: readonly UnPlatoDelLote[];
  readonly servidos: number | null;
  readonly desde: string | null;
  readonly hasta: string | null;
  readonly sinVentas: boolean;
  readonly retirada: string | null;
}

export interface LaRetirada {
  readonly id: string;
  readonly dia: string;
  readonly nombre: string;
  readonly codigo: string | null;
  readonly proveedor: string | null;
  readonly aviso: QuienAvisaDeLaRetirada;
  readonly lotes: readonly string[];
  readonly contenido: {
    readonly queda: number | null;
    readonly unidad: string;
    readonly hecho: readonly string[];
    readonly platos: readonly {
      readonly platoId: string | null;
      readonly nombre: string;
      readonly servidos: number | null;
    }[];
    readonly desde: string | null;
    readonly hasta: string | null;
  };
  readonly quien: string | null;
  readonly hora: string;
  readonly pasos: readonly {
    readonly paso: PasoDeLaRetirada;
    readonly como: 'hecho' | 'no_hace_falta' | 'devuelto' | 'destruido';
    readonly texto: string | null;
  }[];
  readonly puede: {
    readonly agotar: boolean;
    readonly devolver: boolean;
    readonly tirar: boolean;
  };
  readonly sinVentas: boolean;
  readonly avisoParaSanidad: string;
}

export type ApartadoParaSanidad =
  | 'plan'
  | 'peligros'
  | 'temperaturas'
  | 'limpieza'
  | 'genero'
  | 'problemas'
  | 'alergenos'
  | 'trazabilidad'
  | 'formacion'
  | 'residuos';

export interface FilaParaSanidad {
  readonly dia: string | null;
  readonly cuando: string | null;
  readonly hora: string | null;
  readonly titulo: string;
  readonly debajo: string | null;
  readonly dato: string | null;
  readonly como: 'bien' | 'tarde' | 'mal' | 'falta' | null;
  readonly estado: string | null;
  readonly quien: string | null;
  readonly partes: readonly { readonly que: string; readonly texto: string }[];
  readonly enlace: string | null;
}

export interface BloqueParaSanidad {
  readonly titulo: string;
  readonly debajo: string | null;
  readonly grafica: {
    readonly limite: number;
    readonly puntos: readonly { readonly dia: string; readonly grados: number }[];
  } | null;
  readonly filas: readonly FilaParaSanidad[];
  readonly vacio: string;
}

export interface LoParaSanidad {
  readonly nombreDelLocal: string;
  readonly direccion: string | null;
  readonly quien: string;
  readonly dia: string;
  readonly hora: string;
  readonly empezo: string;
  readonly apartados: readonly {
    readonly clave: ApartadoParaSanidad;
    readonly nombre: string;
    readonly resumen: string;
  }[];
  readonly apartado: {
    readonly clave: ApartadoParaSanidad;
    readonly nombre: string;
    readonly bloques: readonly BloqueParaSanidad[];
  } | null;
}

export interface AppccEnElPanel {
  readonly hoy: AppccDeHoy;
  readonly semana: readonly { readonly dia: string; readonly estado: EstadoDelDia }[];
  readonly papeles: { readonly faltan: number; readonly caducan: number } | null;
}
