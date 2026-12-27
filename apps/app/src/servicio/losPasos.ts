export type Paso = 'ventas' | 'mermas' | 'appcc' | 'repaso';

/** Los pasos de cerrar el día: con el APPCC, cuatro (0236); sin él, tres. */
export const losPasosDelCierre = (conAppcc: boolean): readonly Paso[] =>
  conAppcc ? ['ventas', 'mermas', 'appcc', 'repaso'] : ['ventas', 'mermas', 'repaso'];
