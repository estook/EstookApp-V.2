import { encode } from 'uqr';
import {
  lasColumnas,
  losPuntosDeAncho,
  type Alineacion,
  type AnchoDelPapel,
  type CaminoDeLaImpresora,
  type ComoSeLeHabla,
  type ElLogoDelTicket,
  type IdiomaDeLaImpresora,
  type LoQueSeDibuja,
  type PapelCompuesto,
  type PatillaDelCajon,
  type PuntosDelLogo,
  type SensorDelCajon,
  type TablaDeLetras,
  type TamanoDeLetra,
  type TamanoDePegatina,
  IDIOMAS_DE_PEGATINAS,
} from '@estook/dominio';
import {
  aEscPos,
  elCajonEnEscPos,
  elModuloDelQr,
  enDosColumnas,
  enLineas,
  ESC_T_DE_LA_TABLA,
  llevaEncimaElLogo,
  losPuntosEnEscPos,
  PUNTOS_POR_MM,
  type ComoEsLaImpresora,
} from './escpos.ts';
import { aStarLinea, elCajonEnStarGrafico, elCajonEnStarLinea, laImagenEnStar } from './star.ts';
import { enLaTabla } from './letras.ts';
import type { Dibujo } from './dibujo.ts';
import { elLogoCentrado, elLogoQueSale, type ElLogoQueSale } from './logo.ts';
import { losPuntosDeLaPegatina, type PegatinaParaDibujar } from './pegatinas.ts';

export type { Dibujo } from './dibujo.ts';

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
/** «media» solo se dibuja (0218): 1,25 veces la normal. La misma cuenta, en `Ayudante.cs`. */
type TamanoDibujado = TamanoDeLetra | 'media';
const VECES: Record<TamanoDibujado, number> = { normal: 1, media: 1.25, doble: 2, grande: 3 };

export function laImpresoraDe(como: ComoSeLeHabla, ancho: AnchoDelPapel): ComoEsLaImpresora {
  return { columnas: lasColumnas(ancho), tabla: como.tabla, patilla: como.cajon.patilla };
}

// ── Lo que se dibuja ──────────────────────────────────────────────────────────

/** Un renglón del papel dibujado: una línea de letra (ya partida a su ancho), una raya o el QR. */
export type Renglon =
  | {
      readonly tipo: 'texto';
      readonly texto: string;
      readonly tamano: TamanoDibujado;
      readonly negrita: boolean;
      readonly negativo: boolean;
      readonly alinear: Alineacion;
      /** En negro de lado a lado del papel, no solo detrás de las letras (0218). */
      readonly banda?: true;
      /** Las letras tachadas, de la primera a la última sin incluir (0218). */
      readonly tachado?: { readonly desde: number; readonly hasta: number };
    }
  /** La mesa que cambia de sitio (0218): «4» tachado, una flecha y «7», tan grandes como quepan. */
  | { readonly tipo: 'cambio_de_mesa'; readonly de: string; readonly a: string }
  /** Discontinua, en los papeles que se dibujan por llevar algo tachado (0218). */
  | { readonly tipo: 'raya'; readonly discontinua?: true }
  | {
      readonly tipo: 'qr';
      /** Una fila por módulo: «1» negro, «0» blanco. */
      readonly filas: readonly string[];
      readonly puntosPorModulo: number;
    }
  /** El logo del local, en puntos y centrado (0280). Si no se puede pintar, queda su hueco. */
  | ({ readonly tipo: 'logo' } & PuntosDelLogo);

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

/** Si alguna pieza sale de otra manera al dibujarla: lo tachado de un cambio (0218). */
function llevaAlgoDibujado(papel: PapelCompuesto): boolean {
  return papel.piezas.some((p) => p.tipo === 'texto' && p.siSeDibuja !== undefined);
}

/** Lo que se dibuja en lugar de su texto (0218), partido a su ancho. */
function loDibujado(d: LoQueSeDibuja, columnas: number): Renglon[] {
  if (d.tipo === 'cambio_de_mesa') return [d];
  const tamano = d.tamano ?? 'normal';
  const margen = d.margen ?? 0;
  const ancho = Math.max(1, Math.floor(columnas / VECES[tamano]) - margen);
  let tachadas = d.tachado === 'entero' ? Number.POSITIVE_INFINITY : (d.tachado ?? 0);
  return enLineas(d.texto, ancho).map((linea): Renglon => {
    const hasta = Math.min(linea.length, tachadas);
    // La letra que se come el salto de línea también cuenta.
    tachadas = Math.max(0, tachadas - linea.length - 1);
    return {
      tipo: 'texto',
      texto: `${' '.repeat(margen)}${linea}`,
      tamano,
      negrita: d.negrita === true,
      negativo: d.negativo === true,
      alinear: d.alinear ?? 'izquierda',
      ...(d.banda === true ? { banda: true as const } : {}),
      ...(hasta > 0 ? { tachado: { desde: margen, hasta: margen + hasta } } : {}),
    };
  });
}

/**
 * **El papel, listo para dibujar**: las mismas líneas que en letra (partidas a las mismas columnas),
 * en trozos hasta cada corte. Así se ve igual que en letra, en cualquier impresora.
 */
export function paraDibujar(
  papel: PapelCompuesto,
  ancho: AnchoDelPapel,
  logo: ElLogoQueSale | null = null,
): PapelParaDibujar {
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
    if (logo !== null && llevaEncimaElLogo(pieza, logo.sitio)) {
      renglones.push({ tipo: 'logo', ...logo.puntos });
    }
    switch (pieza.tipo) {
      case 'texto': {
        if (pieza.siSeDibuja !== undefined) {
          if (pieza.siSeDibuja !== null) renglones.push(...loDibujado(pieza.siSeDibuja, columnas));
          break;
        }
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
        renglones.push(
          llevaAlgoDibujado(papel) ? { tipo: 'raya', discontinua: true } : { tipo: 'raya' },
        );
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

const CORTAR_EN_ESCPOS = [ESC, 0x64, 4, GS, 0x56, 0x42, 0x00];

/** **La imagen en ESC/POS** (`GS v 0`), en tandas, con su corte y su cajón. */
export function laImagenEnEscPos(
  trozos: readonly (Dibujo & { readonly cortar: boolean; readonly cajon: boolean })[],
  patilla: PatillaDelCajon = 'las_dos',
): Uint8Array {
  const bytes: number[] = [ESC, 0x40];
  for (const trozo of trozos) {
    for (const byte of losPuntosEnEscPos(trozo)) bytes.push(byte);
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
 *   · `imagen`  la caja lo dibuja y lo envuelve con `laImagenEn`; `siNoSeDibuja`, lo mismo en letra
 *              por si no se pudiera (0218)
 *   · `pagina`  la caja lo dibuja y lo imprime por el controlador de Windows
 *   · `pegatina`         la caja la dibuja entera y la envuelve en el idioma de la impresora (0238)
 *   · `pegatina_pagina`  la caja la imprime por el controlador de Windows, en papel de su tamaño
 *   · `nada`    no hay nada que hacer: abrir el cajón de una de oficina, que no tiene, o un papel que
 *              esa impresora no saca
 */
export type ComoSeManda =
  | { readonly como: 'bytes'; readonly bytes: Uint8Array }
  | {
      readonly como: 'imagen';
      readonly papel: PapelParaDibujar;
      readonly siNoSeDibuja?: Uint8Array;
    }
  | { readonly como: 'pagina'; readonly papel: PapelParaDibujar }
  | {
      readonly como: 'pegatina';
      readonly pegatina: PegatinaParaDibujar;
      readonly tamano: TamanoDePegatina;
      readonly cuantas: number;
    }
  | {
      readonly como: 'pegatina_pagina';
      readonly escrita: PegatinaParaDibujar['escrita'];
      readonly tamano: TamanoDePegatina;
      readonly cuantas: number;
    }
  | { readonly como: 'nada'; readonly porque: string };

/** Si el papel es solo abrir el cajón (`abrirElCajonEnPapel`). */
export function esSoloElCajon(papel: PapelCompuesto): boolean {
  return papel.piezas.length > 0 && papel.piezas.every((p) => p.tipo === 'cajon');
}

/**
 * **Si un papel que lleva algo tachado se dibuja en una impresora que va en letra** (0218). Solo donde es
 * seguro: la que en su prueba sacó bien la línea dibujada, que no es de impacto (la de 76 mm no imprime
 * imágenes) ni va por el puerto serie (una imagen tardaría un minuto). En las demás, «ANTES» y «AHORA».
 */
function seDibujaElTachado(
  papel: PapelCompuesto,
  como: ComoSeLeHabla,
  ancho: AnchoDelPapel,
  camino: CaminoDeLaImpresora,
): boolean {
  return como.imagenes === true && ancho !== 76 && camino !== 'serie' && llevaAlgoDibujado(papel);
}

export function comoSeManda(
  papel: PapelCompuesto,
  como: ComoSeLeHabla,
  ancho: AnchoDelPapel,
  camino: CaminoDeLaImpresora = 'red',
  elDeLaCaja: ElLogoDelTicket | null = null,
): ComoSeManda {
  const patilla = como.cajon.patilla;
  if (papel.pegatina !== undefined) {
    // El tamaño de ahora, y no el de cuando se pidió: puede haber cambiado de rollo.
    const { escrita, cuantas } = papel.pegatina;
    const tamano = como.pegatina;
    if (tamano === undefined) return { como: 'nada', porque: 'Esta impresora no saca pegatinas' };
    if (como.idioma === 'controlador') return { como: 'pegatina_pagina', escrita, tamano, cuantas };
    const puntos = losPuntosDeLaPegatina(como.idioma, tamano);
    if (puntos === null) return { como: 'nada', porque: 'No hay rollo de ese ancho' };
    return { como: 'pegatina', pegatina: { escrita, ...puntos }, tamano, cuantas };
  }
  if (
    como.pegatina !== undefined ||
    (IDIOMAS_DE_PEGATINAS as readonly IdiomaDeLaImpresora[]).includes(como.idioma)
  ) {
    return { como: 'nada', porque: 'Esta impresora solo saca pegatinas' };
  }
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
      case 'brother_ql':
      case 'tspl':
        return { como: 'nada', porque: 'Esta impresora no tiene cajón' };
    }
  }
  const logo = elLogoQueSale(papel, elDeLaCaja, como, ancho, camino);
  const dibujado = () => paraDibujar(papel, ancho, logo);
  if (como.idioma === 'controlador') return { como: 'pagina', papel: dibujado() };
  if (como.idioma === 'star_grafico' || como.letras === 'imagen') {
    return { como: 'imagen', papel: dibujado() };
  }
  const enLetra =
    logo === null ? null : { sitio: logo.sitio, dibujo: elLogoCentrado(logo.puntos, ancho) };
  const impresora = laImpresoraDe(como, ancho);
  const bytes =
    como.idioma === 'star_linea'
      ? aStarLinea(papel, impresora, enLetra)
      : aEscPos(papel, impresora, enLetra);
  return seDibujaElTachado(papel, como, ancho, camino)
    ? { como: 'imagen', papel: dibujado(), siNoSeDibuja: bytes }
    : { como: 'bytes', bytes };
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
    // A las de pegatinas no se les prueba la letra: se les imprime una pegatina.
    case 'brother_ql':
    case 'tspl':
      return new Uint8Array();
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
