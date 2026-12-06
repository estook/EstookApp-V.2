import { useLayoutEffect, useRef } from 'react';

/**
 * **Que el texto quepa en su sitio** (Richi, 6-dic: «mira el texto, se sale»): lo que pone una barra
 * o un texto del plano se encoge lo justo para caber en su caja, a lo ancho y a lo alto, sin cortarse
 * ni salirse. Se mide sobre el DOM, sin estado: no pinta dos veces. Vuelve a medir si cambia la caja
 * o lo que pone (`clave`).
 */
export function usarElTextoQueCabe(clave: string) {
  const caja = useRef<HTMLDivElement>(null);
  const texto = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const laCaja = caja.current;
    const elTexto = texto.current;
    if (laCaja === null || elTexto === null) return undefined;
    const ajustar = () => {
      elTexto.style.scale = '';
      const ancho = elTexto.offsetWidth;
      const alto = elTexto.offsetHeight;
      if (ancho === 0 || alto === 0) return;
      // Un respiro de 4 px por cada lado: el texto no toca el borde.
      const escala = Math.min(
        1,
        (laCaja.clientWidth - 8) / ancho,
        (laCaja.clientHeight - 4) / alto,
      );
      elTexto.style.scale = escala < 1 ? String(Math.max(escala, 0.2)) : '';
    };
    ajustar();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const mirar = new ResizeObserver(ajustar);
    mirar.observe(laCaja);
    return () => {
      mirar.disconnect();
    };
  }, [clave]);

  return { caja, texto };
}
