import {
  deBase64,
  porQueNoSaleElLogo,
  leerElLogoDelTicket,
  losPuntosDeAncho,
  type AnchoDelPapel,
  type CaminoDeLaImpresora,
  type ComoSeLeHabla,
  type ElLogoDelTicket,
  type PapelCompuesto,
  type PuntosDelLogo,
  type SitioDelLogo,
} from '@estook/dominio';
import type { Dibujo } from './dibujo.ts';

/**
 * **El logo del local en el ticket** (0280). El papel dice dónde puede ir (`logoEncima`) y la caja lo pone ahí si
 * lo tiene y la impresora saca imágenes. Si no, el ticket sale como siempre.
 */
export interface ElLogoQueSale {
  readonly sitio: SitioDelLogo;
  readonly puntos: PuntosDelLogo;
}

/** El logo que lleva este papel por esta impresora, o nulo si sale sin él. */
export function elLogoQueSale(
  papel: PapelCompuesto,
  elDeLaCaja: ElLogoDelTicket | null,
  como: ComoSeLeHabla,
  ancho: AnchoDelPapel,
  camino: CaminoDeLaImpresora,
): ElLogoQueSale | null {
  if (porQueNoSaleElLogo(como, ancho, camino) !== null) return null;
  // El de «Probarlo» viaja en el papel; el de cada ticket lo tiene guardado la caja.
  const logo = leerElLogoDelTicket(papel.logo) ?? leerElLogoDelTicket(elDeLaCaja);
  if (logo === null) return null;
  return { sitio: logo.sitio, puntos: ancho === 58 ? logo.para58 : logo.para80 };
}

/** Filas en blanco por encima y por debajo, para que no se pegue a las letras: algo más de un milímetro. */
export const AIRE_DEL_LOGO = 12;

/** Los puntos, centrados en el papel y con su aire. */
export function elLogoCentrado(puntos: PuntosDelLogo, ancho: AnchoDelPapel): Dibujo {
  const suyos = deBase64(puntos.filas);
  const margen = Math.max(0, Math.floor((losPuntosDeAncho(ancho) / 8 - puntos.anchoEnBytes) / 2));
  const anchoEnBytes = margen + puntos.anchoEnBytes;
  const filas = new Uint8Array(anchoEnBytes * (puntos.alto + 2 * AIRE_DEL_LOGO));
  for (let y = 0; y < puntos.alto; y++) {
    filas.set(
      suyos.subarray(y * puntos.anchoEnBytes, (y + 1) * puntos.anchoEnBytes),
      (y + AIRE_DEL_LOGO) * anchoEnBytes + margen,
    );
  }
  return { filas, anchoEnBytes };
}
