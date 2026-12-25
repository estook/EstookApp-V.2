import { useEffect, useRef, useState, type ReactNode } from 'react';
import { clases } from '../clases.ts';

/**
 * Una lista larga, a trozos (0225): cada uno se dibuja al acercarse a la pantalla y se quita al alejarse,
 * dejando su hueco exacto. En una tablet floja, pintar trescientos productos de golpe tardaba 1,2 segundos.
 */

/** Lo que mide una fila que todavía no se ha dibujado; al dibujarla se mide de verdad. */
const ALTO_DE_UNA_FILA = 68;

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

  const alto = medido?.filas === filas ? medido.alto : filas * ALTO_DE_UNA_FILA;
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
