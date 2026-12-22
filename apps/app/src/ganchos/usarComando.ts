import { useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';

interface UnComando<T> {
  readonly ejecutar: (entrada: Record<string, unknown>) => Promise<{ readonly datos: T } | null>;
  readonly ejecutando: boolean;
  readonly error: ErrorDeLaApi | null;
}

/**
 * Un comando de la API con lo que toda pantalla necesita de él: si está en marcha y qué ha fallado.
 * `ejecutar` devuelve lo que contesta, o nulo si no ha salido (y entonces `error` lo dice).
 */
export function usarComando<T = unknown>(nombre: string): UnComando<T> {
  const { cliente } = usarSesion();
  const [ejecutando, setEjecutando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  async function ejecutar(entrada: Record<string, unknown>): Promise<{ readonly datos: T } | null> {
    setEjecutando(true);
    setError(null);
    const respuesta = await cliente.ejecutar<T>(nombre, entrada);
    setEjecutando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return null;
    }
    return { datos: respuesta.datos };
  }

  return { ejecutar, ejecutando, error };
}
