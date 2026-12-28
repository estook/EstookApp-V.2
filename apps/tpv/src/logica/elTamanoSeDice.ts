import type { TamanoDePegatina } from '@estook/dominio';

/** «62 × 40 mm». */
export const elTamanoSeDice = (t: TamanoDePegatina) =>
  `${String(t.anchoMm)} × ${String(t.altoMm)} mm`;
