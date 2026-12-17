import {
  PARA_HACIENDA_DEL_TIPO,
  TIPOS_DE_BEBIDA_DE_SERIE,
  losDeSerieQueFaltan,
  type ParaHaciendaDelTipo,
  type TipoDeBebidaDeSerie,
} from '@estook/dominio';

/**
 * **Carta › Bebidas, por tipos** (0185, maqueta 2; 0190, la parte 2).
 *
 * **Un tipo de bebida es una sección de Bebidas**: Cervezas, Refrescos, Cafés e infusiones… Así el
 * TPV, el ticket y los informes no cambian de sitio, y **cambiar una bebida de tipo es cambiarla de
 * sección** (y de página en el TPV). Cada tipo dice qué es para Hacienda y cuándo sale, y **sus
 * bebidas lo heredan**; la distinta, como el carajillo, se cambia en ella.
 *
 * Desde la parte 3 (0190), **las cuentas viven en `@estook/ui`** (la pantalla es la misma en Estook
 * TPV) y **los de serie en el dominio** («Añadir bebida» pone cada bebida en su tipo desde el
 * servidor). Aquí se llaman como siempre.
 */
export {
  ETIQUETA_CORTA_PARA_HACIENDA,
  ETIQUETA_PARA_HACIENDA,
  elParaHaciendaDelTipo,
  esDistintaDeSuTipo,
  esParaHaciendaDeUnTipo,
  lasBebidasPorTipos,
  loQueDejaEnCentimos,
  type UnTipoConSusBebidas,
} from '@estook/ui';

export const TIPOS_DE_SERIE = TIPOS_DE_BEBIDA_DE_SERIE;
export type TipoDeSerie = TipoDeBebidaDeSerie;
export { losDeSerieQueFaltan, PARA_HACIENDA_DEL_TIPO, type ParaHaciendaDelTipo };
