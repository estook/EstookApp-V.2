import type { CSSProperties } from 'react';
import { estiloDerechoEnElPlano, estiloEnElPlano, type Colocado } from '../plano/elLienzo.ts';

/**
 * **Dónde se pinta algo dibujado**: en el tanto por ciento del plano de 16 por 10, **igual en el
 * editor que en el servicio** (Richi, 7-dic: «tiene que ser una copia literal»; `plano/elLienzo.ts`).
 */
export function usarElSitio(c: Colocado): CSSProperties {
  return estiloEnElPlano(c);
}

/** Donde van las esquinas de una mesa, sin girar con ella (`plano/elLienzo.ts`, 6-dic). */
export function usarElSitioDerecho(c: Colocado): CSSProperties {
  return estiloDerechoEnElPlano(c);
}
