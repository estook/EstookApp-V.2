import { useEffect, useState } from 'react';

const DONDE_SE_GUARDA_EL_MENU = 'estook.menu';

function leerElMenu(): boolean {
  try {
    const guardado = window.localStorage.getItem(DONDE_SE_GUARDA_EL_MENU);
    if (guardado === 'abierto') return true;
    if (guardado === 'plegado') return false;
  } catch {
    /* sin almacenamiento, se decide por el ancho */
  }
  return window.innerWidth >= 1280;
}

/**
 * El menú del ordenador, abierto o plegado (la experiencia, 0083). Se recuerda en el aparato, y es el mismo
 * dentro de un local y en el Centro de control; la primera vez, abierto si la pantalla es ancha y plegado en
 * una de portátil, donde cada centímetro es para el trabajo.
 */
export function usarElMenuAbierto(): readonly [boolean, (abierto: boolean) => void] {
  const [abierto, setAbierto] = useState(leerElMenu);
  useEffect(() => {
    try {
      window.localStorage.setItem(DONDE_SE_GUARDA_EL_MENU, abierto ? 'abierto' : 'plegado');
    } catch {
      /* en navegación privada no se recuerda, y no pasa nada */
    }
  }, [abierto]);
  return [abierto, setAbierto];
}
