import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { clases } from '../clases.ts';

/**
 * Una lista larga, a trozos (0225): cada uno se dibuja al acercarse a la pantalla y se quita al alejarse,
 * dejando su hueco exacto. En una tablet floja, pintar trescientos productos de golpe tardaba 1,2 segundos.
 */

/**
 * Lo que mide una fila sin dibujar: lo que miden **las primeras, ya dibujadas**, que lo apuntan en la lista.
 * Con un número a ojo, en el iPhone la página saltaba al dibujarlas y bajar del todo no llegaba al final.
 */
const ALTO_DE_UNA_FILA = '--alto-de-una-fila';

/** Cuánto antes de asomar se dibuja: más de una pantalla, para que al bajar deprisa ya esté. */
const MARGEN = '1200px 0px';

export function TrozoDeLista({
  como: Como,
  filas,
  columnas,
  alEmpezar,
  children,
}: {
  readonly como: 'tbody' | 'div';
  readonly filas: number;
  readonly columnas: number;
  readonly alEmpezar: boolean;
  readonly children: () => ReactNode;
}) {
  const sitio = useRef<HTMLElement | null>(null);
  const [seVe, setSeVe] = useState(alEmpezar || typeof IntersectionObserver === 'undefined');
  const [medido, setMedido] = useState<{ readonly alto: number; readonly filas: number } | null>(
    null,
  );

  useEffect(() => {
    const el = sitio.current;
    if (el === null || typeof IntersectionObserver === 'undefined') return undefined;
    const vigia = new IntersectionObserver(
      (entradas) => {
        const ultima = entradas.at(-1);
        if (ultima === undefined) return;
        if (ultima.isIntersecting) {
          setSeVe(true);
          return;
        }
        // Lo que se está usando no se quita, aunque se haya bajado mucho.
        if (el.contains(document.activeElement)) return;
        const alto = ultima.boundingClientRect.height;
        if (alto > 0) setMedido({ alto, filas });
        setSeVe(false);
      },
      { rootMargin: MARGEN },
    );
    vigia.observe(el);
    return () => {
      vigia.disconnect();
    };
  }, [filas]);

  useLayoutEffect(() => {
    const el = sitio.current;
    const lista = el?.parentElement;
    if (!alEmpezar || el === null || !lista) return;
    const alto = el.getBoundingClientRect().height / filas;
    // La que está escondida (la tabla en el móvil, la lista en el ordenador) mide cero: no dice nada.
    if (alto > 0) lista.style.setProperty(ALTO_DE_UNA_FILA, `${String(alto)}px`);
  }, [alEmpezar, filas]);

  const alto =
    medido?.filas === filas
      ? medido.alto
      : `calc(var(${ALTO_DE_UNA_FILA}, 68px) * ${String(filas)})`;
  const poner = (el: HTMLElement | null) => {
    sitio.current = el;
  };
  if (Como === 'tbody') {
    return (
      <tbody ref={poner}>
        {seVe ? (
          children()
        ) : (
          <tr aria-hidden>
            <td colSpan={columnas} className="p-0" style={{ height: alto }} />
          </tr>
        )}
      </tbody>
    );
  }
  return (
    <div ref={poner} role="presentation" className={clases('flex flex-col')}>
      {seVe ? children() : <div aria-hidden style={{ height: alto }} />}
    </div>
  );
}
