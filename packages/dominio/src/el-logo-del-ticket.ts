import type { AnchoDelPapel, CaminoDeLaImpresora, ComoSeLeHabla } from './como-se-imprime.ts';

/**
 * **El logo del local en el ticket y en la factura** (0277, 3, y 0278): cuánto mide, dónde va y los puntos que
 * imprime la impresora.
 *
 * Los puntos se sacan **al guardarlo en Ajustes**, una vez para cada ancho de papel, y la caja los tiene en su
 * disco: al cobrar no se pide ni se calcula nada. Si no los tiene, o la impresora no saca imágenes, el ticket sale
 * sin logo y a tiempo.
 */

export const TAMANOS_DEL_LOGO = ['pequeno', 'mediano', 'grande'] as const;
export type TamanoDelLogo = (typeof TAMANOS_DEL_LOGO)[number];

/** «Arriba» es encima del nombre del local y **debajo del QR de Hacienda**, que va siempre el primero. */
export const SITIOS_DEL_LOGO = ['arriba', 'al_final'] as const;
export type SitioDelLogo = (typeof SITIOS_DEL_LOGO)[number];

/** El papel de 76 mm es de las de impacto, que no imprimen imágenes. */
export type PapelConLogo = 58 | 80;

/** El lado del cuadro en el que cabe el logo, en milímetros: se ajusta al más largo de los suyos. */
export const MM_DEL_LOGO: Readonly<Record<PapelConLogo, Readonly<Record<TamanoDelLogo, number>>>> =
  {
    80: { pequeno: 18, mediano: 30, grande: 44 },
    58: { pequeno: 16, mediano: 26, grande: 38 },
  };

/** Los puntos de un logo: filas de `anchoEnBytes` bytes en base64; el bit más alto es el de la izquierda. */
export interface PuntosDelLogo {
  readonly anchoEnBytes: number;
  readonly alto: number;
  readonly filas: string;
}

/** Lo que guarda la caja, y lo que lleva dentro el papel de «Probarlo». */
export interface ElLogoDelTicket {
  readonly sitio: SitioDelLogo;
  readonly para80: PuntosDelLogo;
  readonly para58: PuntosDelLogo;
}

/** El más grande: 44 mm a 8 puntos. */
const ANCHO_MAXIMO_EN_BYTES = 44;
const ALTO_MAXIMO = 352;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

/** Cuántos bytes lleva un base64, sin abrirlo. */
function losBytesDe(base64: string): number {
  const relleno = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return (base64.length / 4) * 3 - relleno;
}

/**
 * Si los puntos cuadran con lo que dicen medir. **Ni uno de más ni de menos**: a la impresora se le dice cuántos
 * van, y lo que sobrara lo leería como letras o como órdenes.
 */
export function sonPuntosDelLogo(valor: unknown): valor is PuntosDelLogo {
  if (typeof valor !== 'object' || valor === null) return false;
  const { anchoEnBytes, alto, filas } = valor as Record<string, unknown>;
  return (
    Number.isInteger(anchoEnBytes) &&
    Number.isInteger(alto) &&
    typeof filas === 'string' &&
    (anchoEnBytes as number) >= 1 &&
    (anchoEnBytes as number) <= ANCHO_MAXIMO_EN_BYTES &&
    (alto as number) >= 1 &&
    (alto as number) <= ALTO_MAXIMO &&
    filas.length % 4 === 0 &&
    BASE64.test(filas) &&
    losBytesDe(filas) === (anchoEnBytes as number) * (alto as number)
  );
}

/** El logo, leído sin fiarse: nulo si algo no cuadra. */
export function leerElLogoDelTicket(valor: unknown): ElLogoDelTicket | null {
  if (typeof valor !== 'object' || valor === null) return null;
  const { sitio, para80, para58 } = valor as Record<string, unknown>;
  if (!(SITIOS_DEL_LOGO as readonly unknown[]).includes(sitio)) return null;
  if (!sonPuntosDelLogo(para80) || !sonPuntosDelLogo(para58)) return null;
  return { sitio: sitio as SitioDelLogo, para80, para58 };
}

/**
 * **Por qué no sale el logo por una impresora**, o nulo si sale:
 *
 *   · `no_puede`     las de impacto no imprimen imágenes, y por el puerto serie tardarían un minuto
 *   · `sin_probar`   es de antes de la caja 1.10.0 y no pasó la prueba de las letras: no se sabe si las imprime
 */
export type PorQueNoSaleElLogo = 'no_puede' | 'sin_probar';

export function porQueNoSaleElLogo(
  como: ComoSeLeHabla,
  ancho: AnchoDelPapel,
  camino: CaminoDeLaImpresora,
): PorQueNoSaleElLogo | null {
  if (ancho === 76 || camino === 'serie' || camino === 'opos' || como.pegatina !== undefined) {
    return 'no_puede';
  }
  const lasImprime =
    como.idioma === 'controlador' || como.idioma === 'star_grafico' || como.imagenes === true;
  return lasImprime ? null : 'sin_probar';
}

// ── De la imagen a los puntos ─────────────────────────────────────────────────

/** Ocho puntos por milímetro: 203 ppp, las de 58 y las de 80 mm. */
const PUNTOS = 8;

/**
 * Lo que mide el logo en puntos, en su papel y su tamaño: el lienzo, con el ancho de ocho en ocho, y lo que ocupa
 * el dibujo dentro, centrado.
 */
export function loQueMideElLogo(
  ancho: number,
  alto: number,
  papel: PapelConLogo,
  tamano: TamanoDelLogo,
): { readonly ancho: number; readonly alto: number; readonly delDibujo: number } {
  const lado = MM_DEL_LOGO[papel][tamano] * PUNTOS;
  const escala = lado / Math.max(ancho, alto, 1);
  const delDibujo = Math.max(1, Math.floor(ancho * escala));
  return {
    ancho: Math.ceil(delDibujo / 8) * 8,
    alto: Math.max(1, Math.floor(alto * escala)),
    delDibujo,
  };
}

/** Por encima de esto, en el papel no se distingue del blanco. */
const CASI_BLANCO = 235;

/**
 * **El logo en puntos negros**, como sale en el papel: con la difusión de Floyd y Steinberg, que hace los grises
 * con puntos sueltos. `rgba` es la imagen **ya a su medida** (`loQueMideElLogo`), con su transparencia.
 *
 * Un logo blanco sobre transparente, hecho para un fondo oscuro, en el papel no se vería: sale su silueta en
 * negro. Nulo si no queda nada que imprimir.
 */
export function elLogoEnPuntos(
  rgba: ArrayLike<number>,
  ancho: number,
  alto: number,
): Uint8Array | null {
  const total = ancho * alto;
  const gris = new Float32Array(total);
  let seVe = 0;
  let conTinta = 0;
  for (let i = 0; i < total; i++) {
    const a = (rgba[i * 4 + 3] ?? 0) / 255;
    const luz =
      0.299 * (rgba[i * 4] ?? 0) + 0.587 * (rgba[i * 4 + 1] ?? 0) + 0.114 * (rgba[i * 4 + 2] ?? 0);
    gris[i] = 255 - a * (255 - luz);
    if (a > 0.5) {
      seVe += 1;
      if (luz < CASI_BLANCO) conTinta += 1;
    }
  }
  if (seVe === 0) return null;
  // Casi todo lo que se ve es blanco: su silueta, si tiene fondo transparente; si no, no hay nada que sacar.
  if (conTinta < seVe * 0.01) {
    if (seVe > total * 0.97) return null;
    for (let i = 0; i < total; i++) gris[i] = 255 - (rgba[i * 4 + 3] ?? 0);
  }

  const enBytes = ancho / 8;
  const filas = new Uint8Array(enBytes * alto);
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const i = y * ancho + x;
      const antes = gris[i] ?? 255;
      const negro = antes < 128;
      if (negro)
        filas[y * enBytes + (x >> 3)] = (filas[y * enBytes + (x >> 3)] ?? 0) | (0x80 >> (x & 7));
      const error = antes - (negro ? 0 : 255);
      const reparte = (j: number, parte: number) => {
        gris[j] = (gris[j] ?? 255) + (error * parte) / 16;
      };
      if (x + 1 < ancho) reparte(i + 1, 7);
      if (y + 1 < alto) {
        if (x > 0) reparte(i + ancho - 1, 3);
        reparte(i + ancho, 5);
        if (x + 1 < ancho) reparte(i + ancho + 1, 1);
      }
    }
  }
  return filas;
}
