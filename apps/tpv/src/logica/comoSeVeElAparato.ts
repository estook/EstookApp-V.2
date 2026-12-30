import type { FuncionDelAparato } from '@estook/dominio';
import type { Dibujo } from '../iconos.tsx';

/**
 * **Cada aparato con su dibujo y su color, para no confundirlos**: el mismo en la lista y al añadir. Son los
 * de la maqueta del reparto (30-dic, 0256), que trae el quinto: la caja, verde; el comandero, violeta; la
 * cocina, roja; la barra, dorada; y el de reparto, naranja, como lo de a domicilio en todas partes.
 */
export const COMO_SE_VE_LA_FUNCION: Readonly<
  Record<FuncionDelAparato, { readonly dibujo: Dibujo; readonly color: ColorDelAparato }>
> = {
  caja: { dibujo: 'caja', color: 'verde' },
  comandero: { dibujo: 'movil', color: 'violeta' },
  cocina: { dibujo: 'cocina', color: 'rojo' },
  barra: { dibujo: 'barra', color: 'dorado' },
  reparto: { dibujo: 'reparto', color: 'naranja' },
  fichar: { dibujo: 'reloj', color: 'gris' },
  // La tablet del APPCC (0238): se pone desde Estook y solo se ve en la lista.
  appcc: { dibujo: 'pantalla', color: 'azul' },
};

/** Los de `.icono-de-color` (reparto.css). */
export type ColorDelAparato = 'naranja' | 'verde' | 'azul' | 'violeta' | 'rojo' | 'dorado' | 'gris';
