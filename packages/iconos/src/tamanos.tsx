import { crearIcono } from './crearIcono.tsx';

/**
 * Los tres tamaños de los platos en la mesa del TPV (el rediseño de cristal, 0162, entrega
 * 2 · 2): Lista, Normal y Grande. Lucide no los tiene así; están copiados de la maqueta
 * aprobada (`docs/maquetas/el-rediseno-del-tpv.html`, `i-dl`, `i-dn` e `i-dg`) con el mismo
 * trazo que el resto (24 × 24, `currentColor`).
 */

/** Lista: tres cuadritos con su renglón. */
export const IconoTamanoLista = crearIcono(
  'tamano-lista',
  '<rect x="3" y="4" width="4" height="4" rx="1" /><rect x="3" y="10" width="4" height="4" rx="1" /><rect x="3" y="16" width="4" height="4" rx="1" /><path d="M10 6h11M10 12h11M10 18h11" />',
);

/** Normal: nueve cuadritos. */
export const IconoTamanoNormal = crearIcono(
  'tamano-normal',
  '<rect x="3" y="3" width="5" height="5" rx="1" /><rect x="9.5" y="3" width="5" height="5" rx="1" /><rect x="16" y="3" width="5" height="5" rx="1" /><rect x="3" y="9.5" width="5" height="5" rx="1" /><rect x="9.5" y="9.5" width="5" height="5" rx="1" /><rect x="16" y="9.5" width="5" height="5" rx="1" /><rect x="3" y="16" width="5" height="5" rx="1" /><rect x="9.5" y="16" width="5" height="5" rx="1" /><rect x="16" y="16" width="5" height="5" rx="1" />',
);

/** Grande: cuatro cuadros. */
export const IconoTamanoGrande = crearIcono(
  'tamano-grande',
  '<rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="8" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /><rect x="13" y="13" width="8" height="8" rx="1.5" />',
);
