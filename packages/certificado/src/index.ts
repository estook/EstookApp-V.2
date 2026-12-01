/**
 * **El certificado del restaurante**, en la caja que firma (T6 · 3, decisión 0158): abrirlo,
 * comprobarlo y preguntar si está revocado. Sin red: las llamadas las hace la caja.
 */

export {
  ElFicheroNoVale,
  abrirElFichero,
  diasQueLeQuedan,
  elNifDelTitular,
  elNifDentro,
  leerCertificado,
  loQueNoCuadra,
  nombreComoRfc4514,
} from './leer.ts';
export type { ElCertificadoLeido, ElFicheroAbierto, LoQueNoCuadra } from './leer.ts';
export { laPreguntaOcsp, leerLaRespuestaOcsp } from './ocsp.ts';
export type { LoQueDiceElEmisor } from './ocsp.ts';
