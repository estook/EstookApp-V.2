/**
 * **El QR de un ticket de «sin envío»** (Orden HAC/1177/2024, arts. 20 y 21).
 *
 * Lleva al cotejo de la AEAT para facturas **no verificables**, con el NIF de quien expide, la
 * serie y el número, la fecha de expedición y el importe total. Las direcciones son las del
 * documento de la AEAT «Detalle de las especificaciones técnicas del código QR de la factura»
 * (v0.5.0, 10-dic-2025, apartado 5.2), leído el 30-nov-2026. La serie va codificada para la URL
 * (su apartado 4: «12345678&G33» → «12345678%26G33»).
 *
 * Y debajo **no va «VERI*FACTU»**: esa frase solo la llevan los tickets que van a Hacienda
 * (art. 20.1.b).
 */

const DIRECCION = {
  pruebas: 'https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQRNoVerifactu',
  real: 'https://www2.agenciatributaria.gob.es/wlpl/TIKE-CONT/ValidarQRNoVerifactu',
} as const;

export interface LoQueLlevaElQr {
  readonly entorno: 'pruebas' | 'real';
  readonly nif: string;
  /** La serie y el número juntos: «T-LUR-2027-000431». */
  readonly numSerie: string;
  /** `dd-mm-aaaa`. */
  readonly fechaExpedicion: string;
  /** Como en el registro: «17.10». */
  readonly importeTotal: string;
}

export function elQrSinEnvio(q: LoQueLlevaElQr): string {
  const parametros = [
    `nif=${encodeURIComponent(q.nif)}`,
    `numserie=${encodeURIComponent(q.numSerie)}`,
    `fecha=${encodeURIComponent(q.fechaExpedicion)}`,
    `importe=${encodeURIComponent(q.importeTotal)}`,
  ].join('&');
  return `${DIRECCION[q.entorno]}?${parametros}`;
}
