import { createContext, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { usarEntrarEn } from './usarElCentro.ts';

/** El restaurante de la conversación, cuando no se está dentro de él (0230). Nulo, se está dentro. */
export const RestauranteDelChat = createContext<string | null>(null);

/** Abrir lo de una tarjeta del chat: si es de otro restaurante, primero se entra en él. */
export function usarIrDesdeElChat(): (ruta: string) => void {
  const restaurante = useContext(RestauranteDelChat);
  const navegar = useNavigate();
  const entrarEn = usarEntrarEn();
  return (ruta) => {
    if (restaurante === null) void navegar(ruta);
    else void entrarEn(restaurante, ruta);
  };
}
