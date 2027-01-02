import type {
  Alineacion,
  PapelCompuesto,
  PatillaDelCajon,
  PiezaDelPapel,
  TablaDeLetras,
  TamanoDeLetra,
} from '@estook/dominio';
import type { Dibujo } from './dibujo.ts';
import {
  enDosColumnas,
  enLineas,
  laVersionDelQr,
  llevaEncimaElLogo,
  PUNTOS_POR_MM,
} from './escpos.ts';
import type { ComoEsLaImpresora, ElLogoEnLetra } from './escpos.ts';
import { enLaTabla } from './letras.ts';

/**
 * **Las Star en su idioma** (la caja 1.10.0, decisión 0179), sacado de las especificaciones de Star
 * («STAR Line Mode Command Specifications» rev. 1.80 y «STAR Graphic Mode» rev. 2.32):
 *
 *   · **Star Line** (TSP650II, TSP700II, TSP800II, SP700 de cocina, mC-Print3): las mismas cosas que
 *     ESC/POS con otras órdenes. Negrita `ESC E`/`ESC F`, tamaño `ESC i`, alinear `ESC GS a`, negativo
 *     `ESC 4`/`ESC 5`, cortar `ESC d 3`, la tabla con `ESC GS t` (la 858 es la 4; la 1252, la 32), el QR
 *     con `ESC GS y` y **el cajón 1 con `BEL` y el 2 con `SUB`**.
 *   · **Star Graphic** (la familia TSP100): solo imágenes. `ESC * r A` entra, una línea de puntos con
 *     `b n1 n2`, `ESC FF EOT` acaba el papel (con el corte que diga `ESC * r E`) y `ESC * r B` sale. El
 *     cajón, `ESC * r D n NUL` **con el papel ya acabado**: con puntos sin imprimir no se hace caso.
 *     Los números de estas órdenes van en letras ASCII («13»), acabados en NUL.
 */

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;
const BEL = 0x07;
const SUB = 0x1a;

/** ESC GS t n de cada tabla en Star. La 850 no la tienen: va la 858, que es la 850 con el €. */
const TABLA_EN_STAR: Readonly<Record<TablaDeLetras, number>> = { '858': 4, '850': 4, '1252': 32 };

const ALINEAR: Record<Alineacion, number> = { izquierda: 0, centro: 1, derecha: 2 };
/** ESC i alto ancho: cuántas veces más (0 es normal). */
const ESC_I: Record<TamanoDeLetra, number> = { normal: 0, doble: 1, grande: 2 };
const VECES: Record<TamanoDeLetra, number> = { normal: 1, doble: 2, grande: 3 };

/** El cajón en Star Line: el 1 con BEL, el 2 con SUB; sin saber, los dos. */
export function elCajonEnStarLinea(patilla: PatillaDelCajon = 'las_dos'): number[] {
  if (patilla === '2') return [BEL];
  if (patilla === '5') return [SUB];
  return [BEL, SUB];
}

/**
 * **El QR en Star Line** (`ESC GS y`): modelo 2, corrección M, el tamaño del módulo (de 1 a 8 puntos,
 * lo más cerca de los milímetros pedidos sin pasar de 30 a 40 mm) y los datos, centrado.
 */
export function elQrEnStarLinea(contenido: string, milimetros: number): number[] {
  const datos = Array.from(contenido, (letra) => {
    const codigo = letra.charCodeAt(0);
    return codigo < 0x20 || codigo > 0x7e ? 0x3f : codigo;
  });
  const { modulos } = laVersionDelQr(datos.length);
  const mide = (m: number) => (m * modulos) / PUNTOS_POR_MM;
  let modulo = Math.max(1, Math.min(8, Math.floor((milimetros * PUNTOS_POR_MM) / modulos)));
  while (modulo < 8 && mide(modulo) < 30) modulo += 1;
  while (modulo > 1 && mide(modulo) > 40) modulo -= 1;
  return [
    ESC,
    GS,
    0x61,
    1,
    ...[ESC, GS, 0x79, 0x53, 0x30, 2],
    ...[ESC, GS, 0x79, 0x53, 0x31, 1],
    ...[ESC, GS, 0x79, 0x53, 0x32, modulo],
    ...[ESC, GS, 0x79, 0x44, 0x31, 0, datos.length % 256, Math.floor(datos.length / 256)],
    ...datos,
    ...[ESC, GS, 0x79, 0x50],
    LF,
    ESC,
    GS,
    0x61,
    0,
  ];
}

function unaPiezaEnStar(pieza: PiezaDelPapel, impresora: ComoEsLaImpresora): number[] {
  const columnas = impresora.columnas;
  const tabla = impresora.tabla ?? '858';
  const letras = (texto: string) => enLaTabla(texto, tabla);
  switch (pieza.tipo) {
    case 'texto': {
      const tamano = pieza.tamano ?? 'normal';
      const ancho = Math.max(1, Math.floor(columnas / VECES[tamano]));
      const bytes: number[] = [ESC, GS, 0x61, ALINEAR[pieza.alinear ?? 'izquierda']];
      bytes.push(ESC, 0x69, ESC_I[tamano], ESC_I[tamano]);
      bytes.push(ESC, pieza.negrita === true ? 0x45 : 0x46);
      bytes.push(ESC, pieza.negativo === true ? 0x34 : 0x35);
      for (const linea of enLineas(pieza.texto, ancho)) bytes.push(...letras(linea), LF);
      bytes.push(ESC, 0x35, ESC, 0x46, ESC, 0x69, 0, 0, ESC, GS, 0x61, 0);
      return bytes;
    }
    case 'dos_columnas': {
      const bytes: number[] = [ESC, GS, 0x61, 0, ESC, 0x69, 0, 0];
      bytes.push(ESC, pieza.negrita === true ? 0x45 : 0x46);
      for (const linea of enDosColumnas(pieza.izquierda, pieza.derecha, columnas)) {
        bytes.push(...letras(linea), LF);
      }
      bytes.push(ESC, 0x46);
      return bytes;
    }
    case 'raya':
      return [ESC, GS, 0x61, 0, ESC, 0x69, 0, 0, ...letras('-'.repeat(columnas)), LF];
    case 'hueco':
      return Array.from({ length: Math.max(0, Math.min(10, pieza.lineas)) }, () => LF);
    case 'cortar':
      // Avanza hasta la cuchilla y corta dejando una lengüeta.
      return [ESC, 0x64, 3];
    case 'cajon':
      return elCajonEnStarLinea(impresora.patilla);
    case 'qr':
      return elQrEnStarLinea(pieza.contenido, pieza.milimetros);
  }
}

/** **El papel entero, en Star Line**: de cero (`ESC @`), con su tabla, y pieza a pieza. */
export function aStarLinea(
  papel: PapelCompuesto,
  impresora: ComoEsLaImpresora,
  logo: ElLogoEnLetra | null = null,
): Uint8Array {
  const laTabla = [ESC, GS, 0x74, TABLA_EN_STAR[impresora.tabla ?? '858']];
  const bytes: number[] = [ESC, 0x40, ...laTabla];
  for (const pieza of papel.piezas) {
    if (logo !== null && llevaEncimaElLogo(pieza, logo.sitio)) {
      bytes.push(...elLogoEnStarLinea(logo.dibujo), ...laTabla);
    }
    bytes.push(...unaPiezaEnStar(pieza, impresora));
  }
  return Uint8Array.from(bytes);
}

// ── Star Graphic: la imagen ────────────────────────────────────────────────────

/** Un número de las órdenes de Star Graphic: en letras ASCII, acabado en NUL. */
const enLetras = (n: number): number[] => [...Array.from(String(n), (c) => c.charCodeAt(0)), 0];

/** ESC * r D n NUL: el cajón 1, el 2 o los dos. */
export function elCajonEnStarGrafico(patilla: PatillaDelCajon = 'las_dos'): number[] {
  return [ESC, 0x2a, 0x72, 0x44, ...enLetras(patilla === '2' ? 1 : patilla === '5' ? 2 : 3)];
}

/** Las filas de puntos de una imagen, una a una (`b n1 n2`). */
function lasFilas({ filas, anchoEnBytes: ancho }: Dibujo): number[] {
  const bytes: number[] = [];
  const alto = ancho === 0 ? 0 : Math.floor(filas.length / ancho);
  for (let fila = 0; fila < alto; fila++) {
    bytes.push(0x62, ancho % 256, Math.floor(ancho / 256));
    for (let i = 0; i < ancho; i++) bytes.push(filas[fila * ancho + i] ?? 0);
  }
  return bytes;
}

/**
 * **El logo en mitad de un papel en letra** (0280): entra en el modo de imagen, pinta sus filas y vuelve a la
 * letra. Sin `ESC FF EOT`: el papel sigue.
 */
function elLogoEnStarLinea(dibujo: Dibujo): number[] {
  return [
    ...[ESC, 0x2a, 0x72, 0x41],
    ...[ESC, 0x2a, 0x72, 0x50, ...enLetras(0)],
    ...lasFilas(dibujo),
    ...[ESC, 0x2a, 0x72, 0x42],
  ];
}

/**
 * **Una imagen en el modo de imagen de Star** (TSP100, y también las Star Line): las filas de puntos,
 * de `anchoEnBytes` bytes cada una (el bit más alto es el punto de la izquierda). Cada trozo acaba con
 * su corte; el cajón va después, con el papel acabado.
 */
export function laImagenEnStar(
  trozos: readonly {
    readonly filas: Uint8Array;
    readonly anchoEnBytes: number;
    readonly cortar: boolean;
    readonly cajon: boolean;
  }[],
  patilla: PatillaDelCajon = 'las_dos',
): Uint8Array {
  const bytes: number[] = [ESC, 0x2a, 0x72, 0x41];
  // Página continua.
  bytes.push(ESC, 0x2a, 0x72, 0x50, ...enLetras(0));
  for (const trozo of trozos) {
    // 13: avanza hasta la cuchilla y corta con lengüeta; 1: solo avanza, sin cortar.
    bytes.push(ESC, 0x2a, 0x72, 0x45, ...enLetras(trozo.cortar ? 13 : 1));
    const filas = lasFilas(trozo);
    // De uno en uno: un papel largo no cabe en los argumentos de una llamada.
    for (const byte of filas) bytes.push(byte);
    // ESC FF EOT: acaba el papel con lo que diga el modo EOT.
    if (filas.length > 0) bytes.push(ESC, 0x0c, 0x04);
    if (trozo.cajon) bytes.push(...elCajonEnStarGrafico(patilla));
  }
  bytes.push(ESC, 0x2a, 0x72, 0x42);
  return Uint8Array.from(bytes);
}
