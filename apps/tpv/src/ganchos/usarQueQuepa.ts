import { useLayoutEffect, useRef } from 'react';
import { laQueCabe, type LoDeDentro } from '../logica/queQuepa.ts';

/**
 * **Que lo de dentro quepa en la mesa** (`logica/queQuepa.ts`): mide la mesa y cada fila de lo de
 * dentro, quita las filas que no caben (las marcadas con `data-se-quita`, de la 1 en adelante) y
 * encoge lo que queda lo justo. Vuelve a medir si la mesa cambia de tamaño, si cambia lo que dice
 * (`clave`), al llegar la letra y **si cambia cualquier cosa de dentro** (0169): «Pagada» salía
 * cortada hasta que cambiaba el minuto, porque no estaba en la clave (Richi, 7-dic).
 *
 * Lo hace a mano sobre el DOM y no con estado, para no pintar dos veces cada mesa del plano. Lo de
 * dentro tiene que ser `relative`: las filas se miden desde su borde de arriba.
 */
export function usarQueQuepa(redonda: boolean, giro: number, clave: string) {
  const caja = useRef<HTMLButtonElement>(null);
  const dentro = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const laCaja = caja.current;
    const loDeDentro = dentro.current;
    if (laCaja === null || loDeDentro === null) return undefined;
    const girado = giro === 0 ? '' : `rotate(${String(-giro)}deg)`;

    const ajustar = () => {
      const hijas = [...loDeDentro.children].filter((h) => h instanceof HTMLElement);
      const nivel = (f: HTMLElement) => Number(f.dataset['seQuita'] ?? '0');
      const niveles = Math.max(0, ...hijas.map(nivel));
      const medir = (quitadas: number): LoDeDentro => {
        for (const f of hijas) {
          if (nivel(f) > 0) f.style.display = nivel(f) <= quitadas ? 'none' : '';
        }
        return {
          ancho: loDeDentro.offsetWidth,
          alto: loDeDentro.offsetHeight,
          filas: hijas
            .filter((f) => f.style.display !== 'none')
            .map((f) => ({ arriba: f.offsetTop, alto: f.offsetHeight, ancho: f.offsetWidth })),
        };
      };
      const opciones: LoDeDentro[] = [];
      for (let quitadas = 0; quitadas <= niveles; quitadas += 1) opciones.push(medir(quitadas));
      const { cual, escala } = laQueCabe(
        opciones,
        { ancho: laCaja.clientWidth, alto: laCaja.clientHeight },
        redonda,
        giro,
      );
      medir(cual);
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
  }, [redonda, giro, clave]);

  return { caja, dentro };
}
