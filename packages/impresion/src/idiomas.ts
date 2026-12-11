import { encode } from 'uqr';
import {
  lasColumnas,
  losPuntosDeAncho,
  type Alineacion,
  type AnchoDelPapel,
  type ComoSeLeHabla,
  type IdiomaDeLaImpresora,
  type PapelCompuesto,
  type PatillaDelCajon,
  type SensorDelCajon,
  type TablaDeLetras,
  type TamanoDeLetra,
} from '@estook/dominio';
import {
  aEscPos,
  elCajonEnEscPos,
  elModuloDelQr,
  enDosColumnas,
  enLineas,
  ESC_T_DE_LA_TABLA,
  PUNTOS_POR_MM,
  type ComoEsLaImpresora,
} from './escpos.ts';
import { aStarLinea, elCajonEnStarGrafico, elCajonEnStarLinea, laImagenEnStar } from './star.ts';
import { enLaTabla } from './letras.ts';

/**
 * **Cada impresora en su idioma** (la caja 1.10.0, decisión 0179; `docs/impresoras-y-cajones.md`).
 *
 * El mismo papel compuesto (`PapelCompuesto`) sale por cuatro idiomas:
 *
 *   · **ESC/POS en letra**: Epson y casi todas. Rápido, con la tabla de letras que diga.
 *   · **Star Line en letra**: las Star de siempre.
 *   · **Como imagen**: las Star TSP100, que no tienen letra, y las chinas que no tienen bien la tabla
 *     de letras. La caja dibuja el papel (`paraDibujar`, con la letra de Windows) y aquí se envuelve en
 *     la orden de imagen de cada idioma: `GS v 0` en ESC/POS, el modo de imagen en Star.
 *   · **Por el controlador de Windows** (una de oficina): la caja dibuja el papel y lo imprime como una
 *     página. No tiene cajón.
 */

const ESC = 0x1b;
const GS = 0x1d;
const VECES: Record<TamanoDeLetra, number> = { normal: 1, doble: 2, grande: 3 };

export function laImpresoraDe(como: ComoSeLeHabla, ancho: AnchoDelPapel): ComoEsLaImpresora {
  return { columnas: lasColumnas(ancho), tabla: como.tabla, patilla: como.cajon.patilla };
}

// ── Lo que se dibuja ──────────────────────────────────────────────────────────

/** Un renglón del papel dibujado: una línea de letra (ya partida a su ancho), una raya o el QR. */
export type Renglon =
  | {
      readonly tipo: 'texto';
      readonly texto: string;
      readonly tamano: TamanoDeLetra;
      readonly negrita: boolean;
      readonly negativo: boolean;
      readonly alinear: Alineacion;
    }
  | { readonly tipo: 'raya' }
  | {
      readonly tipo: 'qr';
      /** Una fila por módulo: «1» negro, «0» blanco. */
      readonly filas: readonly string[];
      readonly puntosPorModulo: number;
    };

/** Un trozo del papel hasta su corte, con lo que va después: cortar y abrir el cajón. */
export interface TrozoParaDibujar {
  readonly renglones: readonly Renglon[];
  readonly cortar: boolean;
  readonly cajon: boolean;
}

/** Lo que la caja dibuja con la letra de Windows: `columnas` letras caben en `puntos` de ancho. */
export interface PapelParaDibujar {
  readonly columnas: number;
  readonly puntos: number;
  readonly trozos: readonly TrozoParaDibujar[];
}

const texto = (
  t: string,
  tamano: TamanoDeLetra = 'normal',
  negrita = false,
  negativo = false,
  alinear: Alineacion = 'izquierda',
): Renglon => ({ tipo: 'texto', texto: t, tamano, negrita, negativo, alinear });

/** El QR en módulos, del tamaño que pide la Orden (30 a 40 mm) y sin salirse del papel. */
function elQrDibujado(contenido: string, milimetros: number, puntos: number): Renglon {
  const qr = encode(contenido, { ecc: 'M', border: 0 });
  const lado = qr.data.length;
  const ascii = Array.from(contenido).filter((l) => l.charCodeAt(0) < 0x7f).length;
  let modulo = elModuloDelQr(ascii, milimetros);
  while (modulo > 1 && modulo * lado > puntos) modulo -= 1;
  return {
    tipo: 'qr',
    filas: qr.data.map((fila) => fila.map((negro) => (negro ? '1' : '0')).join('')),
    puntosPorModulo: modulo,
  };
}

/**
 * **El papel, listo para dibujar**: las mismas líneas que en letra (partidas a las mismas columnas),
 * en trozos hasta cada corte. Así se ve igual que en letra, en cualquier impresora.
 */
export function paraDibujar(papel: PapelCompuesto, ancho: AnchoDelPapel): PapelParaDibujar {
  const columnas = lasColumnas(ancho);
  const puntos = losPuntosDeAncho(ancho);
  const trozos: TrozoParaDibujar[] = [];
  let renglones: Renglon[] = [];
  let cajon = false;
  const cerrar = (cortar: boolean) => {
    trozos.push({ renglones, cortar, cajon });
    renglones = [];
    cajon = false;
  };
  for (const pieza of papel.piezas) {
    switch (pieza.tipo) {
      case 'texto': {
        const tamano = pieza.tamano ?? 'normal';
        const anchoEnLetras = Math.max(1, Math.floor(columnas / VECES[tamano]));
        for (const linea of enLineas(pieza.texto, anchoEnLetras)) {
          renglones.push(
            texto(
              linea,
              tamano,
              pieza.negrita === true,
              pieza.negativo === true,
              pieza.alinear ?? 'izquierda',
            ),
          );
        }
        break;
      }
      case 'dos_columnas':
        for (const linea of enDosColumnas(pieza.izquierda, pieza.derecha, columnas)) {
          renglones.push(texto(linea, 'normal', pieza.negrita === true));
        }
        break;
      case 'raya':
        renglones.push({ tipo: 'raya' });
        break;
      case 'hueco':
        for (let i = 0; i < Math.max(0, Math.min(10, pieza.lineas)); i++) renglones.push(texto(''));
        break;
      case 'qr':
        renglones.push(elQrDibujado(pieza.contenido, pieza.milimetros, puntos));
        break;
      case 'cajon':
        cajon = true;
        break;
      case 'cortar':
        cerrar(true);
        break;
    }
  }
  if (renglones.length > 0 || cajon) cerrar(false);
  return { columnas, puntos, trozos };
}

// ── La imagen, en cada idioma ─────────────────────────────────────────────────

/**
 * **Lo dibujado**: filas de puntos, `anchoEnBytes` bytes cada una (el bit más alto es el de la
 * izquierda; 1 es negro). Un dibujo por trozo, en su orden.
 */
export interface Dibujo {
  readonly filas: Uint8Array;
  readonly anchoEnBytes: number;
}

/** Filas por cada `GS v 0`: las chinas con poca memoria no aguantan una imagen entera de golpe. */
const FILAS_POR_TANDA = 128;
const CORTAR_EN_ESCPOS = [ESC, 0x64, 4, GS, 0x56, 0x42, 0x00];

/** **La imagen en ESC/POS** (`GS v 0`), en tandas, con su corte y su cajón. */
export function laImagenEnEscPos(
  trozos: readonly (Dibujo & { readonly cortar: boolean; readonly cajon: boolean })[],
  patilla: PatillaDelCajon = 'las_dos',
): Uint8Array {
  const bytes: number[] = [ESC, 0x40];
  for (const trozo of trozos) {
    const ancho = trozo.anchoEnBytes;
    const alto = ancho === 0 ? 0 : Math.floor(trozo.filas.length / ancho);
    for (let desde = 0; desde < alto; desde += FILAS_POR_TANDA) {
      const filas = Math.min(FILAS_POR_TANDA, alto - desde);
      bytes.push(GS, 0x76, 0x30, 0, ancho % 256, Math.floor(ancho / 256), filas % 256, 0);
      for (let i = desde * ancho; i < (desde + filas) * ancho; i++) bytes.push(trozo.filas[i] ?? 0);
    }
    if (trozo.cortar) bytes.push(...CORTAR_EN_ESCPOS);
    if (trozo.cajon) bytes.push(...elCajonEnEscPos(patilla));
  }
  return Uint8Array.from(bytes);
}

/** La imagen en el idioma de la impresora. */
export function laImagenEn(
  idioma: IdiomaDeLaImpresora,
  dibujos: readonly Dibujo[],
  papel: PapelParaDibujar,
  patilla: PatillaDelCajon,
): Uint8Array {
  const trozos = papel.trozos.map((t, i) => ({
    filas: dibujos[i]?.filas ?? new Uint8Array(),
    anchoEnBytes: dibujos[i]?.anchoEnBytes ?? 0,
    cortar: t.cortar,
    cajon: t.cajon,
  }));
  return idioma === 'escpos' ? laImagenEnEscPos(trozos, patilla) : laImagenEnStar(trozos, patilla);
}

// ── Cómo se manda ─────────────────────────────────────────────────────────────

/**
 * **Cómo sale este papel por esta impresora**:
 *
 *   · `bytes`   ya está: se mandan tal cual (en letra, o solo el cajón)
 *   · `imagen`  la caja lo dibuja y lo envuelve con `laImagenEn`
 *   · `pagina`  la caja lo dibuja y lo imprime por el controlador de Windows
 *   · `nada`    no hay nada que hacer (abrir el cajón de una de oficina, que no tiene)
 */
export type ComoSeManda =
  | { readonly como: 'bytes'; readonly bytes: Uint8Array }
  | { readonly como: 'imagen'; readonly papel: PapelParaDibujar }
  | { readonly como: 'pagina'; readonly papel: PapelParaDibujar }
  | { readonly como: 'nada' };

/** Si el papel es solo abrir el cajón (`abrirElCajonEnPapel`). */
export function esSoloElCajon(papel: PapelCompuesto): boolean {
  return papel.piezas.length > 0 && papel.piezas.every((p) => p.tipo === 'cajon');
}

export function comoSeManda(
  papel: PapelCompuesto,
  como: ComoSeLeHabla,
  ancho: AnchoDelPapel,
): ComoSeManda {
  const patilla = como.cajon.patilla;
  // Solo el cajón no se dibuja: es una orden.
  if (esSoloElCajon(papel)) {
    switch (como.idioma) {
      case 'escpos':
        return { como: 'bytes', bytes: Uint8Array.from([ESC, 0x40, ...elCajonEnEscPos(patilla)]) };
      case 'star_linea':
        return { como: 'bytes', bytes: Uint8Array.from(elCajonEnStarLinea(patilla)) };
      case 'star_grafico':
        return {
          como: 'bytes',
          bytes: Uint8Array.from([
            ...[ESC, 0x2a, 0x72, 0x41],
            ...elCajonEnStarGrafico(patilla),
            ...[ESC, 0x2a, 0x72, 0x42],
          ]),
        };
      case 'controlador':
        return { como: 'nada' };
    }
  }
  if (como.idioma === 'controlador') return { como: 'pagina', papel: paraDibujar(papel, ancho) };
  if (como.idioma === 'star_grafico' || como.letras === 'imagen') {
    return { como: 'imagen', papel: paraDibujar(papel, ancho) };
  }
  const impresora = laImpresoraDe(como, ancho);
  return {
    como: 'bytes',
    bytes: como.idioma === 'star_linea' ? aStarLinea(papel, impresora) : aEscPos(papel, impresora),
  };
}

// ── La prueba de las letras: «¿Qué ves?» ──────────────────────────────────────

/** Lo que dicen las dos líneas de la prueba: lo que se rompe si la tabla no es la buena. */
export const LA_LINEA_DE_LA_PRUEBA = 'Año · 12,50 € · ñ á é í ó ú ¿? ¡!';

/** La línea 2, para dibujar: como imagen sale bien en cualquiera. */
export function laLinea2ParaDibujar(ancho: AnchoDelPapel): PapelParaDibujar {
  return {
    columnas: lasColumnas(ancho),
    puntos: losPuntosDeAncho(ancho),
    trozos: [
      {
        renglones: [texto(`2  ${LA_LINEA_DE_LA_PRUEBA}`, 'normal', true)],
        cortar: true,
        cajon: false,
      },
    ],
  };
}

/**
 * **La prueba de las letras** (0179, «Añadir», paso 2): la línea 1 en letra con esa tabla, y la 2
 * como imagen. Si las dos se leen bien, va en letra; si solo la 2, va como imagen; si no sale nada,
 * se prueba el idioma siguiente. Una Star TSP100 no tiene letra: solo la imagen.
 */
export function laPruebaDeLasLetras(
  idioma: IdiomaDeLaImpresora,
  tabla: TablaDeLetras,
  linea2: Dibujo,
): Uint8Array {
  const linea1 = [...enLaTabla(`1  ${LA_LINEA_DE_LA_PRUEBA}`, tabla), 0x0a];
  const trozo = { ...linea2, cortar: true, cajon: false };
  switch (idioma) {
    case 'escpos':
      return Uint8Array.from([
        ...[ESC, 0x40, ESC, 0x74, ESC_T_DE_LA_TABLA[tabla], ESC, 0x45, 1],
        ...linea1,
        ...[ESC, 0x45, 0, 0x0a],
        ...laImagenEnEscPos([trozo]).slice(2),
      ]);
    case 'star_linea':
      return Uint8Array.from([
        ...aStarLinea({ version: 1, piezas: [] }, { columnas: 48, tabla }),
        ...[ESC, 0x45],
        ...linea1,
        ...[ESC, 0x46, 0x0a],
        ...laImagenEnStar([trozo]),
      ]);
    case 'star_grafico':
    case 'controlador':
      return laImagenEnStar([trozo]);
  }
}

// ── El sensor del cajón ───────────────────────────────────────────────────────

/** El bit del sensor en la respuesta a DLE EOT 1 (`PREGUNTAR_POR_EL_CAJON`). */
const BIT_DEL_SENSOR = 0x04;

/**
 * **Si el cajón está abierto**, por lo que contesta a `PREGUNTAR_POR_EL_CAJON` y lo aprendido. Nulo si
 * no se sabe (sin sensor, o sin aprender).
 */
export function elCajonSegunElSensor(
  respuesta: number,
  sensor: SensorDelCajon,
): 'abierto' | 'cerrado' | null {
  if (sensor !== 'abierto_alto' && sensor !== 'abierto_bajo') return null;
  const alto = (respuesta & BIT_DEL_SENSOR) !== 0;
  return alto === (sensor === 'abierto_alto') ? 'abierto' : 'cerrado';
}

/**
 * **Aprender el sensor** («Añadir», paso 4): se lee con el cajón cerrado, se abre y se vuelve a leer.
 * Si no cambia, el cajón no tiene sensor (o no está enchufado).
 */
export function aprenderElSensor(cerrado: number, abierto: number): SensorDelCajon {
  const antes = (cerrado & BIT_DEL_SENSOR) !== 0;
  const despues = (abierto & BIT_DEL_SENSOR) !== 0;
  if (antes === despues) return 'no_tiene';
  return despues ? 'abierto_alto' : 'abierto_bajo';
}

/** Puntos por milímetro, para quien dibuja. */
export { PUNTOS_POR_MM };
