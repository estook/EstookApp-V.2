export {
  IMPRESORA_DE_58_MM,
  IMPRESORA_DE_80_MM,
  PUNTOS_POR_MM,
  PREGUNTAR_POR_EL_PAPEL,
  aEscPos,
  elModuloDelQr,
  elQrEnEscPos,
  laVersionDelQr,
  comoEstaElPapel,
  enDosColumnas,
  enLaPagina858,
  enLineas,
} from './escpos.ts';
export type { ComoEsLaImpresora, ComoEstaElPapel } from './escpos.ts';
export { DONDE_SE_DESCARGA, NOMBRE_DEL_PUENTE, elPuenteDeLaCaja } from './puente.ts';
export type {
  ComoSalio,
  ComoEstaElCentro,
  ComoVaLaCaja,
  ComoVaElFirmadorDeLaCaja,
  ImpresoraEncontrada,
  LoQueNoCuadraDelCertificado,
  ResultadoDePonerElCertificado,
  LoQueDiceWindows,
  LoQueNecesitaLaCaja,
  PuenteDeLaCaja,
} from './puente.ts';
export {
  ESC_T_DE_LA_TABLA,
  IMPRESORA_DE_76_MM,
  PREGUNTAR_POR_EL_CAJON,
  elCajonEnEscPos,
} from './escpos.ts';
export { enLaPagina850, enLaPagina1252, enLaTabla } from './letras.ts';
export {
  aStarLinea,
  elCajonEnStarGrafico,
  elCajonEnStarLinea,
  elQrEnStarLinea,
  laImagenEnStar,
} from './star.ts';
export {
  LA_LINEA_DE_LA_PRUEBA,
  aprenderElSensor,
  comoSeManda,
  elCajonSegunElSensor,
  esSoloElCajon,
  laImagenEn,
  laImagenEnEscPos,
  laImpresoraDe,
  laLinea2ParaDibujar,
  laPruebaDeLasLetras,
  paraDibujar,
} from './idiomas.ts';
export type {
  ComoSeManda,
  Dibujo,
  PapelParaDibujar,
  Renglon,
  TrozoParaDibujar,
} from './idiomas.ts';
export type { ComoEstaElCajon, ImpresoraDirecta } from './puente.ts';
export {
  cabeEnBrother,
  lasPegatinasEnBrother,
  lasPegatinasEnTspl,
  losPuntosDeLaPegatina,
} from './pegatinas.ts';
export type { PegatinaParaDibujar } from './pegatinas.ts';
