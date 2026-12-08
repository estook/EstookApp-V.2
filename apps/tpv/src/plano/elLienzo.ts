import type { CSSProperties } from 'react';
import { enTantoPorCiento } from '@estook/dominio';

/**
 * **El plano del servicio es una copia literal del editor** (Richi, 7-dic: «no tiene sentido que el
 * propietario haga la sala bien y que al guardar se varíen los tamaños; tiene que ser una copia
 * literal, ya te lo había dicho tres veces»).
 *
 * El editor dibuja en 16 por 10 (1000 por 625) y lo encoge de una pieza hasta que cabe. El plano del
 * servicio hace **exactamente lo mismo, con las mismas funciones**: el mismo lienzo, la misma escala a
 * lo ancho y a lo alto, cada cosa en el mismo tanto por ciento, centrado en su hueco. Si el hueco no es
 * de 16 por 10, sobra un poco a los lados (o arriba y abajo), como en el editor: el suelo de la sala se
 * dibuja del tamaño de la sala, y lo pegado a una pared sigue pegado a esa pared.
 *
 * **Antes** (4-dic a 7-dic) el servicio repartía lo que sobraba entre los huecos para llenar la
 * pantalla: las mesas se separaban hasta la mitad más que en el editor, y la barra se alejaba. Eso es
 * lo que vio Richi; se quitó entero (0170). No vuelve: la prueba compara las dos geometrías.
 */

/** El tamaño al que dibuja el editor: 16 por 10 (dibujo.tsx). */
export const ANCHO_DEL_LIENZO = 1000;
export const ALTO_DEL_LIENZO = 625;

export interface Encaje {
  /** Lo que se encoge todo, igual a lo ancho y a lo alto. */
  readonly escala: number;
  /** Dónde empieza el lienzo, en píxeles de la pantalla, para que quede centrado. */
  readonly x: number;
  readonly y: number;
}

/**
 * Cómo cabe el plano en una caja de `ancho` por `alto` píxeles: entero, sin deformarse y centrado.
 * Es la misma cuenta que hace el editor (`w-[min(100cqw,160cqh)]` con `aspect-[16/10]`).
 */
export function elEncaje(ancho: number, alto: number): Encaje {
  const escala = Math.min(ancho / ANCHO_DEL_LIENZO, alto / ALTO_DEL_LIENZO);
  if (!(escala > 0)) return { escala: 1, x: 0, y: 0 };
  return {
    escala,
    x: (ancho - ANCHO_DEL_LIENZO * escala) / 2,
    y: (alto - ALTO_DEL_LIENZO * escala) / 2,
  };
}

export interface Colocado {
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly fondo: number;
  readonly giro: number;
}

export interface SitioEnElLienzo {
  readonly izquierda: number;
  readonly arriba: number;
  readonly ancho: number;
  readonly alto: number;
}

/** El giro alrededor de su centro, para `style`. */
function elGiro(giro: number): string | undefined {
  return giro === 0 ? undefined : `rotate(${String(giro)}deg)`;
}

/**
 * **En el editor y en el servicio** (los dos, la misma función): el sitio, el tamaño y el giro en
 * tanto por ciento del plano de 16 por 10.
 */
export function estiloEnElPlano(c: Colocado): CSSProperties {
  const sitio = enTantoPorCiento(c);
  return {
    left: `${String(sitio.izquierda)}%`,
    top: `${String(sitio.arriba)}%`,
    width: `${String(sitio.ancho)}%`,
    height: `${String(sitio.alto)}%`,
    transform: elGiro(c.giro),
  };
}

/**
 * **Lo que va en las esquinas de una mesa, siempre derecho** (Richi, 6-dic: «¿por qué los iconos se
 * giran? que siempre estén rectos»). Quién la lleva, la campanita y el triángulo iban dentro de la
 * mesa girada: giraban con ella y se iban a un lado. Van en esta caja: el mismo centro, sin girar, y
 * de lado (ancho por fondo cambiados) si la mesa está más tumbada que derecha. En una redonda cae
 * justo; en una cuadrada girada en diagonal, a un paso de su borde.
 */
function sinGirar(
  sitio: SitioEnElLienzo,
  giro: number,
  aLoAncho: number,
  aLoAlto: number,
): SitioEnElLienzo {
  // Más cerca de 90° (o de 270°) que de 0° o 180°.
  const media = ((giro % 180) + 180) % 180;
  const tumbada = media > 45 && media < 135;
  if (!tumbada) return sitio;
  // De lado: su fondo, a lo ancho. En tanto por ciento, cada eje mide distinto (16 por 10).
  const ancho = (sitio.alto * aLoAlto) / aLoAncho;
  const alto = (sitio.ancho * aLoAncho) / aLoAlto;
  return {
    izquierda: sitio.izquierda + sitio.ancho / 2 - ancho / 2,
    arriba: sitio.arriba + sitio.alto / 2 - alto / 2,
    ancho,
    alto,
  };
}

/** Las esquinas derechas, en el editor y en el servicio (tanto por ciento del plano de 16 por 10). */
export function estiloDerechoEnElPlano(c: Colocado): CSSProperties {
  const s = sinGirar(enTantoPorCiento(c), c.giro, ANCHO_DEL_LIENZO, ALTO_DEL_LIENZO);
  return {
    left: `${String(s.izquierda)}%`,
    top: `${String(s.arriba)}%`,
    width: `${String(s.ancho)}%`,
    height: `${String(s.alto)}%`,
  };
}
