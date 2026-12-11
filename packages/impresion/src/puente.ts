import type {
  CaminoDeLaImpresora,
  ComoSeLeHabla,
  HuellaDeLaImpresora,
  IdiomaDeLaImpresora,
  PapelCompuesto,
  TablaDeLetras,
} from '@estook/dominio';

/**
 * **El puente entre Estook TPV y la caja para Windows** (T5 · 1, decisión 0119).
 *
 * Dentro del programa, la web es la de siempre y no toca nada del sistema. El programa le deja
 * **solo esto**, con nombre, en `window.estookCaja`: saber que está dentro, decirle de qué caja
 * es para que imprima su cola, buscar impresoras en la red del local, imprimir una prueba en
 * una que aún no está dada de alta, y arrancar con Windows. Nada más pasa por aquí: lo demás va
 * por la API, como en cualquier aparato.
 */

/** Una impresora que contestó en la red del local. */
export interface ImpresoraEncontrada {
  /** «192.168.1.50:9100»: la guarda la API para la caja, y la pantalla no la enseña. */
  readonly direccion: string;
  /** Lo que dijo de sí misma, si lo dijo («Epson TM-T20III»). */
  readonly modelo: string | null;
  /** Si ya está dada de alta en el local (la caja lo sabe por su cola). */
  readonly yaDadaDeAlta: string | null;
  // ── Desde la 1.10.0 (0179): de todas las marcas ──
  /** Por dónde va. Una caja de antes solo busca en la red. */
  readonly camino?: CaminoDeLaImpresora;
  /** Una impresora, o un cajón suelto (USB, serie u OPOS). */
  readonly clase?: 'impresora' | 'cajon';
  /** El idioma que se le supone por su nombre; la prueba lo confirma. */
  readonly idioma?: IdiomaDeLaImpresora;
  /** Una marca que habla su idioma sin sorpresas: no se le pregunta «¿Qué ves?». */
  readonly conocida?: boolean;
  /** Una de impacto de cocina (papel de 76 mm). */
  readonly impacto?: boolean;
  /** Una USB que Windows ve pero sin cola: al añadirla, Windows pide permiso una vez. */
  readonly sinControlador?: boolean;
  /** Lo que la reconoce aunque cambie de dirección. */
  readonly huella?: HuellaDeLaImpresora;
}

/** Una impresora a la que se le habla directo, sin la cola (la que se está añadiendo). */
export interface ImpresoraDirecta {
  readonly camino: CaminoDeLaImpresora;
  readonly direccion: string;
  readonly anchoMm: number;
}

/** Cómo está el cajón de esta caja, si lo dice su sensor. */
export interface ComoEstaElCajon {
  readonly estado: 'abierto' | 'cerrado' | null;
}

export interface LoQueNecesitaLaCaja {
  /** La dirección de la API, la misma que usa la web. */
  readonly api: string;
  readonly llave: string;
  /** Para oír el toque al segundo (Supabase Realtime), con la clave pública. */
  readonly supabase: { readonly direccion: string; readonly clavePublica: string };
}

export interface ComoSalio {
  readonly salio: boolean;
  /** En cristiano: «No responde», «Sin papel». */
  readonly porque: string | null;
}

export interface ComoVaLaCaja {
  /** Si está recogiendo su cola. */
  readonly conectada: boolean;
  /** Lo que le falta por mandar a sus impresoras. */
  readonly porSalir: number;
  /** Si el PC va por cable al router (0119: el centro del local, por cable). */
  readonly porCable: boolean | null;
}

export interface PuenteDeLaCaja {
  /** La versión del programa, para Ajustes › Aparatos. */
  readonly version: string;
  /** Desde que se sabe la llave: el programa empieza a imprimir la cola de esta caja. */
  conectar(datos: LoQueNecesitaLaCaja): void;
  /** Al desvincular: deja de imprimir y olvida la llave. */
  desconectar(): void;
  buscarImpresoras(): Promise<readonly ImpresoraEncontrada[]>;
  /** Directo, sin pasar por la cola: para la que se está dando de alta. */
  imprimirDirecto(direccion: string, anchoMm: 58 | 80, papel: PapelCompuesto): Promise<ComoSalio>;
  comoVa(): Promise<ComoVaLaCaja>;
  arrancaConWindows(): Promise<boolean>;
  ponerArrancaConWindows(si: boolean): Promise<void>;
  /**
   * **La caja de centro** (T5 · 2 · 2, 0123): si escucha en el wifi del local y dónde, para
   * decirlo en el latido. Una caja de antes de la 1.1.0 no lo tiene.
   */
  elCentro?(): Promise<ComoEstaElCentro>;
  /**
   * **Los avisos de Windows** (T5 · 2 · 2 · 2, 0124): la primera vez, la caja escucha solo por
   * dentro hasta que la pantalla ha dicho qué contestar a Windows; esto la pone a escuchar en la
   * red del local, y Windows pregunta. Una caja de antes de la 1.2.0 no lo tiene.
   */
  escucharEnLaRed?(): Promise<void>;
  /** Abre en Windows lo que hay que cambiar: el cortafuegos, o esa red. */
  abrirEnWindows?(que: 'cortafuegos' | 'red'): Promise<void>;
  /**
   * **Lo que espera a subir, en el disco de la caja** (M20C · 2, 0157): lo cobrado sin internet no
   * puede perderse, y el almacén del navegador se puede vaciar. Síncrono: al decir «cobrado», ya está
   * escrito. Nulo sin nada guardado. Una caja de antes de la 1.4.0 no lo tiene.
   */
  readonly leerLoPorSubir?: () => string | null;
  /** Verdadero si quedó escrito. Con `null`, se borra. */
  readonly guardarLoPorSubir?: (texto: string | null) => boolean;
  /**
   * **El certificado de «sin envío»** (T6 · 3, 0158): se abre en la caja con su contraseña, que no
   * se guarda, y su clave se queda cifrada en el disco de la caja. Devuelve lo que se ve de él para
   * decírselo a Estook. Una caja de antes de la 1.5.0 no lo tiene.
   */
  readonly ponerElCertificado?: (
    fichero: Uint8Array,
    contrasena: string,
    nifDeLaEmpresa: string,
    zonaHoraria: string,
  ) => Promise<ResultadoDePonerElCertificado>;
  /** Cómo va el firmador: el certificado, hasta cuándo vale y lo que espera a subir. */
  readonly comoVaElFirmador?: () => Promise<ComoVaElFirmadorDeLaCaja | null>;
  /**
   * Desde la 1.8.0 (0171): **entrar con Google**. Abre la ida a Google en el navegador de Windows (el
   * programa comprueba que es Google y que vuelve a Estook TPV), porque Google no deja entrar dentro
   * de un programa. Falso si no la ha abierto.
   */
  readonly irAGoogle?: (direccion: string) => Promise<boolean>;
  /**
   * La vuelta de Google, cuando el navegador la devuelve a la caja con `estook-tpv://`. Devuelve con
   * qué dejar de escuchar.
   */
  // ── Desde la 1.10.0 (0179): impresoras de todas las marcas, el cajón y la versión nueva ──
  /** Un papel a una que se está añadiendo, en su idioma y por su camino. */
  readonly imprimirCon?: (
    impresora: ImpresoraDirecta,
    como: ComoSeLeHabla,
    papel: PapelCompuesto,
  ) => Promise<ComoSalio>;
  /** La prueba de las letras: la línea 1 en letra con esa tabla, y la 2 dibujada. */
  readonly probarLasLetras?: (
    impresora: ImpresoraDirecta,
    idioma: IdiomaDeLaImpresora,
    tabla: TablaDeLetras,
  ) => Promise<ComoSalio>;
  /** Lo que dice el sensor del cajón, tal cual, para aprenderlo. Nulo si no dice nada. */
  readonly leerElSensor?: (
    impresora: ImpresoraDirecta,
    como: ComoSeLeHabla,
  ) => Promise<number | null>;
  /** Una USB sin controlador: le pone una cola «Generic / Text Only» (Windows pide permiso). */
  readonly prepararSinControlador?: (
    puerto: string,
    nombre: string,
  ) => Promise<{ readonly cola: string } | { readonly porque: string }>;
  /** Cómo está el cajón de esta caja ahora (se pregunta mientras puede estar abierto). */
  readonly comoEstaElCajon?: () => Promise<ComoEstaElCajon>;
  /** La versión nueva ya descargada, lista para ponerse; nula si no hay. */
  readonly laVersionNueva?: () => Promise<string | null>;
  /** Ponerla ya: se cierra, se pone y se vuelve a abrir. Falso si queda algo por imprimir. */
  readonly actualizarAhora?: () => Promise<{ readonly ok: boolean; readonly porque?: string }>;
  readonly alVolverDeGoogle?: (
    alVolver: (
      vuelta:
        | { readonly codigo: string; readonly estado: string }
        | { readonly error: string; readonly estado: string },
    ) => void,
  ) => () => void;
}

/** Lo que no cuadra de un certificado, como lo dice `@estook/certificado`. */
export type LoQueNoCuadraDelCertificado =
  | { readonly que: 'otro_titular'; readonly nifDelCertificado: string | null }
  | { readonly que: 'no_cualificado' }
  | { readonly que: 'autofirmado' }
  | { readonly que: 'caducado'; readonly hasta: Date }
  | { readonly que: 'todavia_no'; readonly desde: Date }
  | { readonly que: 'no_sirve_para_firmar' };

export type ResultadoDePonerElCertificado =
  | {
      readonly ok: true;
      readonly datos: {
        readonly numeroInstalacion: string;
        readonly nif: string;
        readonly nombre: string;
        readonly emisor: string;
        readonly numeroDeSerie: string;
        readonly desde: string;
        readonly hasta: string;
      };
      readonly revocacion: 'bueno' | 'sin_preguntar';
    }
  | {
      readonly ok: false;
      readonly porque: 'contrasena' | 'no_se_lee' | 'no_vale' | 'revocado';
      readonly problemas: readonly LoQueNoCuadraDelCertificado[];
    };

export interface ComoVaElFirmadorDeLaCaja {
  readonly conCertificado: boolean;
  readonly nombre: string | null;
  readonly emisor: string | null;
  readonly hasta: string | null;
  readonly diasQueQuedan: number | null;
  readonly caducado: boolean;
  readonly revocacion: { readonly estado: string; readonly en: string } | null;
  readonly instalacion: string | null;
  readonly activa: boolean;
  readonly porSubir: number;
  readonly firmados: number;
}

/**
 * **Lo que dice Windows de la red del local** (0124): por dónde va la caja, si Windows tiene esa
 * red como pública, y si el cortafuegos la deja escuchar.
 */
export interface LoQueDiceWindows {
  readonly red: {
    /** Como lo llama Windows: el nombre del wifi, o «Red 2» si es por cable. */
    readonly nombre: string;
    readonly por: 'wifi' | 'cable';
    readonly publica: boolean;
  } | null;
  /**
   *   · `deja`           Windows la deja escuchar en esta red
   *   · `no_deja`        se tocó «Cancelar», o se dejó solo para otro tipo de red
   *   · `sin_preguntar`  Windows aún no ha preguntado
   *   · `no_se_sabe`     no se ha podido mirar
   */
  readonly cortafuegos: 'deja' | 'no_deja' | 'sin_preguntar' | 'no_se_sabe';
}

export interface ComoEstaElCentro {
  readonly escucha: boolean;
  /** «192.168.1.20:47100». */
  readonly direcciones: readonly string[];
  /** Por qué no escucha, dicho para quien lo lee. */
  readonly porque: string | null;
  readonly porImprimir: number;
  /** Lo que dice Windows (0124). Una caja de antes de la 1.2.0 no lo dice. */
  readonly windows?: LoQueDiceWindows;
  /** Escucha solo en el propio PC: espera a que la pantalla avise antes de que Windows pregunte. */
  readonly soloPorDentro?: boolean;
}

/** El nombre con el que el programa lo deja en la ventana. */
export const NOMBRE_DEL_PUENTE = 'estookCaja';

/** Lo que hay en la ventana, si está dentro de la caja para Windows. */
export function elPuenteDeLaCaja(ventana: unknown): PuenteDeLaCaja | null {
  if (typeof ventana !== 'object' || ventana === null) return null;
  const puente = (ventana as Record<string, unknown>)[NOMBRE_DEL_PUENTE];
  if (typeof puente !== 'object' || puente === null) return null;
  const p = puente as Partial<PuenteDeLaCaja>;
  return typeof p.conectar === 'function' && typeof p.buscarImpresoras === 'function'
    ? (puente as PuenteDeLaCaja)
    : null;
}

/** **Dónde se descarga** (0119): vive en el dominio, que lo leen también Estook y su Ajustes (0120). */
export { DONDE_SE_DESCARGA_LA_CAJA as DONDE_SE_DESCARGA } from '@estook/dominio';
