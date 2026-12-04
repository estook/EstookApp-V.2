import { useEffect, useRef, useState } from 'react';

/**
 * **El latido breve** (0163): tres latidos al marchar un pase, al salir un plato o al acabar un pase,
 * y luego quieta. Se nota porque cambia lo que dice la mesa en cocina o en listo; al abrir la sala,
 * no late nada.
 */
export function usarElLatido(clave: string | null): boolean {
  const antes = useRef(clave);
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (clave === antes.current) return;
    antes.current = clave;
    if (clave === null) return;
    setLate(true);
    const reloj = setTimeout(() => {
      setLate(false);
    }, 3_500);
    return () => {
      clearTimeout(reloj);
    };
  }, [clave]);
  return late;
}
