/**
 * @estook/documentos · las plantillas de los documentos de Estook (0068).
 *
 * Cada documento es una página HTML hecha con la misma base: la cabecera con el logo
 * y el color del local, la letra de la app incrustada, las tablas y el pie. **Aquí no
 * se hace ningún PDF**: lo hace el servidor con su motor (regla 7), y nunca el
 * navegador de quien lo pide.
 */
export {
  COLOR_DE_ESTOOK,
  colorSeguro,
  conDebajo,
  escapar,
  lasCifras,
  lasFrases,
  paginaDelDocumento,
  pieDelDocumento,
  unaMarca,
  unaNota,
  unaTabla,
  unParrafo,
  unTitulo,
  type CifraDelDocumento,
  type Columna,
  type Documento,
  type MarcaDelDocumento,
} from './base.ts';
export { documentoDelInforme, type DatosDelInforme, type LineaDelSemaforo } from './informe.ts';
export {
  documentoDelRegistro,
  type CorreccionEnElRegistro,
  type DatosDelRegistro,
  type FilaDelRegistro,
  type TotalDelRegistro,
} from './registro-de-jornada.ts';
export { documentoDeLaGestoria, type DatosDeLaGestoria } from './la-gestoria.ts';
export { unCalc, unExcel, unZip, type UnFichero } from './hojas-de-calculo.ts';
export {
  documentoDeLasHoras,
  type DatosDeLasHoras,
  type HorasDeUnaPersona,
} from './resumen-de-horas.ts';
export {
  documentoDeMiHorario,
  documentoDelHorario,
  type DatosDeMiHorario,
  type DatosDelHorario,
  type DiaDeMiHorario,
  type DiaDelHorario,
  type FilaDelHorario,
  type GrupoDelHorario,
} from './horario.ts';
export {
  documentoDeLaFicha,
  documentoDeLasFichas,
  type DatosDeLaFicha,
  type DatosDeLasFichas,
  type IngredienteEnPapel,
} from './ficha.ts';
export {
  documentoDelMenu,
  type DatosDelMenu,
  type PlatoDelMenuEnPapel,
  type SeccionDelMenuEnPapel,
} from './menu.ts';
export { documentoDeLaComision, type DatosDeLaComision } from './la-comision.ts';
export { documentoDeLaCompra, type DatosDeLaCompra } from './compra.ts';
export { documentoDelPedido, type DatosDelPedido } from './pedido.ts';
export { documentoDeLaDeclaracion, type DeclaracionResponsable } from './declaracion.ts';
export { MONTSERRAT_WOFF2_BASE64 } from './letra.ts';

export const PAQUETE = '@estook/documentos' as const;
export { documentoDeLaFactura, type LaFacturaEnA4 } from './factura.ts';
export { documentoDelZ, type DatosDelZ } from './cierre-de-caja.ts';
export {
  cartelDeAlergenos,
  hojaDeAlergenos,
  type DatosDelCartelDeAlergenos,
  type DatosDeLaHojaDeAlergenos,
  type PlatoDeLaHojaDeAlergenos,
} from './alergenos.ts';
export { cartelDeEnvases, type DatosDelCartelDeEnvases } from './envases.ts';
export {
  documentoParaSanidad,
  hojaDeUnLote,
  type ApartadoEnPapel,
  type BloqueEnPapel,
  type DatosDeLaHojaDeUnLote,
  type DatosParaSanidad,
  type FilaEnPapel,
} from './appcc-sanidad.ts';
export { DIBUJO_DEL_ALERGENO } from './dibujos-de-los-alergenos.ts';
