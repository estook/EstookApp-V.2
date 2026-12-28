import { useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { bajarElDocumento, type UnDocumento } from '../documentos/BotonDelDocumento.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';

/** Bajar un documento del APPCC: cuál se está haciendo, cómo se llama el que ya está y si ha fallado. */
export function usarBajar() {
  const { cliente } = usarSesion();
  const [bajando, setBajando] = useState<string | null>(null);
  const [bajado, setBajado] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  return {
    bajando,
    bajado,
    error,
    bajar: async (
      consulta: string,
      parametros: Readonly<Record<string, string>>,
    ): Promise<boolean> => {
      setBajando(consulta);
      setBajado(null);
      setError(null);
      const respuesta = await cliente.consultar<UnDocumento>(consulta, { ...parametros });
      setBajando(null);
      if (!respuesta.ok) {
        setError(respuesta.error);
        return false;
      }
      setBajado(bajarElDocumento(respuesta.datos).name);
      return true;
    },
  };
}
