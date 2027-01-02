/**
 * **El cartel de los envases** (0278): desde el 12 de febrero de 2027, quien vende comida o bebida para llevar
 * tiene que dejar que el cliente traiga su recipiente y decirlo con un cartel a la vista (Reglamento (UE)
 * 2025/40, artículo 32).
 *
 * Lo que dice, su dibujo y su color viven aquí: lo enseña la app y lo imprime el PDF, y son el mismo cartel.
 */

export const LEY_DEL_CARTEL_DE_ENVASES = 'Reglamento (UE) 2025/40, artículo 32';

export const ENLACE_DE_LA_LEY_DEL_CARTEL =
  'https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32025R0040';

export const TAMANOS_DEL_CARTEL = ['A4', 'A5'] as const;
export type TamanoDelCartel = (typeof TAMANOS_DEL_CARTEL)[number];

export interface FrasesDelCartel {
  readonly titulo: string;
  readonly frase: string;
  readonly pie: string;
  readonly ley: string;
}

/** «No pagas el envase» solo lo dice el local que lo cobra: en otro, el cliente no entendería qué se ahorra. */
export function lasFrasesDelCartel(cobraElEnvase: boolean): FrasesDelCartel {
  return {
    titulo: 'Trae tu recipiente',
    frase: cobraElEnvase ? 'Al mismo precio, y no pagas el envase.' : 'Al mismo precio.',
    pie: 'Tráelo limpio y adecuado.',
    ley: LEY_DEL_CARTEL_DE_ENVASES,
  };
}

/** El táper y el vaso, trazo a trazo, en un lienzo de 320 × 190. */
export const LIENZO_DEL_CARTEL = '0 0 320 190';
export const TRAZOS_DEL_CARTEL: readonly { readonly d: string; readonly relleno: string }[] = [
  {
    d: 'M22 84h176l-14 84a14 14 0 0 1-14 12H50a14 14 0 0 1-14-12z',
    relleno: 'rgba(255,255,255,.16)',
  },
  {
    d: 'M12 62h196a8 8 0 0 1 8 8v8a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8v-8a8 8 0 0 1 8-8z',
    relleno: '#ffb066',
  },
  {
    d: 'M62 42c-10-12 10-16 0-30M110 42c-10-12 10-16 0-30M158 42c-10-12 10-16 0-30',
    relleno: 'none',
  },
  {
    d: 'M240 78h66l-9 92a11 11 0 0 1-11 10h-26a11 11 0 0 1-11-10z',
    relleno: 'rgba(255,255,255,.16)',
  },
  { d: 'M234 58h78v20h-78z', relleno: '#ffb066' },
  { d: 'M245 120h57', relleno: 'none' },
];

type Rgb = readonly [number, number, number];

const enRgb = (hex: string): Rgb => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];

const mezcla = (a: Rgb, b: Rgb, cuanto: number): Rgb => [
  a[0] + (b[0] - a[0]) * cuanto,
  a[1] + (b[1] - a[1]) * cuanto,
  a[2] + (b[2] - a[2]) * cuanto,
];

const enHex = (c: Rgb): string =>
  // eslint-disable-next-line no-restricted-syntax -- es un canal de color, no dinero
  `#${c.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;

/** El contraste con el blanco, como lo mide WCAG. */
function contrasteConElBlanco(c: Rgb): number {
  const canal = (bruto: number) => {
    const x = bruto / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 1.05 / (0.2126 * canal(c[0]) + 0.7152 * canal(c[1]) + 0.0722 * canal(c[2]) + 0.05);
}

const NEGRO: Rgb = [0, 0, 0];
const BLANCO: Rgb = [255, 255, 255];
/** El de Estook, para quien no ha elegido color. */
const SIN_COLOR = '#0b7476';

/**
 * El fondo del cartel con el color del local. **Se oscurece hasta que la letra blanca se lee** (4,5 a 1): con un
 * amarillo o un rosa claro, el cartel sigue siendo de su color y se sigue leyendo desde la puerta.
 */
export function losColoresDelCartel(color: string | null): {
  readonly claro: string;
  readonly medio: string;
  readonly oscuro: string;
} {
  const suyo = enRgb(color !== null && /^#[0-9a-fA-F]{6}$/.test(color) ? color : SIN_COLOR);
  let medio = suyo;
  for (let paso = 1; paso <= 100 && contrasteConElBlanco(medio) < 4.9; paso++) {
    medio = mezcla(suyo, NEGRO, paso / 100);
  }
  // La luz de la esquina, donde no hay letra: por eso puede ser más clara.
  return {
    claro: enHex(mezcla(medio, BLANCO, 0.24)),
    medio: enHex(medio),
    oscuro: enHex(mezcla(medio, NEGRO, 0.46)),
  };
}
