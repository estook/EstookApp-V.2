import type { CSSProperties } from 'react';

/** El color de una pieza (`--c`), el lado de una ficha (`--f`) y el de un aro (`--t`), para la hoja de estilos. */
export const conMedida = (de: {
  readonly color?: string;
  readonly ficha?: number;
  readonly aro?: number;
}): CSSProperties =>
  ({
    ...(de.color === undefined ? {} : { '--c': de.color }),
    ...(de.ficha === undefined ? {} : { '--f': `${String(de.ficha)}px` }),
    ...(de.aro === undefined ? {} : { '--t': `${String(de.aro)}px` }),
  }) as CSSProperties;
