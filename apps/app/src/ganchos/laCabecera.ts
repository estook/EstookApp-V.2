import { createContext, useContext, useEffect } from 'react';

/**
 * Lo que una pantalla le puede pedir a su cabecera, que pinta `PantallaDeApp` (0199, Compras):
 *
 *   · **Sus botones junto al título**, los mismos en todas sus pestañas: `hueco` es donde van.
 *   · **Esconderla**, en una página por pasos: ahí manda «Atrás», y el título y las pestañas de
 *     detrás solo quitan sitio y dejan salirse a medias sin querer.
 */
export interface LoDeLaCabecera {
  readonly hueco: HTMLElement | null;
  readonly ponerBotones: (hay: boolean) => void;
  readonly esconder: (escondida: boolean) => void;
}

export const LaCabecera = createContext<LoDeLaCabecera>({
  hueco: null,
  ponerBotones: () => undefined,
  esconder: () => undefined,
});

/** El sitio de los botones. Al irse la pantalla, la cabecera vuelve a ser la de siempre. */
export function usarElHuecoDeLosBotones(hay: boolean): HTMLElement | null {
  const { hueco, ponerBotones } = useContext(LaCabecera);
  useEffect(() => {
    ponerBotones(hay);
    return () => {
      ponerBotones(false);
    };
  }, [hay, ponerBotones]);
  return hay ? hueco : null;
}

/** Sin cabecera: lo que se ve debajo es de otra pantalla (el pedido que le han pedido, 0199, 23). */
export function usarSinCabecera(): void {
  const { esconder } = useContext(LaCabecera);
  useEffect(() => {
    esconder(true);
    return () => {
      esconder(false);
    };
  }, [esconder]);
}

/** Sin cabecera y sin el botón redondo de Fogón, que taparía el de seguir. */
export function usarPaginaPorPasos(): void {
  const { esconder } = useContext(LaCabecera);
  useEffect(() => {
    esconder(true);
    const raiz = document.documentElement;
    raiz.dataset['pasos'] = '';
    return () => {
      esconder(false);
      delete raiz.dataset['pasos'];
    };
  }, [esconder]);
}
