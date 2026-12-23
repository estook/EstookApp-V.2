import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { UnAparato } from '../datos/tipos.ts';

/** **Permitir que una caja sea la de centro, o quitárselo** (0211), y volver a leer Aparatos. */
export function usarElPermisoDelCentro(aparato: UnAparato) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  async function hacer(que: 'permitir_la_caja_de_centro' | 'quitar_la_caja_de_centro') {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar(que, { terminal_id: aparato.id });
    if (respuesta.ok) await cache.invalidateQueries({ queryKey: ['los_aparatos'] });
    else setError(respuesta.error);
    setOcupado(false);
    return respuesta.ok;
  }
  return { ocupado, error, hacer };
}
