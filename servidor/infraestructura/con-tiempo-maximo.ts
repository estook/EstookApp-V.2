/**
 * **Pedir algo a un servicio de fuera sin esperarlo para siempre** (0219). Al correo, a Google y a Stripe se
 * les esperaba sin límite: si uno se quedaba colgado, quien creaba su cuenta o pagaba también, con el
 * círculo dando vueltas. Pasado el tiempo, o si ni se llega a él, es que «no contesta», con el fallo que
 * cada uno ya sabe explicar.
 */
export const LO_QUE_SE_ESPERA_MS = 10_000;

/** El 504 de siempre: quien tenía que contestar no lo ha hecho a tiempo. */
export const NO_HA_CONTESTADO = 504;

export async function pedirConTiempo(
  direccion: string,
  peticion: RequestInit,
  siNoContesta: () => Error,
  espera: number = LO_QUE_SE_ESPERA_MS,
): Promise<Response> {
  try {
    return await fetch(direccion, { ...peticion, signal: AbortSignal.timeout(espera) });
  } catch {
    throw siNoContesta();
  }
}
