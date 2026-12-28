import { valeEseTamano, type TamanoDePegatina } from './appcc-cocina.ts';

/**
 * **Cómo se le habla a cada impresora** (la caja para Windows 1.10.0, decisión 0179; lo investigado en
 * `docs/impresoras-y-cajones.md`).
 *
 * No hay un idioma por marca, hay cuatro, y cuatro caminos en Windows (y tres más en Android, T8). La
 * base guarda el camino en su columna y lo demás en `impresora.como`; lo escribe y lo lee la caja que
 * la imprime. La pantalla de Ajustes solo dice por dónde va, en palabras, nunca la dirección (Anexo 6.8).
 */

/**
 * **Por dónde va**:
 *
 *   · `red`        cable o wifi, el puerto 9100 (o el que diga la dirección)
 *   · `usb`        USB directo, sin controlador (en Windows, la impresora USB que ve Windows por la clase
 *                  de impresoras; en Android, con la API USB)
 *   · `windows`    una cola de impresión de Windows: con el controlador de su marca, o una de oficina
 *   · `serie`      un COM: cable serie, Bluetooth emparejado en Windows, cajones USB que salen como COM
 *   · `opos`       el cajón de un TPV todo en uno, por su nombre lógico de OPOS
 *   · `integrada`  la que lleva dentro un TPV Android (Sunmi, iMin, PAX…): T8
 *   · `bluetooth`  Bluetooth desde Android: T8
 */
export const CAMINOS_DE_LA_IMPRESORA = [
  'red',
  'usb',
  'windows',
  'serie',
  'opos',
  'integrada',
  'bluetooth',
] as const;
export type CaminoDeLaImpresora = (typeof CAMINOS_DE_LA_IMPRESORA)[number];

/** Los que sabe la caja para Windows 1.10.0. */
export const CAMINOS_EN_WINDOWS: readonly CaminoDeLaImpresora[] = [
  'red',
  'usb',
  'windows',
  'serie',
  'opos',
];

/**
 * **El idioma**:
 *
 *   · `escpos`        Epson y casi todas (Bixolon, Citizen, Custom, Posiflex y las chinas)
 *   · `star_linea`    las Star de siempre (TSP650II, TSP700II, TSP800II, SP700, mC-Print3)
 *   · `star_grafico`  las Star TSP100 (TSP143): solo imágenes
 *   · `controlador`   lo que imprime Windows con su controlador, como una página (una de oficina)
 *   · `brother_ql`    las de pegatinas Brother QL, por filas de puntos (0238)
 *   · `tspl`          las de pegatinas que hablan TSPL: TSC y casi todas las chinas (0238)
 */
export const IDIOMAS_DE_LA_IMPRESORA = [
  'escpos',
  'star_linea',
  'star_grafico',
  'controlador',
  'brother_ql',
  'tspl',
] as const;
export type IdiomaDeLaImpresora = (typeof IDIOMAS_DE_LA_IMPRESORA)[number];

/** Las que solo sacan pegatinas: por ellas no sale ni una comanda ni un ticket. */
export const IDIOMAS_DE_PEGATINAS = ['brother_ql', 'tspl'] as const;

/** En letra de la impresora (rápido) o dibujado como imagen (se ve igual en todas). */
export type LetrasDeLaImpresora = 'texto' | 'imagen';

/**
 * **La tabla de letras** para el €, la ñ y las tildes. La 858 es la de siempre (la 850 con el €); la
 * 850 para las chinas que no tienen la 858; la 1252, la de Windows. Cada idioma la pide con su número.
 */
export const TABLAS_DE_LETRAS = ['858', '850', '1252'] as const;
export type TablaDeLetras = (typeof TABLAS_DE_LETRAS)[number];

/** La patilla del conector del cajón: la 2 (casi todos), la 5 (algunos) o las dos, por si acaso. */
export type PatillaDelCajon = '2' | '5' | 'las_dos';

/**
 * **El sensor del cajón**: si el cajón dice si está abierto, y cómo. Se aprende al probarlo: con el
 * cajón cerrado se lee, se abre y se vuelve a leer.
 */
export type SensorDelCajon = 'sin_saber' | 'no_tiene' | 'abierto_alto' | 'abierto_bajo';

/** **La huella**: lo que la reconoce aunque cambie de dirección. */
export interface HuellaDeLaImpresora {
  /** En la red: su MAC, «00:26:ab:12:34:56». */
  readonly mac?: string;
  /** En USB: fabricante, modelo y número de serie (si lo tiene). */
  readonly usb?: { readonly vid: string; readonly pid: string; readonly serie: string | null };
  /** En Bluetooth: su dirección. */
  readonly bluetooth?: string;
}

export interface ComoSeLeHabla {
  readonly idioma: IdiomaDeLaImpresora;
  readonly letras: LetrasDeLaImpresora;
  readonly tabla: TablaDeLetras;
  readonly cajon: { readonly patilla: PatillaDelCajon; readonly sensor: SensorDelCajon };
  readonly huella: HuellaDeLaImpresora;
  /**
   * **Saca bien una imagen** (0218): se vio en su prueba, donde la línea 2 va dibujada. Sin decirlo, no se
   * sabe (las de antes de la 1.10.0), y lo que hay que tachar le va escrito («ANTES: poco hecho»).
   */
  readonly imagenes?: true;
  /** El tamaño de sus pegatinas, si las saca (0238). */
  readonly pegatina?: TamanoDePegatina;
}

/** **Lo de antes de la 1.10.0**: toda impresora era ESC/POS, en letra, con la 858 y las dos patillas. */
export const COMO_DE_SIEMPRE: ComoSeLeHabla = {
  idioma: 'escpos',
  letras: 'texto',
  tabla: '858',
  cajon: { patilla: 'las_dos', sensor: 'sin_saber' },
  huella: {},
};

const uno = <T extends string>(lista: readonly T[], valor: unknown, siNo: T): T =>
  typeof valor === 'string' && (lista as readonly string[]).includes(valor) ? (valor as T) : siNo;

const MAC = /^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/;
const HEX4 = /^[0-9a-f]{4}$/;

/** «00-26-AB-12-34-56» → «00:26:ab:12:34:56». Nula si no lo es. */
export function laMacLimpia(mac: string): string | null {
  const limpia = mac.trim().toLowerCase().replace(/-/g, ':');
  return MAC.test(limpia) && limpia !== '00:00:00:00:00:00' && limpia !== 'ff:ff:ff:ff:ff:ff'
    ? limpia
    : null;
}

/** El tamaño guardado, si es uno que se puede imprimir. */
function laPegatinaDe(valor: unknown): { readonly pegatina?: TamanoDePegatina } {
  if (typeof valor !== 'object' || valor === null) return {};
  const { anchoMm, altoMm } = valor as { anchoMm?: unknown; altoMm?: unknown };
  if (typeof anchoMm !== 'number' || typeof altoMm !== 'number') return {};
  return valeEseTamano({ anchoMm, altoMm }) ? { pegatina: { anchoMm, altoMm } } : {};
}

/**
 * **Lo que hay en `impresora.como`, leído sin fiarse**: lo que falte o no se entienda, como siempre.
 * Así una caja de antes, o un valor raro, nunca dejan de imprimir.
 */
export function leerElComo(valor: unknown): ComoSeLeHabla {
  if (typeof valor !== 'object' || valor === null) return COMO_DE_SIEMPRE;
  const v = valor as Record<string, unknown>;
  const cajon = (typeof v['cajon'] === 'object' && v['cajon'] !== null ? v['cajon'] : {}) as Record<
    string,
    unknown
  >;
  const h = (typeof v['huella'] === 'object' && v['huella'] !== null ? v['huella'] : {}) as Record<
    string,
    unknown
  >;
  const huella: {
    mac?: string;
    usb?: NonNullable<HuellaDeLaImpresora['usb']>;
    bluetooth?: string;
  } = {};
  const mac = typeof h['mac'] === 'string' ? laMacLimpia(h['mac']) : null;
  if (mac !== null) huella.mac = mac;
  const usb = h['usb'];
  if (typeof usb === 'object' && usb !== null) {
    const u = usb as Record<string, unknown>;
    const vid = typeof u['vid'] === 'string' ? u['vid'].toLowerCase() : '';
    const pid = typeof u['pid'] === 'string' ? u['pid'].toLowerCase() : '';
    if (HEX4.test(vid) && HEX4.test(pid)) {
      const serie = typeof u['serie'] === 'string' && u['serie'] !== '' ? u['serie'] : null;
      huella.usb = { vid, pid, serie: serie === null ? null : serie.slice(0, 80) };
    }
  }
  const bt = typeof h['bluetooth'] === 'string' ? laMacLimpia(h['bluetooth']) : null;
  if (bt !== null) huella.bluetooth = bt;
  return {
    idioma: uno(IDIOMAS_DE_LA_IMPRESORA, v['idioma'], COMO_DE_SIEMPRE.idioma),
    letras: uno(['texto', 'imagen'] as const, v['letras'], COMO_DE_SIEMPRE.letras),
    tabla: uno(TABLAS_DE_LETRAS, v['tabla'], COMO_DE_SIEMPRE.tabla),
    cajon: {
      patilla: uno(['2', '5', 'las_dos'] as const, cajon['patilla'], 'las_dos'),
      sensor: uno(
        ['sin_saber', 'no_tiene', 'abierto_alto', 'abierto_bajo'] as const,
        cajon['sensor'],
        'sin_saber',
      ),
    },
    huella,
    // Las letras solo se guardan al contestar «¿Qué ves?», y todas las respuestas que siguen dicen que la
    // línea dibujada se lee.
    ...(v['imagenes'] === true || typeof v['letras'] === 'string'
      ? { imagenes: true as const }
      : {}),
    ...laPegatinaDe(v['pegatina']),
  };
}

// ── El papel ──────────────────────────────────────────────────────────────────

/** 58 mm (32 columnas), 76 mm (40, las de impacto de cocina) y 80 mm (48). */
export const ANCHOS_DEL_PAPEL = [58, 76, 80] as const;
export type AnchoDelPapel = (typeof ANCHOS_DEL_PAPEL)[number];

export function elAncho(mm: number): AnchoDelPapel {
  return mm === 58 ? 58 : mm === 76 ? 76 : 80;
}

/** Las columnas con la letra normal. */
export function lasColumnas(mm: AnchoDelPapel): number {
  return mm === 58 ? 32 : mm === 76 ? 40 : 48;
}

/**
 * **Los puntos de ancho** que se imprimen como imagen (a 203 ppp, 8 por milímetro): 576 en el papel de
 * 80, 384 en el de 58. El de 76 es de las de impacto, que no imprimen imágenes: como el de 58, que cabe.
 */
export function losPuntosDeAncho(mm: AnchoDelPapel): number {
  return mm === 80 ? 576 : 384;
}

// ── Por el nombre ─────────────────────────────────────────────────────────────

/**
 * **El idioma por el nombre que dice de sí misma** (su web, Windows o el USB). `conocida`: una marca
 * que habla su idioma sin sorpresas, a la que no se le pregunta «¿Qué ves?» en la prueba.
 */
export function elIdiomaPorElNombre(nombre: string | null): {
  readonly idioma: IdiomaDeLaImpresora;
  readonly conocida: boolean;
  readonly impacto: boolean;
} {
  const n = (nombre ?? '').toLowerCase();
  // Las de impacto de cocina: TM-U220/U230/U295, SP700, SRP-275/270, CBM-910.
  const impacto = /tm-?u\d{3}|\bsp7\d\d|srp-?27\d|cbm-?9\d\d/.test(n);
  if (/\bql-?\d{3,4}/.test(n)) return { idioma: 'brother_ql', conocida: true, impacto: false };
  if (/\btsc\b|\btspl\b|\b(te|tdp|ttp|da|dh)-?2\d\d\b|\bxp-?(3[56]\d|4\d\d)b?\b/.test(n)) {
    return { idioma: 'tspl', conocida: true, impacto: false };
  }
  if (/tsp-?1\d\d|tsp143|futureprnt/.test(n)) {
    return { idioma: 'star_grafico', conocida: true, impacto: false };
  }
  if (/\bstar\b|tsp-?\d|\bsp7\d\d|mc-?print|\bmpop\b|\bsm-[slt]\d/.test(n)) {
    return { idioma: 'star_linea', conocida: true, impacto };
  }
  if (
    /epson|\btm-[a-z]?\d|bixolon|\bsrp-|citizen|\bct-[se]\d|\bcustom\b|\bkube\b|sewoo|\blk-t|posiflex|sam4s|ellix/.test(
      n,
    )
  ) {
    return { idioma: 'escpos', conocida: true, impacto };
  }
  return { idioma: 'escpos', conocida: false, impacto };
}

/** Si por su nombre es de las que solo sacan pegatinas, hable el idioma que hable. */
export function pareceDePegatinas(nombre: string | null): boolean {
  const n = (nombre ?? '').toLowerCase();
  return (
    (IDIOMAS_DE_PEGATINAS as readonly string[]).includes(elIdiomaPorElNombre(nombre).idioma) ||
    /\bdymo\b|labelwriter|\blabel\b|etiqueta|\bzebra\b|\bz[dt]\d{3}\b|\bgk\d{3}|munbyn|\bgodex\b/.test(
      n,
    )
  );
}

/** Los idiomas que se prueban, en orden, cuando en la prueba «no ha salido nada». */
export function elIdiomaSiguiente(
  probados: readonly IdiomaDeLaImpresora[],
): IdiomaDeLaImpresora | null {
  const orden: readonly IdiomaDeLaImpresora[] = ['escpos', 'star_linea', 'star_grafico'];
  return orden.find((i) => !probados.includes(i)) ?? null;
}

/** **Por dónde va, en palabras**, para Ajustes: nunca la dirección (Anexo 6.8). */
export function porDondeVa(camino: CaminoDeLaImpresora, porWifi = false): string {
  switch (camino) {
    case 'red':
      return porWifi ? 'por wifi' : 'por la red';
    case 'usb':
      return 'por USB';
    case 'windows':
      return 'por Windows';
    case 'serie':
      return 'por el puerto serie';
    case 'opos':
      return 'en el TPV';
    case 'integrada':
      return 'en el aparato';
    case 'bluetooth':
      return 'por Bluetooth';
  }
}
