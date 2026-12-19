import { seVeElCobroConTarjeta, type MiCobroConTarjeta } from './contrato.ts';

/**
 * **Si «Cobro con tarjeta» sale en Ajustes, desde el primer momento** (0199, punto 7; Richi, 19-dic:
 * «no sale hasta que toco algo»).
 *
 * La sección solo se enseña a quien se le ofrece (0161) y eso lo contesta la API, así que salía tarde y
 * movía la lista; y si esa petición fallaba una vez, no salía. Ahora el aparato recuerda lo último que
 * contestó **en ese local**: si salía, sale ya, en su sitio, y lo que conteste la API manda. No guarda
 * nada del cobro: solo si la sección sale.
 */
const PREFIJO = 'estook.cobro-con-tarjeta.';

export function recordarSiSeVe(localId: string, seVe: boolean): void {
  try {
    if (seVe) window.localStorage.setItem(PREFIJO + localId, 'si');
    else window.localStorage.removeItem(PREFIJO + localId);
  } catch {
    /* en navegación privada no se recuerda: sale cuando conteste la API */
  }
}

function seRecuerda(localId: string): boolean {
  try {
    return window.localStorage.getItem(PREFIJO + localId) === 'si';
  } catch {
    return false;
  }
}

/** Lo que dice la API, si ya ha contestado; si no, lo último que contestó en este local. */
export function seVeEnAjustes(
  localId: string | null,
  contestado: MiCobroConTarjeta | undefined,
): boolean {
  if (contestado !== undefined) return seVeElCobroConTarjeta(contestado);
  return localId !== null && seRecuerda(localId);
}
