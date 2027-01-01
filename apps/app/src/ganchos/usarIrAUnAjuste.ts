import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { DIRECCION_DE_ESTOOK_TPV } from '../pantallas/direccionDeEstookTpv.ts';
import { EN_ESTOOK_TPV } from '../pantallas/lasSeccionesDeAjustes.ts';

/**
 * Ir a un ajuste esté donde esté: en Ajustes, en otra pantalla de Estook o en Estook TPV, que es otra
 * aplicación y tiene su propia puerta. Con `volverA`, al cerrar su hoja se vuelve a esa dirección.
 */
export function usarIrAUnAjuste(): (ruta: string, volverA?: string) => void {
  const navegar = useNavigate();
  return useCallback(
    (ruta: string, volverA?: string) => {
      if (ruta.startsWith(EN_ESTOOK_TPV)) {
        window.location.assign(`${DIRECCION_DE_ESTOOK_TPV}#/${ruta.slice(EN_ESTOOK_TPV.length)}`);
        return;
      }
      void navegar(ruta, volverA === undefined ? undefined : { state: { volverA } });
    },
    [navegar],
  );
}
