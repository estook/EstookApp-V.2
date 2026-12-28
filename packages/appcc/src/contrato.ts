import type {
  CadaCuanto,
  DeQueEsElProblema,
  ElLimite,
  EstadoDelDia,
  FormaDelAppcc,
  LoQueHaceElLocal,
  LoQueSeGuarda,
  ProcesoDelAppcc,
  QueSeApunta,
  QueSeHaceConElAceite,
  SitioDelEquipo,
  TareaDelAppcc,
  TipoDeEtiqueta,
  InstruccionDelAppcc,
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

/** El problema del que se habla ahora, para sus pantallas. */
export interface ElProblemaDeAhora {
  readonly id: string;
  readonly deQue: DeQueEsElProblema;
  /** «Mesa fría», o lo que sea que está mal. */
  readonly nombre: string;
  readonly hora: string | null;
  readonly grados: number | null;
  readonly limite: number | null;
  readonly equipoId: string | null;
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
  /** Lo de la cocina (0238). Nulo si no le toca, o si la API o la base aún no lo tienen. */
  readonly cocina?: LaCocinaDeHoy | null;
  /** Las instrucciones que le falta leer, y lo que se está retirando (0239). Una API de antes no lo manda. */
  readonly porLeer?: readonly InstruccionDelAppcc[];
  readonly retiradas?: readonly { readonly id: string; readonly nombre: string }[];
}

export interface UnaFreidora {
  readonly id: string;
  readonly nombre: string;
  /** El día que se cambió el aceite, si se ha apuntado alguna vez. */
  readonly cambiadoEl: string | null;
}

export interface LaCocinaDeHoy {
  readonly hace: readonly string[];
  readonly freidoras: readonly UnaFreidora[];
  readonly procesos: readonly UnProceso[];
  readonly etiquetas: readonly UnaEtiqueta[];
}

export interface UnProceso {
  readonly id: string;
  readonly dia: string;
  readonly que: ProcesoDelAppcc;
  readonly nombre: string;
  readonly limite: number | null;
  readonly elaboracionId: string | null;
  readonly platoId: string | null;
  readonly productoId: string | null;
  readonly loteId: string | null;
  readonly donde: string | null;
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly hora: string;
  readonly empezoEn: string;
  readonly hasta: string;
  readonly fin: {
    readonly como: 'bien' | 'mal' | 'quitado';
    readonly grados: number | null;
    readonly personaId: string | null;
    readonly quien: string | null;
    readonly hora: string;
    readonly minutos: number;
  } | null;
  readonly porSubir?: boolean;
}

export interface UnaEtiqueta {
  readonly id: string;
  readonly dia: string;
  readonly tipo: TipoDeEtiqueta;
  readonly nombre: string;
  readonly codigo: string;
  readonly cantidad: string | null;
  readonly alergenos: readonly string[];
  readonly limite: number | null;
  readonly llegoEl: string | null;
  readonly hechoEn: string;
  readonly hora: string;
  readonly caducaEn: string;
  readonly caducaEl: string;
  readonly conHora: boolean;
  readonly pegatinas: number;
  readonly personaId: string | null;
  readonly quien: string | null;
  readonly porSubir?: boolean;
}

// ── Lo que se puede enfriar o etiquetar ──────────────────────────────────────

export interface UnaElaboracion {
  readonly clave: string;
  readonly elaboracionId: string | null;
  readonly platoId: string | null;
  readonly nombre: string;
  readonly alergenos: readonly string[];
  readonly conHuevoCrudo: boolean;
  /** «Se hace los domingos», «Ayer, a las 12:20». Nulo si nunca se ha apuntado. */
  readonly cuando: string | null;
  readonly tocaHoy: boolean;
  /** Lo que se puso la última vez: se propone lo mismo. */
  readonly ultima: {
    readonly dias: number | null;
    readonly conHuevoCrudo: boolean;
    readonly cantidad: string | null;
    readonly pegatinas: number;
  } | null;
}

export interface UnProductoDeLaCocina {
  readonly id: string;
  readonly nombre: string;
  readonly alergenos: readonly string[];
  readonly mesesCongelado: number;
  readonly lotes: readonly {
    readonly id: string;
    readonly codigo: string | null;
    readonly llegoEl: string;
    readonly caducaEl: string | null;
    readonly congelado: boolean;
  }[];
  readonly diasAbierto: number | null;
}

export interface PorDondeSale {
  readonly id: string;
  readonly nombre: string;
  readonly deQue: 'pegatinas' | 'tickets';
}

export interface LoDeLaCocina {
  readonly dia: string;
  readonly nombreDelLocal: string;
  readonly elaboraciones: readonly UnaElaboracion[];
  readonly productos: readonly UnProductoDeLaCocina[];
  readonly impresora: PorDondeSale | null;
  readonly codigosDeHoy: readonly { readonly codigo: string; readonly nombre: string }[];
  readonly puedeAlmacen: boolean;
}

// ── Los alérgenos ────────────────────────────────────────────────────────────

export interface PlatoConSusAlergenos {
  readonly id: string;
  readonly nombre: string;
  readonly seccion: string | null;
  readonly alergenos: readonly string[];
  readonly trazas: readonly string[];
  /** Cuántos productos lleva su ficha. */
  readonly lleva: number;
  readonly revisado: {
    readonly personaId: string | null;
    readonly quien: string | null;
    readonly en: string;
  } | null;
  /** Por qué hay que volver a mirarlo. Vacío si está al día. */
  readonly cambios: readonly string[];
}

export interface LosAlergenosDelLocal {
  readonly listo: boolean;
  readonly puedeRevisar: boolean;
  readonly platos: readonly PlatoConSusAlergenos[];
  readonly ultima: {
    readonly personaId: string | null;
    readonly quien: string | null;
    readonly dia: string;
    readonly hora: string;
  } | null;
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
  readonly aceite?: QueSeHaceConElAceite | null;
  readonly polares?: number | null;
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
  readonly procesos?: readonly UnProceso[];
  readonly etiquetas?: readonly UnaEtiqueta[];
}

export type QueSeEncarga = 'abrir' | 'cerrar' | 'genero' | 'cocina';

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
      readonly que: QueSeEncarga;
    }[];
    readonly freidoras?: readonly { readonly id: string | null; readonly nombre: string }[];
  };
  /** Si el local ya tiene lo de la cocina (0238). */
  readonly cocina?: boolean;
  /** Cuántos platos hay en la carta. */
  readonly platos?: number;
  /** Las tablets que ya enseñan el APPCC. */
  readonly tablets?: readonly { readonly id: string; readonly nombre: string }[];
  readonly admiteSinTemperaturas: string | null;
  readonly personas: readonly {
    readonly personaId: string;
    readonly nombre: string;
    readonly rol: string;
    readonly lleva: boolean;
  }[];
}

// ── La tablet de cocina ──────────────────────────────────────────────────────

export interface PersonaDeLaTablet {
  readonly personaId: string;
  readonly nombre: string;
  readonly rol: string;
  readonly foto: string | null;
  /** Ha fichado hoy: sale lo primero. */
  readonly fichado: boolean;
  /** Puede dar por resuelto un problema y cerrar el día. */
  readonly lleva: boolean;
}

export interface LoDeLaTablet {
  readonly aparato: { readonly nombre: string; readonly local: string };
  readonly personas: readonly PersonaDeLaTablet[];
  readonly hoy: AppccDeHoy;
}
