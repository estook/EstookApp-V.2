import { useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarApuntarEnElAppcc } from './usarElAppcc.ts';

/** Apuntar algo con su «cargando» y su error. Devuelve nulo si no ha salido. */
export function usarHacerEnElAppcc() {
  const apuntar = usarApuntarEnElAppcc();
  const [haciendo, setHaciendo] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- la forma de lo que vuelve la afirma quien llama, como en `cliente.ejecutar<T>`
  async function hacer<T>(
    comando: string,
    entrada: unknown,
    que: string,
    tocaElAlmacen = false,
  ): Promise<{ readonly datos: T | null } | null> {
    setError(null);
    setHaciendo(true);
    const resultado = await apuntar<T>(comando, entrada, que, tocaElAlmacen);
    setHaciendo(false);
    if (resultado.tipo === 'error') {
      setError(resultado.error);
      return null;
    }
    return { datos: resultado.tipo === 'hecho' ? resultado.datos : null };
  }
  return { hacer, haciendo, error, setError };
}
