import { DIRECCION_DE_ESTOOK } from './carta.ts';
import type { LenguaDeLaCarta } from './pedir-online.ts';

/**
 * **«¿Ves algo raro en esta página? Avísanos»** (0278): lo último de la carta, la tienda y las reservas de cada
 * local. Lleva al punto 22 de las condiciones, que dice cómo avisar (Reglamento (UE) 2022/2065, artículo 16).
 */
export const DONDE_SE_AVISA_DE_ALGO_RARO = `${DIRECCION_DE_ESTOOK}/condiciones/#si-ves-algo-ilegal-en-una-pagina-hecha-con-estook`;

export const ALGO_RARO: Readonly<Record<LenguaDeLaCarta, string>> = {
  es: '¿Ves algo raro en esta página? Avísanos',
  ca: 'Hi veus res d’estrany en aquesta pàgina? Avisa’ns',
  gl: 'Ves algo raro nesta páxina? Avísanos',
  eu: 'Zerbait arraroa ikusten duzu orrialde honetan? Abisatu',
  en: 'See something wrong on this page? Let us know',
};
