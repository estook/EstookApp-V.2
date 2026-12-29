import { useEffect, useState } from 'react';
import { useIsFetching } from '@tanstack/react-query';

/**
 * Si cada cuadro tiene ya lo suyo. Al llegar crecen y empujan lo de debajo, y un botón que se mueve entre
 * bajar el dedo y levantarlo pierde el toque (lección 412). Una vez en su sitio, ya no vuelve atrás.
 */
export function usarTodoEnSuSitio(hayPagina: boolean): boolean {
  const llegando = useIsFetching({ predicate: (q) => q.state.data === undefined });
  const [quieto, setQuieto] = useState(false);
  useEffect(() => {
    if (!hayPagina || llegando > 0) return;
    // Un momento: los cuadros piden lo suyo justo después de pintarse.
    const reloj = setTimeout(() => {
      setQuieto(true);
    }, 150);
    return () => {
      clearTimeout(reloj);
    };
  }, [hayPagina, llegando]);
  return quieto;
}
