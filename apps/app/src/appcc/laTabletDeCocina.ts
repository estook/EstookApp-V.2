/**
 * La tablet de cocina (0238): en qué dirección vive, y su llave, guardada **en ella**. Es lo único que le dice
 * a Estook de qué local es; en Estook solo queda su huella. Si se borra de aquí, hay que volver a ponerla.
 */
const DONDE_VIVE = 'estook.tablet-del-appcc';

export function leerLaLlaveDeLaTablet(): string | null {
  try {
    return window.localStorage.getItem(DONDE_VIVE);
  } catch {
    return null;
  }
}

/** Falso si el navegador no deja guardarla (ventana privada): al recargar no sabría de dónde es. */
export function guardarLaLlaveDeLaTablet(llave: string | null): boolean {
  try {
    if (llave === null) window.localStorage.removeItem(DONDE_VIVE);
    else window.localStorage.setItem(DONDE_VIVE, llave);
    return true;
  } catch {
    return false;
  }
}

export const RUTA_DE_LA_TABLET = '#/tablet-de-cocina';
export const esLaTabletDeCocina = (hash: string) =>
  hash === RUTA_DE_LA_TABLET || hash.startsWith(`${RUTA_DE_LA_TABLET}?`);
