import { useLayoutEffect, useRef } from 'react';
import { laMejorManera, type LoDeDentro, type UnaManera } from '../logica/queQuepa.ts';

/**
 * **Que lo de dentro quepa en la mesa** (`logica/queQuepa.ts`): mide la mesa y cada fila de lo de
 * dentro, quita las filas que no caben (las marcadas con `data-se-quita`, de la 1 en adelante) y
 * encoge lo que queda lo justo. Vuelve a medir si la mesa cambia de tamaño, si cambia lo que dice
 * (`clave`), al llegar la letra y **si cambia cualquier cosa de dentro** (0169): «Pagada» salía
 * cortada hasta que cambiaba el minuto, porque no estaba en la clave (Richi, 7-dic).
 *
 * **Y prueba varias maneras de colocarlo** (0170, Richi, 7-dic: «ajústate al tamaño y a la forma de la
 * mesa»): cada una es un valor de `data-manera` en lo de dentro (en columna; el estado y los minutos
 * en una línea; el número a la izquierda…), que el CSS coloca. Se queda con la que enseña más sin
 * encoger de lo que se lee (`laMejorManera`).
 *
 * Lo hace a mano sobre el DOM y no con estado, para no pintar dos veces cada mesa del plano. Lo de
 * dentro tiene que ser `relative`: las filas (lo marcado con `data-fila`, o sus hijas si no hay) se
 * miden desde su borde de arriba y de la izquierda.
 */
export function usarQueQuepa(
  redonda: boolean,
  giro: number,
  clave: string,
  maneras: readonly string[] = ['columna'],
) {
  const caja = useRef<HTMLButtonElement>(null);
  const dentro = useRef<HTMLSpanElement>(null);
  const lasManeras = maneras.join('|');

  useLayoutEffect(() => {
    const laCaja = caja.current;
    const loDeDentro = dentro.current;
    if (laCaja === null || loDeDentro === null) return undefined;
    const girado = giro === 0 ? '' : `rotate(${String(-giro)}deg)`;

    const ajustar = () => {
      const quitables = [...loDeDentro.querySelectorAll<HTMLElement>('[data-se-quita]')];
      const marcadas = [...loDeDentro.querySelectorAll<HTMLElement>('[data-fila]')];
      const filas =
        marcadas.length > 0
          ? marcadas
          : [...loDeDentro.children].filter((h) => h instanceof HTMLElement);
      const nivel = (f: HTMLElement) => Number(f.dataset['seQuita'] ?? '0');
      const niveles = Math.max(0, ...quitables.map(nivel));
      const colocar = (manera: string, quitadas: number) => {
        loDeDentro.dataset['manera'] = manera;
        for (const f of quitables) f.style.display = nivel(f) <= quitadas ? 'none' : '';
      };
      const medir = (manera: string, quitadas: number): LoDeDentro => {
        colocar(manera, quitadas);
        return {
          ancho: loDeDentro.offsetWidth,
          alto: loDeDentro.offsetHeight,
          filas: filas
            .filter((f) => f.offsetHeight > 0)
            .map((f) => ({
              arriba: f.offsetTop,
              alto: f.offsetHeight,
              ancho: f.offsetWidth,
              izquierda: f.offsetLeft,
            })),
        };
      };
      const opciones: (UnaManera & { readonly manera: string })[] = [];
      for (let quitadas = 0; quitadas <= niveles; quitadas += 1) {
        for (const manera of lasManeras.split('|')) {
          opciones.push({ manera, quitadas, dentro: medir(manera, quitadas) });
        }
      }
      const { cual, escala } = laMejorManera(
        opciones,
        { ancho: laCaja.clientWidth, alto: laCaja.clientHeight },
        redonda,
        giro,
      );
      const elegida = opciones[cual] ?? opciones[0];
      if (elegida !== undefined) colocar(elegida.manera, elegida.quitadas);
      loDeDentro.style.transform =
        `${girado} ${escala < 1 ? `scale(${escala.toFixed(3)})` : ''}`.trim();
    };

    ajustar();
    let vivo = true;
    if ('fonts' in document) {
      void document.fonts.ready.then(() => {
        if (vivo) ajustar();
      });
    }
    if (typeof ResizeObserver === 'undefined') {
      return () => {
        vivo = false;
      };
    }
    const observador = new ResizeObserver(ajustar);
    observador.observe(laCaja);
    // Lo de dentro que cambia sin cambiar la clave (una fila que aparece, otro texto, otra clase): se
    // vuelve a medir. Los estilos que pone `ajustar` no cuentan (se miran las clases, no el estilo), y
    // así no se llama a sí mismo.
    const loQueCambia =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver(() => {
            if (vivo) ajustar();
          });
    loQueCambia?.observe(loDeDentro, {
      childList: true,
      subtree: true,
      characterData: true,
      attributeFilter: ['class'],
    });
    return () => {
      vivo = false;
      observador.disconnect();
      loQueCambia?.disconnect();
    };
  }, [redonda, giro, clave, lasManeras]);

  return { caja, dentro };
}
