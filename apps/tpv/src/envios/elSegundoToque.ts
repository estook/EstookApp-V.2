/**
 * **El segundo toque de un doble toque** (0215). Al mandar por detrás, el botón grande pasa enseguida de
 * «Mandar» a lo siguiente, que puede ser «Cobrar»: el segundo toque caería en él y abriría la caja.
 *
 * Tras mandar o marchar, otro toque **en el mismo sitio** no cuenta durante medio segundo. En cualquier
 * otro sitio cuenta al momento: el camarero sigue sin esperar.
 */

/** Lo que tarda como mucho el segundo toque de un doble toque. */
export const DOBLE_TOQUE_MS = 500;
/** Lo que se mueve un dedo entre los dos toques. */
const MISMO_SITIO_PX = 48;

export interface UnToque {
  readonly x: number;
  readonly y: number;
  readonly en: number;
}

export interface ElSegundoToque {
  /** Llega un toque. Dice si hay que dejarlo pasar. */
  readonly pasa: (toque: UnToque) => boolean;
  /** Se acaba de mandar o de marchar con el último toque. */
  readonly seHaMandado: () => void;
}

export function crearElSegundoToque(): ElSegundoToque {
  let ultimo: UnToque | null = null;
  let mandadoCon: UnToque | null = null;
  return {
    pasa: (toque) => {
      if (
        mandadoCon !== null &&
        toque.en - mandadoCon.en < DOBLE_TOQUE_MS &&
        Math.hypot(toque.x - mandadoCon.x, toque.y - mandadoCon.y) < MISMO_SITIO_PX
      ) {
        return false;
      }
      mandadoCon = null;
      ultimo = toque;
      return true;
    },
    seHaMandado: () => {
      mandadoCon = ultimo;
    },
  };
}

export const elSegundoToque = crearElSegundoToque();

/** Mira los toques antes que nadie. Devuelve cómo dejar de hacerlo. */
export function vigilarElSegundoToque(): () => void {
  const mirar = (evento: MouseEvent) => {
    const pasa = elSegundoToque.pasa({ x: evento.clientX, y: evento.clientY, en: Date.now() });
    if (pasa) return;
    evento.preventDefault();
    evento.stopImmediatePropagation();
  };
  document.addEventListener('click', mirar, true);
  return () => {
    document.removeEventListener('click', mirar, true);
  };
}
