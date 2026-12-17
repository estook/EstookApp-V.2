/**
 * **La Carta en cuatro** (0190; 0185, maqueta 2): Comida y Bebidas, cada una con lo suyo. Por dentro
 * sigue siendo **un solo catálogo**: el ticket, el almacén y los informes no cambian de sitio; solo
 * se reparte lo que se ve.
 *
 * **Se reparte por secciones, no plato a plato**: una sección no se parte en dos pantallas. Una
 * sección es de bebidas si la mayoría de sus platos lo son (lo que es cada uno para Hacienda,
 * 0185); vacía, lo dice su icono (la cerveza, la copa, el café…). Un plato sin sección va por lo que
 * es él.
 *
 * **Las cuentas viven en `@estook/ui`** desde la parte 3 (0190): Estook TPV enseña la misma Bebidas.
 */
import type { ParteDeLaCarta } from '@estook/ui';

export {
  esUnaBebida,
  laParteDeLaCarta,
  laParteDelPlato,
  lasSeccionesDeBebidas,
  type ParteDeLaCarta,
} from '@estook/ui';

/** Lo que se mira en Análisis (0190): una parte, o toda la carta. */
export type LoQueSeAnaliza = ParteDeLaCarta | 'todo';

/** Si se mira lo de una sección o un plato, según lo que se analiza (todo, o una parte). */
export function entraEnLoQueSeAnaliza(parte: ParteDeLaCarta, que: LoQueSeAnaliza): boolean {
  return que === 'todo' || que === parte;
}
