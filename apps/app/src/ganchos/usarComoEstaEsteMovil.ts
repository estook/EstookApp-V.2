import { useCallback, useEffect, useState } from 'react';
import { comoEstaEsteMovil, type ComoEstaElMovil } from '../sinConexion/avisosAlMovil.ts';
import type { MiMovil } from './usarMiMovil.ts';

/** Cómo está este aparato para recibir avisos: lo dice su fila de Ajustes › Avisos, y su hoja. */
export function usarComoEstaEsteMovil(datos: MiMovil | undefined): {
  readonly como: ComoEstaElMovil | null;
  readonly mirar: () => Promise<void>;
} {
  const [como, setComo] = useState<ComoEstaElMovil | null>(null);
  const encendido = datos?.encendido;
  const mirar = useCallback(async () => {
    if (encendido === undefined) return;
    setComo(await comoEstaEsteMovil(encendido));
  }, [encendido]);
  useEffect(() => {
    void mirar();
  }, [mirar]);
  return { como, mirar };
}
