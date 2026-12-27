import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usarSesion } from '../sesion/Sesion.tsx';
import { EN_QUE_LOCAL } from './usarQueHacer.ts';

/**
 * **El aviso del móvil, en su local** (0199): la dirección dice de cuál es. Si se está en otro —o en el
 * Centro de control (0230)—, se cambia antes de enseñar nada: ese pedido en este local no existe.
 *
 * Contesta si se está cambiando, para no pintar mientras lo del local de antes.
 */
export function usarElLocalDelAviso(): boolean {
  const { yo, cambiarDeSitio } = usarSesion();
  const navegar = useNavigate();
  const [parametros, ponerParametros] = useSearchParams();
  const localDelAviso = parametros.get(EN_QUE_LOCAL);
  const hayQueCambiar =
    localDelAviso !== null &&
    localDelAviso !== (yo?.local?.id ?? null) &&
    yo?.locales.some((l) => l.id === localDelAviso) === true;
  useEffect(() => {
    if (localDelAviso === null) return;
    const limpios = new URLSearchParams(parametros);
    limpios.delete(EN_QUE_LOCAL);
    void (async () => {
      if (hayQueCambiar && !(await cambiarDeSitio({ local: localDelAviso }))) {
        void navegar('/', { replace: true });
        return;
      }
      ponerParametros(limpios, { replace: true });
    })();
    // Una vez por aviso: lo que decide es el local que trae, no la identidad de lo demás.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localDelAviso]);
  return hayQueCambiar;
}
