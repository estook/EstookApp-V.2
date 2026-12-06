import type { CSSProperties } from 'react';
import { enTantoPorCiento } from '@estook/dominio';

/**
 * **El plano del servicio llena su sitio, con lo pegado a la pared pegado** (Richi, 4-dic: «si pongo
 * la puerta pegada a la derecha, al darle a Listo tiene que salir pegada a la derecha… hay que
 * aprovechar todo el hueco»).
 *
 * El editor dibuja en 16 por 10 (1000 por 625). La pantalla del servicio casi nunca es así: en la
 * caja sobra un poco a lo ancho; en una tablet de pie, a lo alto. Encoger el plano entero y centrarlo
 * dejaba franjas vacías, y una puerta pegada a la pared salía con un hueco al lado.
 *
 * Ahora el plano se encoge lo justo para que quepa (las mesas, las letras y las sillas, a la misma
 * escala, sin deformarse) y **lo que sobra se reparte entre los huecos**:
 *
 * - **lo pegado a una pared se queda pegado a esa pared**: a la derecha, abajo, o a las dos;
 * - lo demás guarda su sitio por la esquina de arriba a la izquierda, que es por donde el imán del
 *   editor lo alinea: lo que estaba en fila sigue en fila;
 * - lo que va de pared a pared (una pared o una barra corrida, derechas) se estira hasta las dos;
 * - nada se pisa: los huecos solo crecen.
 *
 * Para que en una tablet de pie no salga un plano estirado como un chicle, el reparto tiene un tope;
 * pasado el tope, el plano se centra.
 */

/** El tamaño al que dibuja el editor: 16 por 10 (dibujo.tsx). */
export const ANCHO_DEL_LIENZO = 1000;
export const ALTO_DEL_LIENZO = 625;

/** Lo más que crecen los huecos: la mitad más. */
export const TOPE_DEL_REPARTO = 1.5;

/** A menos de un paso del imán (10 de 1000) de la pared, está pegado a ella. */
const PEGADO = 10;

export interface Encaje {
  /** Lo que se encoge todo, igual a lo ancho y a lo alto. */
  readonly escala: number;
  /** Lo que crecen los huecos a lo ancho y a lo alto (de 1 al tope). */
  readonly repartoX: number;
  readonly repartoY: number;
  /** El lienzo, sin encoger: 1000 × repartoX por 625 × repartoY. */
  readonly ancho: number;
  readonly alto: number;
  /** Dónde empieza, en píxeles de la pantalla, para centrarlo si pasa del tope. */
  readonly x: number;
  readonly y: number;
}

/** Cómo cabe el plano en una caja de `ancho` por `alto` píxeles. */
export function elEncaje(ancho: number, alto: number): Encaje {
  const escala = Math.min(ancho / ANCHO_DEL_LIENZO, alto / ALTO_DEL_LIENZO);
  if (!(escala > 0)) {
    return {
      escala: 1,
      repartoX: 1,
      repartoY: 1,
      ancho: ANCHO_DEL_LIENZO,
      alto: ALTO_DEL_LIENZO,
      x: 0,
      y: 0,
    };
  }
  const repartoX = Math.min(ancho / (ANCHO_DEL_LIENZO * escala), TOPE_DEL_REPARTO);
  const repartoY = Math.min(alto / (ALTO_DEL_LIENZO * escala), TOPE_DEL_REPARTO);
  const lienzoAncho = ANCHO_DEL_LIENZO * repartoX;
  const lienzoAlto = ALTO_DEL_LIENZO * repartoY;
  return {
    escala,
    repartoX,
    repartoY,
    ancho: lienzoAncho,
    alto: lienzoAlto,
    x: (ancho - lienzoAncho * escala) / 2,
    y: (alto - lienzoAlto * escala) / 2,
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

/**
 * Un eje, con lo que se ve (la caja girada): dónde empieza y lo que mide, en píxeles del lienzo.
 * Lo que va de pared a pared se estira si `sePuedeEstirar`; si no, se queda en medio.
 */
function enUnEje(
  empieza: number,
  mide: number,
  lado: number,
  reparto: number,
  pegado: number,
  sePuedeEstirar: boolean,
): { readonly empieza: number; readonly mide: number } {
  const sobra = lado * (reparto - 1);
  const alPrincipio = empieza <= pegado;
  const alFinal = empieza + mide >= lado - pegado;
  if (alPrincipio && alFinal) {
    return sePuedeEstirar
      ? { empieza, mide: mide + sobra }
      : { empieza: empieza + sobra / 2, mide };
  }
  if (alFinal) return { empieza: empieza + sobra, mide };
  if (alPrincipio) return { empieza, mide };
  return { empieza: empieza * reparto, mide };
}

/** Dónde va algo del plano en el lienzo repartido, en píxeles del lienzo (sin encoger). */
export function elSitioEnElLienzo(
  c: Colocado,
  reparto: { readonly x: number; readonly y: number },
): SitioEnElLienzo {
  const tanto = enTantoPorCiento(c);
  const ancho = (tanto.ancho / 100) * ANCHO_DEL_LIENZO;
  const alto = (tanto.alto / 100) * ALTO_DEL_LIENZO;
  const centroX = (tanto.izquierda / 100) * ANCHO_DEL_LIENZO + ancho / 2;
  const centroY = (tanto.arriba / 100) * ALTO_DEL_LIENZO + alto / 2;
  const giro = (((c.giro % 360) + 360) % 360) * (Math.PI / 180);
  const cos = Math.abs(Math.cos(giro));
  const sin = Math.abs(Math.sin(giro));
  // Lo que ocupa a la vista, girado alrededor de su centro.
  const vistoAncho = cos * ancho + sin * alto;
  const vistoAlto = sin * ancho + cos * alto;
  // Solo se estira lo derecho (0° o 180°) o lo tumbado (90° o 270°): lo girado en diagonal, no.
  const derecho = sin < 1e-6;
  const tumbado = cos < 1e-6;
  const ejeX = enUnEje(
    centroX - vistoAncho / 2,
    vistoAncho,
    ANCHO_DEL_LIENZO,
    reparto.x,
    (PEGADO / 1000) * ANCHO_DEL_LIENZO,
    derecho || tumbado,
  );
  const ejeY = enUnEje(
    centroY - vistoAlto / 2,
    vistoAlto,
    ALTO_DEL_LIENZO,
    reparto.y,
    (PEGADO / 1000) * ALTO_DEL_LIENZO,
    derecho || tumbado,
  );
  const creceX = ejeX.mide - vistoAncho;
  const creceY = ejeY.mide - vistoAlto;
  // Tumbado, lo que se ve a lo ancho es su fondo: crece el fondo.
  const anchoNuevo = ancho + (tumbado ? creceY : creceX);
  const altoNuevo = alto + (tumbado ? creceX : creceY);
  return {
    izquierda: ejeX.empieza + ejeX.mide / 2 - anchoNuevo / 2,
    arriba: ejeY.empieza + ejeY.mide / 2 - altoNuevo / 2,
    ancho: anchoNuevo,
    alto: altoNuevo,
  };
}

/** El giro alrededor de su centro, para `style`. */
function elGiro(giro: number): string | undefined {
  return giro === 0 ? undefined : `rotate(${String(giro)}deg)`;
}

/** **En el editor**: el sitio, el tamaño y el giro en tanto por ciento del plano de 16 por 10. */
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

/** **En el plano del servicio**: el sitio repartido, en píxeles del lienzo (sin encoger). */
export function estiloEnElLienzo(
  c: Colocado,
  reparto: { readonly x: number; readonly y: number },
): CSSProperties {
  const sitio = elSitioEnElLienzo(c, reparto);
  return {
    left: `${String(sitio.izquierda)}px`,
    top: `${String(sitio.arriba)}px`,
    width: `${String(sitio.ancho)}px`,
    height: `${String(sitio.alto)}px`,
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

/** Las esquinas derechas, en el editor (tanto por ciento del plano de 16 por 10). */
export function estiloDerechoEnElPlano(c: Colocado): CSSProperties {
  const s = sinGirar(enTantoPorCiento(c), c.giro, ANCHO_DEL_LIENZO, ALTO_DEL_LIENZO);
  return {
    left: `${String(s.izquierda)}%`,
    top: `${String(s.arriba)}%`,
    width: `${String(s.ancho)}%`,
    height: `${String(s.alto)}%`,
  };
}

/** Las esquinas derechas, en el plano del servicio (píxeles del lienzo). */
export function estiloDerechoEnElLienzo(
  c: Colocado,
  reparto: { readonly x: number; readonly y: number },
): CSSProperties {
  const s = sinGirar(elSitioEnElLienzo(c, reparto), c.giro, 1, 1);
  return {
    left: `${String(s.izquierda)}px`,
    top: `${String(s.arriba)}px`,
    width: `${String(s.ancho)}px`,
    height: `${String(s.alto)}px`,
  };
}
