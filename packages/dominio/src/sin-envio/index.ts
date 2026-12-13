/**
 * **T6 · 3 · Sin envío (NO VERI*FACTU)**: el motor que firma en la caja del local, el mismo en la
 * caja para Windows y en Android (decisión 0158). Sin red y sin base de datos: solo `crypto.subtle`.
 */

export {
  calcularHuella,
  esUnaHuella,
  laCadenaDeUnAlta,
  laCadenaDeUnaAnulacion,
  laCadenaDeUnEvento,
  laHuellaDeUnAlta,
  laHuellaDeUnaAnulacion,
  laHuellaDeUnEvento,
} from './huella.ts';
export type {
  LoQueEntraEnLaHuellaDeUnAlta,
  LoQueEntraEnLaHuellaDeUnaAnulacion,
  LoQueEntraEnLaHuellaDeUnEvento,
} from './huella.ts';
export {
  ESPACIO_DE_LOS_REGISTROS,
  elRegistroDeAlta,
  elRegistroDeAnulacion,
  elSistemaEnXml,
  fechaHoraConHuso,
  laSerieYElNumero,
} from './registro.ts';
export type {
  AltaParaFirmar,
  AnulacionParaFirmar,
  ElEmisor,
  ElRegistroAnterior,
  ElSistemaInformatico,
  RegistroEscrito,
} from './registro.ts';
export {
  ESPACIO_DS,
  ESPACIO_XADES,
  LA_POLITICA_DE_FIRMA,
  aBase64,
  comprobarLaFirma,
  deBase64,
  firmarRegistro,
  laClavePublicaDelCertificado,
} from './firma.ts';
export type { ClaveDeFirma, ComoFirmar, ElFirmante, ResultadoDeLaComprobacion } from './firma.ts';
export {
  CADA_CUANTO_EL_RESUMEN_MS,
  ESPACIO_DE_LOS_EVENTOS,
  MARGEN_DE_LA_HORA_MS,
  NOMBRE_DEL_EVENTO,
  TIPOS_DE_ANOMALIA,
  TIPOS_DE_EVENTO,
  elRegistroDeEvento,
  laHoraDesviadaEnTexto,
  laHoraQueVale,
  tocaElResumen,
} from './eventos.ts';
export type {
  CodigoDeEvento,
  DatosDelEvento,
  ElEventoAnterior,
  EventoEscrito,
  EventoParaFirmar,
  RegistroNombrado,
  TipoDeAnomalia,
  TipoDeEvento,
} from './eventos.ts';
export {
  antesDelSiguiente,
  comprobarLaCadena,
  laHuellaQueDeberiaTener,
  leerRegistro,
} from './cadena.ts';
export type { AnomaliaEncontrada, ComoVaLaCadena, RegistroLeido } from './cadena.ts';
export { elQrSinEnvio } from './qr.ts';
export type { LoQueLlevaElQr } from './qr.ts';
export {
  elTicketDeLaCaja,
  elTicketDeLaCajaEnPapel,
  esSerieSinInternet,
  laSerieSinInternet,
  laDescripcion,
  comoLineaDelPapel,
  losImpuestosDelPapel,
} from './sin-internet.ts';
export type { ElTicketDeLaCaja } from './sin-internet.ts';
