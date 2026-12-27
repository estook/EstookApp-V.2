import type { ComoSeLeHabla, EtiquetaEscrita, TamanoDePegatina } from '@estook/dominio';
import type { Dibujo } from './dibujo.ts';

/**
 * **Las impresoras de pegatinas** (0238): Brother QL y las que hablan TSPL (TSC y muchas otras).
 *
 * La pegatina se dibuja entera y se manda como imagen: así se ve igual en todas. Las órdenes son las de los
 * manuales de sus fabricantes («Raster Command Reference QL-800/810W/820NWB» y «TSPL/TSPL2 Programming
 * Language»). Cualquier otra sale por su controlador de Windows, con el papel de ese tamaño.
 *
 * **Todavía no se ha probado con ninguna impresora de verdad.**
 */

/** Lo que dibuja la caja: la etiqueta, en tantos puntos. */
export interface PegatinaParaDibujar {
  readonly escrita: EtiquetaEscrita;
  readonly ancho: number;
  readonly alto: number;
}

// ── Brother QL ────────────────────────────────────────────────────────────────

/** 720 agujas a 300 puntos por pulgada: 90 bytes por fila, quepa lo que quepa en el rollo. */
const BYTES_POR_FILA = 90;
const PUNTOS_POR_MM_DE_BROTHER = 300 / 25.4;
/** El rollo continuo deja 3 mm por delante y por detrás; las ya cortadas, los suyos (2.3.3). */
const MARGEN_DEL_CONTINUO = 35;

/** Los rollos de 40 mm o más: lo que se imprime y las agujas que sobran por la derecha (2.3.5). */
const ROLLOS: readonly {
  readonly mm: number;
  readonly puntos: number;
  readonly derecha: number;
}[] = [
  { mm: 62, puntos: 696, derecha: 12 },
  { mm: 54, puntos: 590, derecha: 0 },
  { mm: 50, puntos: 554, derecha: 12 },
];

/** Las que vienen ya cortadas en el rollo, con lo que se imprime de alto (2.3.2, b). */
const YA_CORTADAS: readonly {
  readonly ancho: number;
  readonly alto: number;
  readonly filas: number;
}[] = [
  { ancho: 62, alto: 29, filas: 271 },
  { ancho: 62, alto: 100, filas: 1109 },
];

const yaCortada = (t: TamanoDePegatina) =>
  YA_CORTADAS.find((c) => c.ancho === t.anchoMm && c.alto === t.altoMm);

/** Si hay rollo de Brother de ese ancho. */
export function cabeEnBrother(t: TamanoDePegatina): boolean {
  return ROLLOS.some((r) => r.mm === t.anchoMm) && t.altoMm >= 13;
}

function paraBrother(t: TamanoDePegatina) {
  const rollo = ROLLOS.find((r) => r.mm === t.anchoMm);
  if (rollo === undefined) return null;
  const cortada = yaCortada(t);
  return {
    ...rollo,
    // De ocho en ocho puntos, que es como se manda cada fila.
    ancho: Math.floor(rollo.puntos / 8) * 8,
    alto:
      cortada?.filas ??
      Math.trunc(t.altoMm * PUNTOS_POR_MM_DE_BROTHER + 0.5) - 2 * MARGEN_DEL_CONTINUO,
    margen: cortada === undefined ? MARGEN_DEL_CONTINUO : 0,
  };
}

/** Las filas van al revés: el primer punto es el de la aguja de la derecha. */
function laFilaDeBrother(dibujo: Dibujo, fila: number, derecha: number): Uint8Array {
  const sale = new Uint8Array(BYTES_POR_FILA);
  const puntos = dibujo.anchoEnBytes * 8;
  for (let x = 0; x < puntos; x++) {
    const byte = dibujo.filas[fila * dibujo.anchoEnBytes + (x >> 3)] ?? 0;
    if ((byte & (0x80 >> (x & 7))) === 0) continue;
    const aguja = derecha + (puntos - 1 - x);
    sale[aguja >> 3] = (sale[aguja >> 3] ?? 0) | (0x80 >> (aguja & 7));
  }
  return sale;
}

export function lasPegatinasEnBrother(
  dibujo: Dibujo,
  tamano: TamanoDePegatina,
  cuantas: number,
): Uint8Array {
  const rollo = paraBrother(tamano);
  if (rollo === null) return new Uint8Array();
  const alto = Math.floor(dibujo.filas.length / Math.max(1, dibujo.anchoEnBytes));
  const filas: number[] = [];
  for (let y = 0; y < alto; y++) {
    filas.push(0x67, 0x00, BYTES_POR_FILA, ...laFilaDeBrother(dibujo, y, rollo.derecha));
  }
  const bytes: number[] = [
    // Lo que hubiera a medias se tira, y se empieza de cero en modo de imagen.
    ...Array.from({ length: 400 }, () => 0),
    ...[0x1b, 0x40],
    ...[0x1b, 0x69, 0x61, 0x01],
  ];
  for (let n = 0; n < cuantas; n++) {
    bytes.push(
      // Solo el ancho del rollo: si el que hay puesto es otro, la impresora lo dice en vez de cortarlo mal.
      ...[0x1b, 0x69, 0x7a, 0x04 | 0x40 | 0x80, 0x00, rollo.mm, 0x00],
      ...[alto & 0xff, (alto >> 8) & 0xff, 0x00, 0x00, n === 0 ? 0 : 1, 0x00],
      // Cortar cada una, y también la última.
      ...[0x1b, 0x69, 0x4d, 0x40],
      ...[0x1b, 0x69, 0x41, 0x01],
      ...[0x1b, 0x69, 0x4b, 0x08],
      ...[0x1b, 0x69, 0x64, rollo.margen, 0x00],
      ...[0x4d, 0x00],
    );
    for (const b of filas) bytes.push(b);
    bytes.push(n === cuantas - 1 ? 0x1a : 0x0c);
  }
  return Uint8Array.from(bytes);
}

// ── TSPL ──────────────────────────────────────────────────────────────────────

/** Las de 203 puntos por pulgada, que son casi todas: 8 por milímetro. Las de 300 van por su controlador. */
const PUNTOS_POR_MM_DE_TSPL = 8;
const HUECO_ENTRE_PEGATINAS_MM = 2;

export function lasPegatinasEnTspl(
  dibujo: Dibujo,
  tamano: TamanoDePegatina,
  cuantas: number,
): Uint8Array {
  const letra = (t: string) => Array.from(t).map((c) => c.charCodeAt(0));
  const alto = Math.floor(dibujo.filas.length / Math.max(1, dibujo.anchoEnBytes));
  return Uint8Array.from([
    ...letra(
      [
        `SIZE ${String(tamano.anchoMm)} mm,${String(tamano.altoMm)} mm`,
        `GAP ${String(HUECO_ENTRE_PEGATINAS_MM)} mm,0 mm`,
        'DIRECTION 1',
        'REFERENCE 0,0',
        'CLS',
        `BITMAP 0,0,${String(dibujo.anchoEnBytes)},${String(alto)},0,`,
      ].join('\r\n'),
    ),
    // Aquí el 0 es negro: al revés que en lo dibujado.
    ...Array.from(dibujo.filas, (b) => ~b & 0xff),
    ...letra(`\r\nPRINT 1,${String(cuantas)}\r\n`),
  ]);
}

// ── Cuál y de qué tamaño ──────────────────────────────────────────────────────

/** Los puntos en los que se dibuja. Nulo si esa impresora no admite ese tamaño. */
export function losPuntosDeLaPegatina(
  idioma: ComoSeLeHabla['idioma'],
  tamano: TamanoDePegatina,
): { readonly ancho: number; readonly alto: number } | null {
  if (idioma === 'brother_ql') {
    const rollo = paraBrother(tamano);
    return rollo === null || rollo.alto < 80 ? null : { ancho: rollo.ancho, alto: rollo.alto };
  }
  return {
    ancho: tamano.anchoMm * PUNTOS_POR_MM_DE_TSPL,
    alto: tamano.altoMm * PUNTOS_POR_MM_DE_TSPL,
  };
}
