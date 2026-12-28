import { useEffect, useRef, useState } from 'react';

/** Lo ancho que es de verdad, para dibujar a su medida y que las letras no se estiren. */
export function usarLoAncho() {
  const donde = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);
  useEffect(() => {
    const caja = donde.current;
    if (caja === null) return undefined;
    const medir = () => {
      setAncho(Math.floor(caja.clientWidth));
    };
    medir();
    const mira = new ResizeObserver(medir);
    mira.observe(caja);
    return () => {
      mira.disconnect();
    };
  }, []);
  return { donde, ancho };
}
