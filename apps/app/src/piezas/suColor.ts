import type { CSSProperties } from 'react';
import { fondoDegradado, type NombreDeDegradado } from '@estook/ui';

/**
 * El fondo de color de algo que se pulsa. En el modo cocina va liso y más oscuro: el blanco encima tiene
 * que leerse con guantes y prisa. Las dos cosas van juntas: `className` y `style`.
 */
export const LISO_EN_COCINA =
  '[[data-cocina=si]_&]:bg-[color-mix(in_srgb,var(--su-color)_62%,black)]! [[data-cocina=si]_&]:bg-none!';

export function deSuColor(de: NombreDeDegradado): CSSProperties {
  const fondo = fondoDegradado(de);
  return { ...fondo, '--su-color': fondo.backgroundColor } as CSSProperties;
}
