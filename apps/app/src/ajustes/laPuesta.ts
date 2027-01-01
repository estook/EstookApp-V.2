/** Su dirección: `/ajustes/puesta-en-marcha`. */
export const PUESTA_EN_MARCHA = 'puesta-en-marcha';
export const RUTA_DE_LA_PUESTA = `/ajustes/${PUESTA_EN_MARCHA}`;

const PREFIJO = 'estook.puesta-en-marcha-vista.';

/** Si en este aparato ya se ha entrado en la de este local. Sin poder leerlo, sí: no se insiste. */
export function yaSeHaVisto(localId: string): boolean {
  try {
    return window.localStorage.getItem(PREFIJO + localId) !== null;
  } catch {
    return true;
  }
}

export function apuntarQueSeHaVisto(localId: string): void {
  try {
    window.localStorage.setItem(PREFIJO + localId, '1');
  } catch {
    // En navegación privada no se guarda: la próxima vez se vuelve a entrar por aquí.
  }
}
