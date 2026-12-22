import { crearIcono } from './crearIcono.tsx';

/**
 * **Los que Lucide no tiene**, dibujados aquí con sus mismas reglas (24 × 24, trazo de 1,75 px,
 * `currentColor`), para que vayan al lado de los demás sin notarse.
 */

/**
 * **La moto del reparto** (M29 · 1 · 1, decisión 0181; maqueta del 11-dic): lo que se lleva a casa.
 * Lucide solo tiene la bicicleta, y un pedido a domicilio no va en bici.
 */
export const IconoMoto = crearIcono(
  'moto',
  '<circle cx="5.5" cy="17" r="3" /><circle cx="18.5" cy="17" r="3" /><path d="M8.5 17h5l3-6h-4M14 6h3l1.5 5M5.5 17l3-6h5" />',
);

/**
 * **El enchufe** de Ajustes › Integraciones (M29 · 1 · 1, 0181; maqueta del 11-dic): lo que se conecta
 * de fuera, como Uber Eats. El de la maqueta, con las mismas reglas que los demás.
 */
export const IconoEnchufe = crearIcono(
  'enchufe',
  '<path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0zM12 17v5" />',
);

/** **La baja** (0204; la maqueta de las vacaciones): la cruz de lo médico, en su cuadro. */
export const IconoBaja = crearIcono(
  'baja',
  '<path d="M12 7.5v9M7.5 12h9" /><rect x="3" y="3" width="18" height="18" rx="5" />',
);
