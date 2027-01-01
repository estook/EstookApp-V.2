import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * Mandar algo a la API desde una hoja: si está ocupado, qué falló y qué se vuelve a leer al acabar. Devuelve
 * lo que contesta, o nulo si falla.
 */
export function usarMandar(seRelee: readonly string[]) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const claves = seRelee.join('|');

  const hacer = useCallback(
    async <T>(nombre: string, entrada: Record<string, unknown> = {}): Promise<T | null> => {
      setOcupado(true);
      setError(null);
      const respuesta = await cliente.ejecutar<T>(nombre, entrada);
      setOcupado(false);
      if (!respuesta.ok) {
        setError(respuesta.error);
        return null;
      }
      await Promise.all(
        claves.split('|').map((clave) => cache.invalidateQueries({ queryKey: [clave] })),
      );
      return respuesta.datos;
    },
    [cliente, cache, claves],
  );
  return { hacer, ocupado, error };
}
