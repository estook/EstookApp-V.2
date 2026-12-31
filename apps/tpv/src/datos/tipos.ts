import type { LoCobradoDeLaMesa } from '../caja/tipos.ts';
/**
 * Lo que contesta la API a la sala (`servidor/aplicacion/consultas/sala.ts`), tal cual.
 * Si allí cambia algo, aquí también: la prueba de pantalla lo dice antes que nadie.
 */

import type {
  FormaEnLaPuerta,
  MotivoDeNoEntregar,
  CaminoAlCentro,
  CategoriaFiscal,
  LosTiposDelLocal,
  LoConsumido,
  CaminoDeLaBotonera,
  ColorDeLaBotonera,
  IconoDeLaSeccion,
  ColorDelTiempo,
  ComoVaLaMesa,
  ElRetrasoDeLaMesa,
  HorarioDeLaSemana,
  LoQueSabeLaMesa,
  LosMinutosDeLasMesas,
  CosaDeLaSala,
  FormaDeMesa,
  PaseDeLaBotonera,
  PaseEnMarcha,
  QuienLoPrepara,
  SistemaDelAparato,
  UnidadDeUso,
  PorQueNoSePide,
  PuertaDeLaTienda,
} from '@estook/dominio';

export type LoSiguiente =
  | { readonly que: 'pedir' }
  | { readonly que: 'mandar' }
  | { readonly que: 'marchar'; readonly pase: number }
  | { readonly que: 'cobrar' };

/**
 * Libre, o cómo va (0163). Lo que diga una API de antes se pasa a esto al leer el plano
 * (`elPlanoDeHoy`).
 */
export type EstadoDeLaMesa = 'libre' | ComoVaLaMesa;

export interface CuentaEnElPlano {
  readonly cuentaId: string;
  readonly titulo: string;
  /** La venta rápida, por su número del día y su nombre (0260). Una API de antes no los dice. */
  readonly numero?: number | null;
  readonly nombre?: string | null;
  /** La jornada de una venta rápida que se quedó sin cerrar otro día (0260): «2026-12-24». */
  readonly deOtroDia?: string | null;
  readonly tipo: string;
  readonly personas: number | null;
  readonly camarero: string | null;
  readonly camareroId: string | null;
  readonly iniciales: string | null;
  readonly esMia: boolean;
  readonly minutos: number;
  readonly totalCentimos: number;
  /**
   * **Lo pagado y lo que queda** (0167): la mesa que paga y sigue abierta. El plano enseña lo que
   * queda, y «Pagada» en dorado. Una API de antes no lo dice.
   */
  readonly pagadoCentimos?: number;
  readonly pendienteCentimos?: number;
  readonly pagada?: boolean;
  readonly porPases: boolean;
  readonly notaParaCocina: string | null;
  /** Lo de llevar programado (0121): para cuándo. Una API de antes no lo dice. */
  readonly paraLas?: string | null;
  /** «Tienen prisa», y si la cocina llama al camarero (0116). */
  readonly conPrisa: boolean;
  readonly cocinaLlamaEn: string | null;
  /** La alergia de la mesa (0117). Una API de antes no la dice. */
  readonly alergias?: readonly string[];
  /** El cliente de su reserva (5 · 3): con él, la alergia se puede guardar en su ficha. */
  readonly cliente?: string | null;
  readonly loSiguiente: LoSiguiente;
  /** Su camarero ha fichado la salida: «Ana ha fichado la salida» (Anexo 11.8). */
  readonly suCamareroSeHaIdo: boolean;
  /**
   * **Cómo va** (0163), también sin mesa; los minutos de lo que dice, el color de la cocina y si
   * pidió algo de cocina. **Una API de antes no lo dice todo**: la web se publica al fusionar y la API
   * se despliega después, y entretanto el plano se pinta con lo que llega (`elPlanoDeHoy`).
   */
  readonly comoVa?: ComoVaLaMesa;
  readonly minutosEnElEstado?: number | null;
  readonly colorDelTiempo?: ColorDelTiempo | null;
  readonly conComida?: boolean;
  /** Los pases en marcha con sus platos: «P1 · 2/3», o «M/P · 5/8» (0163). */
  readonly enMarcha?: readonly PaseEnMarcha[];
  /** El pase que acaba de salir mientras el siguiente espera: «P1 listo» (0163). */
  readonly paseListo?: number | null;
  /** En rojo (0163, 0167, 0169). Con una API de antes, sin saber por qué. */
  readonly retraso?: boolean;
  /**
   * **Por qué está en rojo y desde cuándo** (0169): sin pedir, sin mandar, la cocina, una bebida,
   * marchar o la cuenta pedida. Nulo si va bien; una API de antes no lo dice.
   */
  readonly retrasoPor?: ElRetrasoDeLaMesa | null;
  /** Han pedido la cuenta de verdad (0169), no el «Cobro» que salta solo. Una API de antes no lo dice. */
  readonly pidieronLaCuenta?: boolean;
  /** La cocina acaba de sacar algo: la campanita (0163). */
  readonly campana?: boolean;
  /** **Algo suyo va de camino a la cocina** (0215): lo pone el aparato, no la API. */
  readonly enviando?: boolean;
  /** El efectivo que espera en la caja (0145). Una API de antes no lo dice. */
  readonly pendientes?: readonly CobroPendienteEnLaMesa[];
  /**
   * **Han pedido la cuenta y no está pagada** (0171), esté como esté la mesa: «Cuenta pedida» con el
   * segundo sin marchar. Una API de antes no lo dice.
   */
  readonly cuentaPedida?: boolean;
  /**
   * **Lo que se sabe, con sus horas** (0171): con esto el aparato vuelve a contar la mesa cada segundo
   * (`laMesaAhora`). Una API de antes no lo dice: entonces se suman los minutos pasados desde la lectura.
   */
  readonly sabe?: LoQueSabeLaMesa;
}

/** Un cobro en efectivo que dejó un camarero para la caja (0145). */
export interface CobroPendienteEnLaMesa {
  readonly id: string;
  readonly que: 'toda' | 'platos' | 'parte' | 'importe';
  readonly lineas: readonly string[];
  readonly parte: number | null;
  readonly de: number | null;
  /** Lo que cubre entero, y lo que se cobra en efectivo en la caja. */
  readonly importe: number;
  readonly enEfectivo: number;
  /** Lo cobrado ya en la mesa con tarjeta, Bizum o cheque. */
  readonly yaPagado: readonly {
    readonly forma: 'tarjeta' | 'bizum' | 'cheque';
    readonly importe: number;
  }[];
  /** Quién lo dejó: «Ricardo»; y si es quien mira (0260). Una API de antes no dice lo segundo. */
  readonly por: string;
  readonly esMio?: boolean;
  readonly desde: string;
  /** **El descuento** puesto al dejarlo (0173): la caja cobra con él. Nada sin descuento. */
  readonly descuento?: { readonly centimos: number; readonly como: string };
  /** **Con cuánto paga** (0260), si lo dijo el camarero, y lo que deja del cambio. */
  readonly entregado?: number;
  readonly propina?: number;
  /**
   * **Dejado sin internet** a través de la caja (M20C · 2, 0157): lo que sale en el justificante, y si
   * con él la cuenta queda pagada. Solo lo trae la caja de centro.
   */
  readonly sinInternet?: {
    readonly lineas: readonly {
      readonly cantidad: number;
      readonly nombre: string;
      readonly importeCentimos: number;
    }[];
    readonly liberada: boolean;
    readonly camarero: string | null;
    /** Lo consumido en la mesa (0220), si las líneas no dicen platos. */
    readonly consumido?: LoConsumido;
  };
}

/** Una mesa como se dibujó en el TPV (T2): su forma, su sitio, su tamaño y su giro. */
export interface MesaDibujada {
  readonly id: string;
  readonly nombre: string;
  readonly plazas: number;
  readonly forma: FormaDeMesa;
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly fondo: number;
  /** Estirada a mano: «Volver al tamaño de sus plazas» lo quita. */
  readonly estirada: boolean;
  readonly giro: number;
  /** Si sale en la web de reservas (5 · 2). Una API de antes no lo dice: sí. */
  readonly porInternet?: boolean;
}

/** Lo que hay en la sala y no se abre: la barra, una pared, una planta… */
export interface CosaDibujada {
  readonly id: string;
  readonly tipo: CosaDeLaSala;
  readonly texto: string | null;
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly fondo: number;
  readonly giro: number;
}

export interface MesaDelPlano extends MesaDibujada {
  readonly estado: EstadoDeLaMesa;
  readonly cuenta: CuentaEnElPlano | null;
}

export interface ElPlano {
  readonly zonas: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly orden: number;
    readonly mesas: readonly MesaDelPlano[];
    readonly cosas: readonly CosaDibujada[];
  }[];
  /** El lápiz de arriba del plano: quien puede dibujar la sala, y solo en la caja (0115). */
  readonly puedeDibujar: boolean;
  readonly sinMesa: readonly CuentaEnElPlano[];
  readonly tocaMarchar: readonly {
    readonly cuentaId: string;
    readonly titulo: string;
    readonly pase: number;
    readonly salioEl: number;
    /** Hace cuántos minutos salió entero el pase de antes (0162). Una API de antes no lo dice. */
    readonly haceMin?: number;
  }[];
  readonly camareros: readonly { readonly id: string; readonly nombre: string }[];
  /** Si la sala marca lo servido (0132): el botón «Servido». Una API de antes no lo dice. */
  readonly marcanServido?: boolean;
  /**
   * A los cuántos minutos abierta va la mesa a «A revisar» (0170). Una API de antes no lo dice: los
   * de fábrica (2 h 30).
   */
  readonly minutosParaRevisar?: number;
  /** La hora del servidor al leer (0171). Una API de antes no la dice. */
  readonly leidoEn?: string;
  /** Los minutos del local para volver a contar cada mesa (0171). Una API de antes no los dice. */
  readonly minutosDeLasMesas?: LosMinutosDeLasMesas;
}

export type EstadoDelPlato =
  'sin_mandar' | 'en_espera' | 'en_marcha' | 'salio' | 'en_la_barra' | 'quitado';

export interface PlatoDeLaCuenta {
  readonly id: string;
  readonly platoId: string | null;
  readonly menuId: string | null;
  readonly parteDe: string | null;
  readonly nombre: string;
  readonly cantidad: number;
  readonly precioCentimos: number;
  readonly destino: 'cocina' | 'barra' | 'ninguno';
  readonly pase: number | null;
  readonly nota: string | null;
  readonly estado: EstadoDelPlato;
  readonly salioEn: string | null;
  readonly motivoDeQuitar: string | null;
  readonly vuelve: string | null;
  /** Lo elegido (T3 · 2): «Patatas», «Doble de queso». Una API de antes no lo dice. */
  readonly opciones?: readonly string[];
  readonly pesoGramos?: number | null;
  /** Lo que lleva, congelado al pedir (0117). Una API de antes no lo dice. */
  readonly alergenos?: readonly string[];
  /** Lo marcó servido la sala (0132). Una API de antes no lo dice. */
  readonly servidoEnSala?: boolean;
  /** El plato nuevo de un cambio: lo de antes, «1 Croquetas» (0132). */
  readonly cambioDe?: string | null;
  /** Cuándo se mandó (0148): lo mandado a la vez es una ronda. Una API de antes no lo dice. */
  readonly mandadaEn?: string | null;
  /**
   * Lo que es para Hacienda (0185, 1 · 2); nulo, la línea de un menú. Una API de antes no lo dice:
   * entonces, lo que propone su nombre.
   */
  readonly paraHacienda?: CategoriaFiscal | null;
  /** Su precio de carta, para repartir un menú para llevar. Una API de antes no lo dice. */
  readonly precioDeCartaCentimos?: number | null;
  /** Quitado o cambiado: cuántas estaban hechas (0199, 27). Una API de antes no lo dice. */
  readonly hechas?: number | null;
}

export interface LaMesa {
  readonly cuentaId: string;
  readonly titulo: string;
  readonly tipo: string;
  readonly mesaId: string | null;
  readonly personas: number | null;
  readonly camarero: string | null;
  readonly porPases: boolean;
  readonly notaParaCocina: string | null;
  /** Lo de llevar programado (0121): para cuándo. Una API de antes no lo dice. */
  readonly paraLas?: string | null;
  readonly conPrisa: boolean;
  readonly cocinaLlamaEn: string | null;
  /** La alergia de la mesa (0117). Una API de antes no la dice. */
  readonly alergias?: readonly string[];
  readonly abierta: boolean;
  readonly minutos: number;
  /** Cuándo se sentaron y la hora del servidor al leer (0171). Una API de antes no los dice. */
  readonly abiertaEn?: string;
  readonly leidoEn?: string;
  readonly totalCentimos: number;
  readonly platos: readonly PlatoDeLaCuenta[];
  readonly pases: readonly {
    readonly numero: number;
    readonly marchadoEn: string | null;
    readonly haSalido: boolean;
  }[];
  readonly loSiguiente: LoSiguiente;
  /** Qué puede marcar servido la sala aquí (0132). Una API de antes no lo dice. */
  readonly marcanServido?: { readonly cocina: boolean; readonly barra: boolean };
  /** Lo ya cobrado (0144). Una API de antes no lo dice. */
  readonly cobrado?: LoCobradoDeLaMesa;
  /** Los tipos del local (0185, 1 · 2): el IVA de cada línea. Una API de antes no los dice. */
  readonly iva?: LosTiposDelLocal | null;
}

export interface PlatoDeLaSala {
  readonly id: string;
  readonly nombre: string;
  readonly precioCentimos: number;
  readonly miniatura: string | null;
  /** La grande, para la cabecera del plato (0199, 27). Una API de antes no la dice. */
  readonly foto?: string | null;
  readonly agotado: boolean;
  readonly alergenos: readonly string[];
  /** Lo que vale en su botón: lo suyo, o lo de su página (T3, Anexo 11.11). */
  readonly quienLoPrepara: QuienLoPrepara;
  readonly pase: PaseDeLaBotonera;
  readonly color: ColorDeLaBotonera | null;
  /** Lo que se pregunta al pedirlo (T3 · 2). Una API de antes no lo dice. */
  readonly grupos?: readonly GrupoParaPedir[];
  /** Se vende a peso: su precio es el del kilo. */
  readonly aPeso?: boolean;
  /** Lo que es para Hacienda (0185, 1 · 2). Una API de antes no lo dice. */
  readonly paraHacienda?: CategoriaFiscal;
}

export interface GrupoParaPedir {
  readonly id: string;
  readonly nombre: string;
  readonly minimo: number;
  readonly maximo: number;
  readonly opciones: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly precioCentimos: number;
    /** Los alérgenos de lo que añade (0117). Una API de antes no lo dice. */
    readonly alergenos?: readonly string[];
  }[];
}

/** Una sección de la botonera; sin montar, una sección de la carta (T3). */
export interface PaginaDeLaSala {
  readonly id: string;
  readonly nombre: string;
  /** Como se ve (R3, 0133): lo del local, o lo que propone su nombre. */
  readonly color: ColorDeLaBotonera | null;
  /** Una API de antes no lo dice: entonces, el que propone su nombre. */
  readonly icono?: IconoDeLaSeccion;
  /** Lo que se le propuso al crearla (T3). Desde el 28-oct no marca nada: el pase lo elige el camarero. */
  readonly pase: PaseDeLaBotonera;
  /** «Pan y agua» o «Cafés» (0112): no es la que se abre sola al sentarse. */
  readonly deSiempre?: 'pan' | 'cafes' | null;
  readonly platos: readonly PlatoDeLaSala[];
}

export interface SeccionDelMenuDeLaSala {
  readonly id: string;
  readonly nombre: string;
  readonly esPostre: boolean;
  readonly esBebida: boolean;
  readonly pase: number | null;
  readonly platos: readonly {
    readonly platoId: string;
    readonly nombre: string;
    readonly suplementoCentimos: number;
    readonly agotado: boolean;
    /** Lo que lleva (0117). Una API de antes no lo dice. */
    readonly alergenos?: readonly string[];
    /** Lo que es para Hacienda y su precio de carta (0185, 1 · 2). Una API de antes no lo dice. */
    readonly paraHacienda?: CategoriaFiscal;
    readonly precioDeCartaCentimos?: number | null;
  }[];
}

export interface MenuDeLaSala {
  readonly id: string;
  readonly nombre: string;
  readonly precioCentimos: number;
  readonly entraPan: boolean;
  readonly entraCafe: boolean;
  readonly secciones: readonly SeccionDelMenuDeLaSala[];
}

export interface LaCartaDeLaSala {
  readonly hoy: string;
  /** Si la botonera está montada; sin montar, una página por sección de la carta. */
  readonly montada: boolean;
  readonly paginas: readonly PaginaDeLaSala[];
  /** Lo que la casa recomienda, sin lo agotado (0120); vacío si no recomienda nada (0133). */
  readonly recomendados: readonly PlatoDeLaSala[];
  readonly menus: readonly MenuDeLaSala[];
  /** Los tipos del local (0185, 1 · 2). Una API de antes no los dice. */
  readonly iva?: LosTiposDelLocal | null;
  /** Los cafés, las copas y los licores (0185, 5.4), por su id. Una API de antes no los dice. */
  readonly alFinal?: readonly string[];
  /** Si la API entiende a cuánto se vendió sin internet (0197). Una de antes no lo dice. */
  readonly subeLoVendido?: boolean;
}

// ── T3 · La botonera (0111): Ajustes del TPV › Productos (`consultas/botonera.ts`) ──

export interface PlatoParaLaBotonera {
  readonly id: string;
  readonly nombre: string;
  readonly precioCentimos: number | null;
  readonly miniatura: string | null;
  readonly agotado: boolean;
}

export interface BotonDeLaBotonera extends PlatoParaLaBotonera {
  readonly botonId: string;
  readonly platoId: string;
  readonly color: ColorDeLaBotonera | null;
  /** Nulos: los de su página. */
  readonly quienLoPrepara: QuienLoPrepara | null;
  readonly pase: PaseDeLaBotonera | null;
  /** Su plato es de los recomendados (0120): lo mismo que marca la Carta. */
  readonly recomendado: boolean;
  /** Los grupos de opciones de su plato (T3 · 2). Una API de antes no lo dice. */
  readonly grupoIds?: readonly string[];
  readonly aPeso?: boolean;
  /** Es una copa (0199, parte 2): su hoja es la de las copas. Una API de antes no lo dice. */
  readonly esCopa?: boolean;
}

/** `la_copa`: su botella, su dosis y sus refrescos, los del almacén con los suyos marcados. */
export interface LaCopa {
  readonly botella: string | null;
  readonly dosisMl: number | null;
  readonly dosisDeLaCasaMl: number;
  readonly puedeCambiarLaDosis: boolean;
  readonly grupoId: string | null;
  readonly refrescos: readonly {
    readonly productoId: string;
    readonly nombre: string;
    readonly puesto: boolean;
    readonly suma: number;
  }[];
  readonly sinRefresco: readonly { readonly nombre: string; readonly puesto: boolean }[];
  /** Las otras copas que usan estos mismos refrescos. */
  readonly tambienEn: readonly string[];
}

// ── T3 · 2 · Las opciones (0113): `los_grupos_de_opciones` ──

export interface GrupoParaMontar {
  readonly id: string;
  readonly nombre: string;
  readonly minimo: number;
  readonly maximo: number;
  readonly opciones: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly precioCentimos: number;
    readonly anade: {
      readonly productoId: string;
      readonly nombre: string;
      readonly cantidad: number;
      readonly unidad: UnidadDeUso;
    } | null;
    readonly quita: { readonly productoId: string; readonly nombre: string } | null;
  }[];
  readonly platos: readonly { readonly id: string; readonly nombre: string }[];
}

export interface ProductoParaLasOpciones {
  readonly id: string;
  readonly nombre: string;
  readonly unidades: readonly UnidadDeUso[];
}

export interface LosGruposDeOpciones {
  readonly grupos: readonly GrupoParaMontar[];
  readonly productos: readonly ProductoParaLasOpciones[];
}

export interface PaginaDeLaBotonera {
  readonly id: string;
  readonly nombre: string;
  readonly color: ColorDeLaBotonera | null;
  /** Una API de antes no lo dice: entonces, el que propone su nombre. */
  readonly icono?: IconoDeLaSeccion;
  readonly quienLoPrepara: QuienLoPrepara;
  readonly pase: PaseDeLaBotonera;
  readonly deLaSeccion: string | null;
  /** «Pan y agua» o «Cafés» (0112). */
  readonly deSiempre: 'pan' | 'cafes' | null;
  readonly botones: readonly BotonDeLaBotonera[];
}

export interface LaBotonera {
  readonly camino: CaminoDeLaBotonera | null;
  readonly entraSolo: boolean;
  readonly paginas: readonly PaginaDeLaBotonera[];
  readonly nuevosEnLaCarta: readonly (PlatoParaLaBotonera & { readonly seccion: string | null })[];
  readonly carta: readonly {
    readonly id: string | null;
    readonly nombre: string;
    readonly platos: readonly PlatoParaLaBotonera[];
  }[];
  readonly puedeCrearProductos: boolean;
}

// ── T1 · La puerta (0107): el aparato y quién lo usa (`comandos/aparatos.ts`) ──

export type FuncionDelAparato =
  'caja' | 'comandero' | 'cocina' | 'barra' | 'reparto' | 'fichar' | 'appcc';

export interface AjustesDelBloqueo {
  readonly minutos: number;
  readonly alCobrar: boolean;
  readonly personalMinutos: number;
  readonly soloEntraQuienFicha: boolean;
}

/** Lo que dice el latido: el aparato, su local, el bloqueo y quién está fichado. */
export interface ElAparatoPorDentro {
  readonly terminalId: string;
  readonly nombre: string;
  readonly funcion: FuncionDelAparato;
  readonly esPersonal: boolean;
  readonly dueno: { readonly id: string; readonly nombre: string } | null;
  readonly cajon: string | null;
  readonly local: { readonly id: string; readonly nombre: string };
  readonly bloqueo: AjustesDelBloqueo;
  /**
   * **Cómo sale la cocina al abrir una mesa** (la Ampliación, 0153): preguntar, o siempre por pases, o
   * siempre todo junto (Ajustes del TPV › Cocina y barra). Una API de antes no lo dice: preguntar.
   */
  readonly comoSaleLaCocina?: 'preguntar' | 'pases' | 'junto';
  readonly fichados: readonly {
    readonly nombre: string;
    readonly iniciales: string;
    readonly desde: string;
  }[];
  readonly temaAlSegundo: string | null;
  readonly hayMesas: boolean;
  /**
   * Con la que se cifra el PIN tecleado sin internet (T5 · 2 · 1). La da el latido; una API
   * de antes no la dice, y entonces sin internet solo sigue quien está dentro.
   */
  readonly clavePublica?: string | null;
  /**
   * **La caja de centro** (T5 · 2 · 2, 0123): dónde escucha la caja del local en el wifi y la
   * clave de este aparato con ella. Una API de antes no lo dice.
   */
  readonly elCentro?: { readonly direcciones: readonly string[]; readonly clave: string } | null;
  /** Si su caja está abierta (0144); nula sin cajón. Una API de antes no lo dice. */
  readonly cajaAbierta?: boolean | null;
  /**
   * Los cobros en efectivo que esperan en la caja (0145), para la pantalla del PIN. Solo en la caja.
   * Una API de antes no lo dice.
   */
  readonly cobrosPendientes?: readonly {
    readonly id: string;
    readonly cuentaId: string;
    readonly titulo: string;
    readonly enEfectivo: number;
    readonly por: string;
    readonly desde: string;
  }[];
  /**
   * **De un vistazo, en la entrada** (0162, entrega 4): la sala, la caja, lo conectado y las
   * reservas, antes del PIN. Solo en la caja y el comandero. Una API de antes no lo dice, y nulo si
   * no se pudo leer: la entrada sale sin esas tarjetas.
   */
  readonly deUnVistazo?: DeUnVistazo | null;
}

export interface DeUnVistazo {
  readonly sala: {
    readonly mesas: number;
    readonly comensales: number;
    /** Las cosas de «Ahora», sin las del encargado. */
    readonly porHacer: number;
  };
  /** Nula si está cerrada o el aparato no tiene cajón. `desde`, ISO; `por`, el nombre de pila. */
  readonly caja: {
    readonly desde: string;
    readonly por: string;
    /** El día en que se abrió, si no es hoy (0170). Una API de antes no lo dice. */
    readonly deOtroDia?: string | null;
  } | null;
  /** Aparatos e impresoras; el aviso, «Barra: no responde» o «Barra: sin papel». */
  readonly conectados: {
    readonly estan: number;
    readonly de: number;
    readonly aviso: string | null;
  };
  /** Nula si el local no tiene reservas. La próxima, la de hoy que aún no ha empezado. */
  readonly reservas: {
    readonly hoy: number;
    readonly proxima: { readonly hora: string; readonly personas: number } | null;
  } | null;
}

export interface AparatoVinculado {
  readonly llave: string;
  readonly aparato: ElAparatoPorDentro;
  /** El PIN de quien vinculó el primer aparato, una vez, si no tenía o pidió uno (0109). */
  readonly tuPinNuevo: string | null;
}

export type EstadoDelFichaje = 'fuera' | 'dentro' | 'en_pausa';

export interface DentroDelTpv {
  readonly turno: string;
  readonly persona: { readonly id: string; readonly nombre: string; readonly iniciales: string };
  readonly fichaje: EstadoDelFichaje;
  /** Desde la entrada nueva (26-oct), todos caen en la sala: la pantalla ya no lo mira. */
  readonly caeEn: 'inicio' | 'mesas';
}

/**
 * Quien está dentro. **Sin internet** (T5 · 2 · 1), quien volvió a entrar con su PIN no tiene
 * turno todavía: lleva su entrada guardada (que sube delante de lo suyo) y lo que se sabía de
 * él al entrar con internet. Al subir, pasa a su turno de verdad.
 */
export type Dentro = DentroDelTpv & {
  readonly sinInternet?: string;
  readonly yo?: YoEnElTpv;
};

export interface ElFichaje {
  /** Una API de antes del 28-oct no lo dice. */
  readonly personaId?: string;
  readonly nombre: string;
  readonly estado: EstadoDelFichaje;
  readonly desde: string | null;
  readonly minutosDeHoy: number;
  readonly pausasEnUso: boolean;
}

export interface YoEnElTpv {
  readonly persona: { readonly id: string; readonly nombre: string; readonly iniciales: string };
  readonly local: { readonly id: string; readonly nombre: string };
  readonly permisos: Readonly<Record<string, 'ver' | 'ver_y_editar'>>;
  readonly aparato: {
    readonly terminalId: string;
    readonly nombre: string;
    readonly funcion: FuncionDelAparato;
    readonly esPersonal: boolean;
  };
  readonly fichaje: ElFichaje;
  readonly misMesas: readonly { readonly cuentaId: string; readonly titulo: string }[];
  readonly companeros: readonly { readonly id: string; readonly nombre: string }[];
}

export interface UnAparato {
  readonly id: string;
  readonly nombre: string;
  readonly funcion: FuncionDelAparato;
  readonly dueno: { readonly id: string; readonly nombre: string } | null;
  readonly cajon: { readonly id: string; readonly nombre: string } | null;
  readonly enLinea: boolean;
  readonly vistoEn: string | null;
  readonly version: string | null;
  readonly vale: boolean;
  /**
   * **Quién llega a la caja** (T5 · 2 · 2 · 2, 0124): qué es y cómo llega, según su latido; una
   * API de antes no lo dice.
   */
  readonly sistema?: SistemaDelAparato | null;
  readonly camino?: CaminoAlCentro | null;
  readonly esElCentro?: boolean;
  readonly centroPor?: 'wifi' | 'cable' | null;
  /** Pide ser la caja de centro (0211), y quién se lo permitió. Una API de antes no lo dice. */
  readonly pideSerElCentro?: boolean;
  readonly permisoDelCentro?: { readonly por: string | null; readonly en: string } | null;
  /** La impresora donde saca sus tickets (0145); nula, la de la caja. Una API de antes no lo dice. */
  readonly imprimeEn?: string | null;
}

export interface LosAparatos {
  readonly este: string;
  readonly aparatos: readonly UnAparato[];
  readonly cajones: readonly { readonly id: string; readonly nombre: string }[];
  readonly personas: readonly { readonly id: string; readonly nombre: string }[];
  /** De quién puede ser un móvil de reparto (0256). Nulo, o una API de antes: todavía no se ofrece. */
  readonly reparten?: readonly { readonly id: string; readonly nombre: string }[] | null;
  /** Las impresoras del local (0145). Una API de antes no lo dice. */
  readonly impresoras?: readonly { readonly id: string; readonly nombre: string }[];
}

export interface DondeSePuedeVincular {
  readonly locales: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly cajones: readonly { readonly id: string; readonly nombre: string }[];
    readonly aparatos: readonly string[];
    /** Los que ya hay, para volver a vincular uno (28-oct). Una API de antes no los dice. */
    readonly deAntes?: readonly {
      readonly id: string;
      readonly nombre: string;
      readonly funcion: FuncionDelAparato;
      readonly vistoEn: string | null;
    }[];
    readonly personas: readonly { readonly id: string; readonly nombre: string }[];
    /** De quién puede ser un móvil de reparto (0256). Nulo, o una API de antes: todavía no se ofrece. */
    readonly reparten?: readonly { readonly id: string; readonly nombre: string }[] | null;
  }[];
}

export interface CodigoParaVincular {
  readonly codigo: string;
  readonly caducaEn: string;
}

/** Lo que se elige al vincular: qué es, cómo se llama, de quién y su cajón. */
export interface QueSera {
  readonly funcion: FuncionDelAparato;
  readonly nombre: string;
  readonly persona_id?: string;
  readonly cajon_id?: string;
  readonly cajon_nuevo?: string;
}

/** El plano para dibujarlo (`el_plano_del_local`, T2): sin las cuentas. */
export interface ElPlanoParaDibujar {
  readonly salas: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly orden: number;
    readonly mesas: readonly (MesaDibujada & { readonly abierta: boolean })[];
    readonly cosas: readonly CosaDibujada[];
    readonly conAlgoAbierto: boolean;
  }[];
}

// ── La pantalla de cocina (T4 · 1, 0116) ─────────────────────────────────────

export interface PlatoEnCocina {
  readonly id: string;
  readonly nombre: string;
  readonly cantidad: number;
  readonly nota: string | null;
  readonly delMenu: boolean;
  readonly salioEn: string | null;
  readonly nuevo: boolean;
  readonly cambio: boolean;
  readonly anulado: boolean;
  readonly vuelve: string | null;
  readonly opciones: readonly string[];
  readonly pesoGramos: number | null;
  /** Lo que lleva de la alergia de la mesa: «LLEVA GLUTEN» (0117). */
  readonly lleva?: readonly string[];
  /** Lo marcó servido la sala (0132): verde, con quién y «Deshacer». Una API de antes no lo dice. */
  readonly servidoEnSala?: boolean;
  readonly servidoPor?: string | null;
  /** El plato nuevo de un cambio: lo de antes, «1 Croquetas»; y el cambiado: por cuál. */
  readonly cambioDe?: string | null;
  readonly cambiadoA?: string | null;
  readonly cambioPor?: string | null;
  /** Lo de antes de un plato por salir (0218). Una API de antes no lo dice. */
  readonly notaDeAntes?: string | null;
  readonly paseDeAntes?: number | null;
  /** En el cambiado por otro del mismo sitio: el nuevo, que enseña el de antes tachado en su fila. */
  readonly enSuLugar?: string | null;
}

/** La franja de lo que cambió después de mandar (0218). */
export interface AvisoDeCambio {
  readonly que: 'cambio' | 'alergia' | 'mesa';
  readonly en: string;
  /** Los segundos que hacía cuando lo dijo Estook: el primer minuto, la tarjeta late. */
  readonly hace: number;
  readonly quien: string | null;
  readonly alergias: readonly string[];
}

export interface TarjetaDeCocina {
  readonly cuentaId: string;
  readonly titulo: string;
  readonly tipo: string;
  readonly personas: number | null;
  readonly camarero: string | null;
  readonly camareroId: string | null;
  readonly notaParaCocina: string | null;
  /** Lo de llevar programado (0121): para cuándo. Una API de antes no lo dice. */
  readonly paraLas?: string | null;
  readonly porPases: boolean;
  readonly conPrisa: boolean;
  readonly cocinaLlamaEn: string | null;
  /** La alergia de la mesa (0117): la franja roja. */
  readonly alergias?: readonly string[];
  /** Lo que cambió con algo por salir (0218), con lo de antes. Una API de antes no lo dice. */
  readonly avisos?: readonly AvisoDeCambio[];
  readonly mesaDeAntes?: readonly string[];
  readonly notaDeAntes?: string | null;
  readonly alergiasQuitadas?: readonly string[];
  readonly estado: 'en_marcha' | 'esperando' | 'fuera';
  readonly anulada: string | null;
  /**
   * **El pedido que canceló la plataforma, sin ver** (0193): en rojo en su sitio hasta «OK, visto».
   * Una API de antes no lo dice.
   */
  readonly cancelado?: 'uber_eats' | 'glovo' | null;
  /**
   * La mesa ya se liberó (0170) y la cocina lo sigue: se lo llevan, y no hay camarero a quien
   * llamar. Una API de antes no lo dice.
   */
  readonly liberada?: boolean;
  readonly llegoEn: string;
  readonly minutos: number;
  readonly ultimaMarcha: string | null;
  readonly fueraEn: string | null;
  readonly pases: readonly {
    readonly numero: number;
    readonly marchadoEn: string | null;
    readonly fueraEn: string | null;
    readonly platos: readonly PlatoEnCocina[];
  }[];
}

export interface LaPantallaDeCocina {
  readonly aparato: { readonly nombre: string; readonly local: string };
  /** Qué prepara: la cocina o la barra (0117). Una API de antes no lo dice: la cocina. */
  readonly prepara?: 'cocina' | 'barra';
  readonly ajustes: {
    readonly avisoMin: number;
    readonly tardeMin: number;
    readonly suena: boolean;
    /** El tiempo de preparación (0181): lo programado se empieza ese tiempo antes. */
    readonly minutosDePreparacion?: number;
  };
  readonly enMarcha: readonly TarjetaDeCocina[];
  readonly esperando: readonly TarjetaDeCocina[];
  readonly fuera: readonly TarjetaDeCocina[];
}

// ── La Ampliación 5 · 1 · Las reservas (0153): `las_reservas` y `horas_para_reservar` ──

export type EstadoDeLaReserva = 'reservada' | 'sentada' | 'cancelada' | 'no_vino';

export interface UnaReserva {
  readonly id: string;
  readonly dia: string;
  readonly hora: string;
  readonly empieza: string;
  readonly acaba: string;
  readonly comensales: number;
  readonly nombre: string;
  readonly telefono: string;
  readonly nota: string | null;
  readonly origen: 'tpv' | 'web';
  readonly estado: EstadoDeLaReserva;
  readonly mesas: readonly { readonly id: string; readonly nombre: string }[];
  readonly cuentaId: string | null;
  /** Cuándo se cerró su mesa (0186): ya no está sentada, está finalizada. Una API de antes no lo dice. */
  readonly finalizadaEn?: string | null;
  readonly creadaEn: string;
  readonly esMia: boolean;
  /** La web de reservas (5 · 2): si la confirmó, y quién la canceló y cuándo. */
  readonly confirmada?: boolean;
  readonly canceladaPor?: 'local' | 'cliente' | 'sin_confirmar' | null;
  readonly canceladaEn?: string | null;
  /** Su cliente, por su teléfono (5 · 3). Una API de antes no lo dice. */
  readonly cliente?: MarcasDelCliente | null;
}

/** Lo que importa en servicio de un cliente (5 · 3): VIP, habitual, sus alergias, las veces que no vino. */
export interface MarcasDelCliente {
  readonly id: string;
  readonly vip: boolean;
  readonly habitual: boolean;
  readonly alergenos: readonly string[];
  readonly vecesSinVenir: number;
  readonly visitas: number;
  readonly nota: string | null;
}

/** `la_ficha_del_cliente` (5 · 3). */
export interface FichaDelCliente extends MarcasDelCliente {
  readonly nombre: string;
  readonly telefono: string;
  readonly ultimaVisita: string | null;
  readonly loQueSuelePedir: readonly string[];
  /** En céntimos, con IVA; nulo si no se ven las ventas o aún no hay mesas cobradas. */
  readonly gastoMedioPorPersona: number | null;
  readonly veElGasto: boolean;
  readonly reservasQueVienen: number;
}

/** «En espera» (5 · 3): quien llega sin reservar. */
export interface UnoEnEspera {
  readonly id: string;
  readonly nombre: string;
  readonly comensales: number;
  readonly telefono: string | null;
  readonly nota: string | null;
  readonly llegoEn: string;
}

export interface ServicioDeReservas {
  readonly nombre: string;
  readonly desde: string;
  readonly hasta: string;
  /** Los días que abre (0 domingo … 6 sábado). Sin decirlo, todos. */
  readonly dias?: readonly number[];
}

export interface LasReservas {
  readonly hoy: string;
  readonly dia: string;
  readonly encendidas: boolean;
  readonly liberarTras: number;
  readonly servicios: readonly ServicioDeReservas[];
  readonly reservas: readonly UnaReserva[];
  /** La lista de espera de ahora (5 · 3). Una API de antes no la dice. */
  readonly espera?: readonly UnoEnEspera[];
}

export interface LasHorasParaReservar {
  readonly dia: string;
  readonly duracion: number;
  readonly servicios: readonly {
    readonly nombre: string;
    readonly horas: readonly {
      readonly hora: string;
      readonly mesas: readonly { readonly id: string; readonly nombre: string }[] | null;
      readonly pasaDelTope: boolean;
    }[];
  }[];
}

export interface LosAjustesDeReservas {
  readonly encendidas: boolean;
  readonly servicios: readonly ServicioDeReservas[];
  readonly duraciones: readonly number[];
  readonly reales: readonly number[];
  readonly aprendidas: readonly boolean[];
  readonly topePorCuarto: number | null;
  readonly liberarTras: number;
  readonly juntables: readonly { readonly a: string; readonly b: string }[];
  readonly avisarPorCorreo?: boolean;
  readonly pedirQueConfirmen?: boolean;
  readonly minutosParaConfirmar?: number;
  /** Hasta cuántos minutos antes se reserva por la web (5 · 2). */
  readonly antelacionWeb?: number;
  /** `estook.com/reservar/<esto>`; nula si el local no tiene dirección de carta. */
  readonly direccion?: string | null;
}

// ── M29 · 1 · 1 · Para llevar del local (0181): `lo_de_llevar`, `el_cliente_de_llevar` ──

export type ComoSeLlevaElPedido = 'recoge' | 'domicilio';
export type FormaPrevistaDeLlevar = 'efectivo' | 'tarjeta' | 'bizum';

/** Las plataformas que entran en Para llevar: Uber Eats (0183) y Glovo (0184). */
export type PlataformaDeLlevar = 'uber_eats' | 'glovo';

/** Quién se lleva un pedido de Glovo: su repartidor, el cliente en persona o el repartidor del local. */
export type QuienLoLlevaEnGlovo = 'glovo' | 'cliente' | 'local';

/** Lo de un pedido de Glovo en su tarjeta (0184). */
export interface LoDeGlovo {
  /** Las tres cifras que dice el repartidor (o el cliente) al llegar. */
  readonly codigoDeRecogida: string | null;
  readonly alergia: string | null;
  /** Cuándo llega su repartidor o pasa el cliente. */
  readonly llegaEn: string | null;
  /** Si «+5» cabe todavía en la ventana que da Glovo. */
  readonly masTiempo: boolean;
  readonly quienLoLleva: QuienLoLlevaEnGlovo;
  /** «Pago en la recogida»: el repartidor de Glovo le paga el pedido al local. */
  readonly pagaElRepartidor: boolean;
  readonly cubiertos: boolean;
}

export interface PedidoParaLlevar {
  readonly cuentaId: string;
  /** De una plataforma (0183, 0184), con el código que se canta. Sin ella, del local. */
  readonly plataforma?: PlataformaDeLlevar | null;
  /** Solo de Glovo (0184). Una API de antes no lo manda. */
  readonly glovo?: LoDeGlovo | null;
  readonly codigo?: string | null;
  /** Por dónde entró, si es de la tienda online (0265). Una API de antes no lo dice. */
  readonly puerta?: PuertaDeLaTienda | null;
  readonly nombre: string | null;
  readonly como: ComoSeLlevaElPedido;
  readonly telefono: string | null;
  readonly direccion: string | null;
  readonly piso: string | null;
  readonly nota: string | null;
  readonly formaPrevista: FormaPrevistaDeLlevar | null;
  /** Con cuánto paga en efectivo, en céntimos; nulo si justo. */
  readonly pagaCon: number | null;
  readonly abiertoEn: string;
  readonly mandadoEn: string | null;
  /** Programado (0121): la hora a la que lo quiere. */
  readonly paraLas: string | null;
  /** A qué hora tiene que salir. */
  readonly saleALas: string;
  /** A qué hora llega a su casa, o a la que está para recogerlo (0253). Una API de antes no lo dice. */
  readonly llegaALas?: string;
  /** El número del día (0253). Nulo en lo de una plataforma, en lo de antes y sin internet. */
  readonly numero?: number | null;
  /** Si salió de la venta rápida: el cliente está delante (0253). */
  readonly deLaRapida?: boolean;
  readonly listo: boolean;
  readonly listoEn: string | null;
  readonly platos: readonly {
    readonly nombre: string;
    readonly cantidad: number;
    readonly opciones: readonly string[];
    readonly nota: string | null;
    /** La cocina lo tiene sin tachar (0187): «Pedido listo» y «Entregado» lo preguntan. Sin él, una API de antes. */
    readonly sinTachar?: boolean;
    /** Lo que vale la línea entera (0253). Una API de antes no lo dice. */
    readonly importeCentimos?: number;
    /** Sale de la barra (0255): «De la nevera», en el móvil de quien lo lleva. */
    readonly deLaBarra?: boolean;
  }[];
  readonly unidades: number;
  /** El envío que lleva sumado (0257). Nulo: no lleva. Una API de antes no lo dice. */
  readonly envioCentimos?: number | null;
  /** Lo que lleva de envase, entero (0265). Nulo: no lleva. */
  readonly envaseCentimos?: number | null;
  readonly totalCentimos: number;
  readonly pendienteCentimos: number;
  readonly pagada: boolean;
  /** Lo que pagó en la tienda online (0267). Nulo o sin él: se cobra aquí. */
  readonly enLaWeb?: 'cobrando' | 'cobrado' | 'no_ha_salido' | null;
  /** Quién lo lleva, o que ha vuelto sin entregar (0255). Nulo o sin él: no ha salido. */
  readonly reparto?: PedidoEnReparto | null;
}

/** Quién lleva un pedido a domicilio y cómo va (0255). */
export interface PedidoEnReparto {
  readonly personaId: string;
  readonly nombre: string;
  readonly salioEn: string;
  /** Lo que se cobra en la puerta. Cero si ya estaba pagado. */
  readonly importeCentimos: number;
  readonly entregadoEn: string | null;
  readonly forma: FormaEnLaPuerta | null;
  /** Cobrado en efectivo, y todavía en el bolsillo de quien lo llevó. */
  readonly porTraer: boolean;
  readonly noEntregado: { readonly en: string; readonly motivo: MotivoDeNoEntregar } | null;
}

/** Lo que lleva una persona de la caja: sus pedidos, su cambio y lo cobrado en efectivo (0255). */
export interface LoQueLlevaUnaPersona {
  readonly salidaId: string;
  readonly personaId: string;
  readonly nombre: string;
  readonly enLaCalle: number;
  readonly cambio: number;
  /** El cambio que aún no le ha dado la caja: «Dale 20,00 €». */
  readonly porDar: number;
  readonly cobrado: readonly {
    readonly cuentaId: string;
    readonly numero: number | null;
    readonly nombre: string | null;
    readonly importeCentimos: number;
  }[];
  readonly tieneQueEntregar: number;
}

/** Lo que ve el móvil de quien reparte (0255): lo suyo, y lo que está para salir. */
export interface MiReparto {
  readonly nombre: string;
  readonly local: {
    readonly nombre: string;
    readonly telefono: string | null;
    readonly poblacion: string | null;
  };
  readonly apuntaElReparto: boolean;
  readonly formas: readonly FormaEnLaPuerta[];
  readonly lleva: LoQueLlevaUnaPersona | null;
  readonly enLaCalle: readonly PedidoParaLlevar[];
  readonly devuelve: readonly PedidoParaLlevar[];
  readonly listos: readonly PedidoParaLlevar[];
  readonly enCocina: readonly PedidoParaLlevar[];
  readonly leidoEn: string;
}

/** A quién se le puede dar un pedido (0255). */
export interface QuienLoPuedeLlevar {
  readonly personaId: string;
  readonly nombre: string;
  readonly haFichado: boolean;
  readonly enLaCalle: number;
  /** Lo que ya lleva de la caja, para saber si le llega el cambio. */
  readonly lleva: number;
  /** Tiene un móvil que solo reparte (0256). Una API de antes no lo dice. */
  readonly conSuMovil?: boolean;
}

/** Un plato tal como lo manda Uber (0183): sin enlazar con la carta hasta M29 · 2. */
export interface PlatoDeUber {
  readonly nombre: string;
  readonly cantidad: number;
  readonly opciones: readonly string[];
  readonly nota: string | null;
  readonly alergia: string | null;
}

/** Un pedido de Uber Eats en Nuevos: espera a que lo acepten, o lo acaba de cancelar el cliente. */
export interface PedidoDeUberEnNuevos {
  readonly id: string;
  readonly codigo: string;
  readonly cliente: string | null;
  readonly programado: boolean;
  readonly paraCuando: string | null;
  /** `DELIVERY_BY_UBER`: reparte Uber. */
  readonly entrega: string | null;
  readonly platos: readonly PlatoDeUber[];
  readonly notas: string | null;
  readonly totalCentimos: number | null;
  readonly llegoEn: string;
  readonly canceladoEn: string | null;
}

/** Un plato tal como lo manda Glovo (0184): sin enlazar con la carta hasta Glovo · 2. */
export interface PlatoDeGlovo {
  readonly id: string | null;
  readonly nombre: string;
  readonly cantidad: number;
  /** Por unidad y sin sus extras, en céntimos. */
  readonly precio: number;
  readonly extras: readonly {
    readonly nombre: string;
    readonly cantidad: number;
    readonly precio: number;
  }[];
  /** Lo que lleva dentro, si es un combo. */
  readonly dentro: readonly string[];
}

/** Un pedido de Glovo en Nuevos: espera a que lo acepten, o lo acaba de cancelar Glovo. */
export interface PedidoDeGlovoEnNuevos {
  readonly id: string;
  readonly codigo: string;
  readonly codigoDeRecogida: string | null;
  readonly cliente: string | null;
  readonly quienLoLleva: QuienLoLlevaEnGlovo;
  readonly pagaElRepartidor: boolean;
  readonly alergia: string | null;
  readonly notas: string | null;
  readonly cubiertos: boolean;
  readonly platos: readonly PlatoDeGlovo[];
  readonly totalCentimos: number;
  readonly llegaEn: string | null;
  readonly llegoEn: string;
  readonly canceladoEn: string | null;
  /** Lo cancelado: el motivo que da Glovo (`USER_ERROR`: el cliente) y si paga los platos. */
  readonly motivoDeCancelacion: string | null;
  readonly pagaLosPlatos: boolean | null;
}

export interface GlovoEnElTablero {
  /** Si Estook tiene Glovo abierto (`GLOVO_TOKEN` puesto). */
  readonly abierto: boolean;
  readonly tienda: {
    readonly aceptarSolos: boolean;
    readonly cerradaHasta: string | null;
    /** Hasta que la abra el local (0265). Una API de antes no lo sabe. */
    readonly cerradaSinFin?: boolean;
  } | null;
  readonly nuevos: readonly PedidoDeGlovoEnNuevos[];
  readonly cancelados: readonly PedidoDeGlovoEnNuevos[];
}

export interface LaTiendaDeUberEnElTablero {
  readonly nombre: string;
  readonly aceptarSolos: boolean;
  readonly pausadaHasta: string | null;
  /** Hasta que la abra el local (0265). Una API de antes no lo sabe. */
  readonly pausadaSinFin?: boolean;
  readonly retrasoMinutos: number | null;
  readonly retrasoHasta: string | null;
}

export interface UberEnElTablero {
  /** Si Estook tiene Uber Eats abierto (sus claves puestas). */
  readonly abierto: boolean;
  readonly tienda: LaTiendaDeUberEnElTablero | null;
  readonly nuevos: readonly PedidoDeUberEnNuevos[];
  readonly cancelados: readonly PedidoDeUberEnNuevos[];
}

/** Un pedido de la tienda online (0265): espera a que lo acepten, o se ha anulado hace nada. */
export interface PedidoOnlineEnNuevos {
  readonly id: string;
  readonly como: ComoSeLlevaElPedido;
  readonly nombre: string | null;
  readonly telefono: string | null;
  readonly direccion: string | null;
  readonly piso: string | null;
  readonly codigoPostal: string | null;
  readonly nota: string | null;
  readonly formaPrevista: FormaPrevistaDeLlevar | null;
  readonly pagaCon: number | null;
  /** Ya pagó con tarjeta en la tienda (0267): se cobra al aceptarlo. Una API de antes no lo dice. */
  readonly pagadoEnLaWeb?: boolean;
  /** A qué hora lo quiere. Nula: lo antes posible. */
  readonly paraLas: string | null;
  readonly platos: readonly {
    readonly nombre: string;
    readonly cantidad: number;
    readonly opciones: readonly string[];
    readonly importeCentimos: number;
  }[];
  readonly envaseCentimos: number;
  readonly envioCentimos: number;
  readonly totalCentimos: number;
  readonly puerta: PuertaDeLaTienda;
  readonly llegoEn: string;
  /** Cuándo se anula solo si nadie lo acepta. */
  readonly caducaEn: string;
  readonly canceladoEn: string | null;
  readonly caducado: boolean;
}

/** La tienda online del local (0265). Una pausa sin hora: hasta que la abra el local. */
export interface LaTiendaOnlineEnElTablero {
  readonly abierta: boolean;
  readonly porque: PorQueNoSePide | null;
  readonly abreALas: string | null;
  readonly pausa: { readonly hasta: string | null } | null;
  readonly recoger: boolean;
  readonly aDomicilio: boolean;
  readonly pausaDelDomicilio: { readonly hasta: string | null } | null;
}

export interface OnlineEnElTablero {
  /** Nula: el local no la ha empezado. */
  readonly tienda: LaTiendaOnlineEnElTablero | null;
  readonly nuevos: readonly PedidoOnlineEnNuevos[];
  readonly anulados: readonly PedidoOnlineEnNuevos[];
}

export interface LoDeLlevar {
  readonly minutosDePreparacion: number;
  readonly minutosDelAmbar: number;
  /** Uber Eats (0183). Una API de antes no lo manda. */
  readonly uber?: UberEnElTablero;
  /** Glovo (0184). Una API de antes no lo manda. */
  readonly glovo?: GlovoEnElTablero;
  /** Los pedidos online (0265). Una API de antes no lo manda. */
  readonly online?: OnlineEnElTablero;
  /** Dónde suena el aviso de un pedido nuevo: en todos los aparatos o solo en la caja. */
  readonly suenaEn?: 'todos' | 'caja';
  /** Si la API sabe volver a imprimir un pedido (0185, 7). Una de antes no, y el botón no sale. */
  readonly reimprime?: boolean;
  /** Lo que se tarda en llegar a casa del cliente (0253). Nulo o sin él: aún no se guarda. */
  readonly minutosDeReparto?: number | null;
  /** El envío y el pedido mínimo de la carta online (0257). Nulo: no se cobra, o no hay. Sin él, una API de antes. */
  readonly envioCentimos?: number | null;
  readonly pedidoMinimoCentimos?: number | null;
  /** Si la API sabe cambiar los datos de un pedido (0253). Una de antes no, y el botón no sale. */
  readonly cambiaLosDatos?: boolean;
  /** Si el local apunta quién lleva cada pedido (0255), y qué lleva cada persona. */
  readonly apuntaElReparto?: boolean;
  readonly gente?: readonly LoQueLlevaUnaPersona[];
  readonly enMarcha: readonly PedidoParaLlevar[];
  readonly listos: readonly PedidoParaLlevar[];
  /** Entregado en efectivo, y todavía por traer a la caja (0255). */
  readonly porTraer?: readonly PedidoParaLlevar[];
  readonly salieron: readonly {
    readonly cuentaId: string;
    readonly plataforma?: PlataformaDeLlevar | null;
    readonly nombre: string | null;
    readonly numero?: number | null;
    readonly deLaRapida?: boolean;
    readonly como: ComoSeLlevaElPedido;
    readonly salioEn: string;
    readonly totalCentimos: number;
    readonly reparto?: PedidoEnReparto | null;
  }[];
  readonly salieronHoy: number;
  readonly leidoEn: string;
}

/** Ajustes › Reparto (0253). */
export interface ElReparto {
  /** Nulo: la base aún no lo guarda. */
  readonly minutosDeReparto: number | null;
  /** «Apuntar quién lleva cada pedido» (0255). Nulo o sin él: aún no se guarda. */
  readonly apuntarElReparto?: boolean | null;
  /** El envío y el pedido mínimo (0257). Nulo o sin él: aún no se guardan; los de dentro, sin poner. */
  readonly envio?: ElEnvioDeLlevar | null;
  /** Hasta dónde se reparte lo que se pide online (0265). Nulo o sin él: aún no se guarda. */
  readonly online?: HastaDondeSeReparte | null;
}

export interface HastaDondeSeReparte {
  readonly codigosPostales: readonly string[];
  readonly envioGratisDesde: number | null;
}

/** Lo que se suma a lo que va a domicilio, y lo menos que se lleva. Los mismos de la carta online. */
export interface ElEnvioDeLlevar {
  readonly envioCentimos: number | null;
  readonly pedidoMinimoCentimos: number | null;
}

export interface ElClienteDeLlevar {
  readonly nombre: string;
  readonly telefono: string;
  readonly direccion: string | null;
  readonly piso: string | null;
  readonly nota: string | null;
  readonly veces: number;
}

/** Una tienda de la cuenta de Uber Eats del dueño, para elegir la del local. */
export interface TiendaDeUber {
  readonly id: string;
  readonly nombre: string;
  readonly calle: string | null;
  readonly ciudad: string | null;
  readonly codigoPostal: string | null;
}

export interface UberEnLasIntegraciones {
  readonly abierto: boolean;
  readonly entorno: 'pruebas' | 'real' | null;
  readonly tienda: {
    readonly nombre: string;
    readonly aceptarSolos: boolean;
    readonly conectadaEn: string;
    readonly conectadaPor: string | null;
  } | null;
  /** De vuelta de Uber: las tiendas de su cuenta, con la del local marcada. */
  readonly conexion: {
    readonly tiendas: readonly TiendaDeUber[];
    readonly propuesta: string | null;
    readonly fallo: string | null;
  } | null;
}

/** El horario en Uber Eats (M29 · 2, la 0192): el de Google o el tuyo, que sube con la carta. */
export interface ElHorarioEnUber {
  readonly deGoogle: boolean;
  readonly hayGoogle: boolean;
  readonly google: HorarioDeLaSemana | null;
  readonly propio: HorarioDeLaSemana | null;
  readonly vale: HorarioDeLaSemana | null;
  readonly enCorto: readonly string[];
  /**
   * Si Uber ya lo tiene (0199, parte 2): al día, guardado pero sin llegar, o sin carta subida todavía
   * (va con la primera). Una API de antes no lo manda.
   */
  readonly enUber?: 'al_dia' | 'sin_subir' | 'sin_carta';
}

export interface LasIntegraciones {
  readonly minutosDePreparacion: number;
  readonly minutosDelAmbar: number;
  /** Desde M29 · 1 · 2 (0183); una API de antes no los manda. */
  readonly suenaEn?: 'todos' | 'caja';
  readonly imprimirAlAceptar?: boolean;
  readonly uber?: UberEnLasIntegraciones;
  /** Glovo (0184): el código del local y si ya llegan pedidos. Una API de antes no lo manda. */
  readonly glovo?: {
    readonly abierto: boolean;
    readonly tienda: {
      readonly codigo: string;
      readonly aceptarSolos: boolean;
      readonly conectadaEn: string;
      /** Nulo: todavía no ha llegado ningún pedido («Esperando a Glovo»). */
      readonly activaEn: string | null;
      readonly cerradaHasta: string | null;
    } | null;
  };
  /** Su comisión y su envase (0190; antes, Carta › Canales). Una API de antes no lo manda. */
  readonly loQueSeLleva?: Readonly<
    Record<
      'uber_eats' | 'glovo',
      { readonly comisionPorcentaje: number | null; readonly envaseCentimos: number | null }
    >
  >;
  /** El horario en Uber (M29 · 2). Nulo sin tienda; una API de antes no lo manda. */
  readonly horarioEnUber?: ElHorarioEnUber | null;
  readonly plataformas: readonly {
    readonly id: 'uber_eats' | 'glovo' | 'just_eat';
    readonly estado: 'conectada' | 'sin_conectar' | 'proximamente';
  }[];
}
