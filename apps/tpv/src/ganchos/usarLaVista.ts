import { useState } from 'react';

const CLAVE_DE_LA_VISTA = 'estook-tpv-vista-de-la-sala';

/** «Plano» o «Mesas», guardado en este aparato: la tablet de un camarero puede preferir las mesas. */
export function usarLaVista(): readonly ['plano' | 'mesas', (vista: 'plano' | 'mesas') => void] {
  const [vista, setVista] = useState<'plano' | 'mesas'>(() => {
    try {
      return localStorage.getItem(CLAVE_DE_LA_VISTA) === 'mesas' ? 'mesas' : 'plano';
    } catch {
      return 'plano';
    }
  });
  const poner = (nueva: 'plano' | 'mesas') => {
    setVista(nueva);
    try {
      localStorage.setItem(CLAVE_DE_LA_VISTA, nueva);
    } catch {
      // Sin dónde guardarlo (modo privado): vale para esta vez.
    }
  };
  return [vista, poner];
}
