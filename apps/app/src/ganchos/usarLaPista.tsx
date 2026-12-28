import { useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';

export interface UnaPista {
  readonly titulo: string;
  readonly filas: readonly {
    readonly que: string;
    readonly cuanto: string;
    readonly color?: string;
  }[];
}

/** La pista de la barra que se mira, pegada a ella y sin salirse de la pantalla. */
export function usarLaPista() {
  const [pista, setPista] = useState<{ dato: UnaPista; x: number; y: number } | null>(null);
  const de = (dato: UnaPista) => {
    const poner = (e: { readonly currentTarget: Element }) => {
      const caja = e.currentTarget.getBoundingClientRect();
      setPista({ dato, x: caja.left + caja.width / 2, y: Math.max(caja.top, 8) });
    };
    return {
      tabIndex: 0,
      role: 'img',
      'aria-label': `${dato.titulo}: ${dato.filas.map((f) => `${f.que} ${f.cuanto}`).join(', ')}`,
      onPointerEnter: poner,
      onPointerDown: poner,
      onFocus: poner,
      onPointerLeave: () => {
        setPista(null);
      },
      onBlur: () => {
        setPista(null);
      },
    };
  };
  const dibujo =
    pista === null
      ? null
      : createPortal(
          <div className="syn">
            <div
              className="pista si"
              aria-hidden
              style={{
                left: Math.min(Math.max(pista.x, 138), window.innerWidth - 138),
                top: pista.y,
                transform: 'translate(-50%, 8px)',
                minWidth: 170,
              }}
            >
              <b>{pista.dato.titulo}</b>
              {pista.dato.filas.map((f) => (
                <span key={f.que}>
                  <i>
                    {f.color !== undefined && (
                      <em className="punto" style={{ '--p': f.color } as CSSProperties} />
                    )}
                    {f.que}
                  </i>
                  {f.cuanto}
                </span>
              ))}
            </div>
          </div>,
          document.body,
        );
  return { de, dibujo };
}
