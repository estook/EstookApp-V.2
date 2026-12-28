import { useEffect, useState } from 'react';
import type { ClienteApi } from '@estook/cliente-api';

/**
 * Si el local tiene el APPCC configurado (0238): entonces la pantalla de cocina enseña su botón, y si no, no
 * hay un botón que no lleve a nada. Se mira al encender y cada diez minutos, y se recuerda para arrancar sin
 * internet.
 */
const DONDE = 'estook.tpv.hay-appcc';
const CADA = 10 * 60_000;

function loRecordado(): boolean {
  try {
    return localStorage.getItem(DONDE) === 'si';
  } catch {
    return false;
  }
}

export function usarHayAppcc(cliente: ClienteApi, llave: string, activo: boolean): boolean {
  const [hay, setHay] = useState(loRecordado);
  useEffect(() => {
    if (!activo) return undefined;
    let vive = true;
    const mirar = async () => {
      const respuesta = await cliente.ejecutar<{ readonly hoy: { readonly plan: unknown } }>(
        'la_tablet_del_appcc',
        { llave },
      );
      // Sin internet, o con una API que aún no lo tiene, se queda como estaba.
      if (!vive || !respuesta.ok) return;
      const si = respuesta.datos.hoy.plan !== null;
      setHay(si);
      try {
        localStorage.setItem(DONDE, si ? 'si' : 'no');
      } catch {
        // Sin almacenamiento, se vuelve a mirar al recargar.
      }
    };
    void mirar();
    const cada = setInterval(() => void mirar(), CADA);
    return () => {
      vive = false;
      clearInterval(cada);
    };
  }, [cliente, llave, activo]);
  return activo && hay;
}
