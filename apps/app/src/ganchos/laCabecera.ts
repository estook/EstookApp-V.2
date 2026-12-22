import { createContext, useContext, useEffect, useLayoutEffect } from 'react';

/**
 * Lo que una pantalla le puede pedir a su cabecera, que pinta `PantallaDeApp` (0199, Compras):
 *
 *   · **Sus botones junto al título**, los mismos en todas sus pestañas: `hueco` es donde van. Con
 *     `en-linea`, a la derecha del título también en el móvil: para uno solo y corto (0204).
 *   · **Esconderla**, en una página por pasos: ahí manda «Atrás», y el título y las pestañas de
 *     detrás solo quitan sitio y dejan salirse a medias sin querer.
 */
export type DondeVanLosBotones = boolean | 'en-linea';

export interface LoDeLaCabecera {
  readonly hueco: HTMLElement | null;
  readonly ponerBotones: (hay: DondeVanLosBotones) => void;
  readonly esconder: (escondida: boolean) => void;
}

export const LaCabecera = createContext<LoDeLaCabecera>({
  hueco: null,
  ponerBotones: () => undefined,
  esconder: () => undefined,
});

/** El sitio de los botones. Al irse la pantalla, la cabecera vuelve a ser la de siempre. */
export function usarElHuecoDeLosBotones(hay: DondeVanLosBotones): HTMLElement | null {
  const { hueco, ponerBotones } = useContext(LaCabecera);
  useEffect(() => {
    ponerBotones(hay);
    return () => {
      ponerBotones(false);
    };
  }, [hay, ponerBotones]);
  return hay === false ? null : hueco;
}

/** Sin la cabecera del destino: la pantalla que se abre dentro de otra trae la suya, con «Atrás». */
export function usarSinCabecera(): void {
  const { esconder } = useContext(LaCabecera);
  useLayoutEffect(() => {
    esconder(true);
    return () => {
      esconder(false);
    };
  }, [esconder]);
}

/**
 * Sin cabecera y sin el botón redondo de Fogón, que taparía el de seguir. Antes de pintar: si no,
 * por un instante se veían las dos cabeceras, una encima de la otra.
 */
export function usarPaginaPorPasos(): void {
  const { esconder } = useContext(LaCabecera);
  useLayoutEffect(() => {
    esconder(true);
    const raiz = document.documentElement;
    raiz.dataset['pasos'] = '';
    return () => {
      esconder(false);
      delete raiz.dataset['pasos'];
    };
  }, [esconder]);
}
