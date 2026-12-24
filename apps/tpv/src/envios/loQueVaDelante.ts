import type { ClienteApi, ErrorDeLaApi } from '@estook/cliente-api';
import { esperarALosEnvios, lasMesasQueEsperan } from './losEnvios.ts';

/** Lo que esperan cobrar, liberar o mover a lo que va de camino en su mesa. */
const TOPE_DE_QUIEN_ESPERA_MS = 20_000;
/** Lo que espera la puerta: quien entra no se queda de pie. */
const TOPE_DE_LA_PUERTA_MS = 6_000;

/** Antes de que entre otro con su PIN: entrar cierra el turno de quien mandó lo que va de camino. */
export async function esperarALoQueVaDeCamino(): Promise<void> {
  await esperarALosEnvios(() => true, TOPE_DE_LA_PUERTA_MS);
}

function dicho(quePasa: string, queSePuedeHacer: string): ErrorDeLaApi {
  return { codigo: 'todavia_no', quePasa, queSePuedeHacer, boton: null };
}

/**
 * **Antes de hacer algo en una mesa, lo que lleva de camino** (0215): nulo si se puede seguir; si no llegó
 * o tarda demasiado, por qué no se hace. Las demás mesas no esperan.
 */
export async function loQueVaDelante(
  nombre: string,
  entrada: unknown,
): Promise<ErrorDeLaApi | null> {
  const mesas = new Set(lasMesasQueEsperan(nombre, entrada));
  if (mesas.size === 0) return null;
  const como = await esperarALosEnvios((e) => mesas.has(e.cuentaId), TOPE_DE_QUIEN_ESPERA_MS);
  if (como === 'no_llego') {
    return dicho(
      'Lo último que se envió de esta mesa no ha llegado a la cocina.',
      'Míralo antes de seguir: sus platos están otra vez sin mandar.',
    );
  }
  if (como === 'tarda') {
    return dicho(
      'Lo último de esta mesa aún va de camino a la cocina.',
      'Se sigue intentando. Prueba otra vez en un momento.',
    );
  }
  return null;
}

/** El cliente de siempre, con lo de cada mesa en su orden. */
export function conLosEnviosDelante(cliente: ClienteApi): ClienteApi {
  return {
    consultar: (nombre, parametros) => cliente.consultar(nombre, parametros),
    ejecutar: async (nombre, entrada, opciones) => {
      const error = await loQueVaDelante(nombre, entrada);
      if (error !== null) return { ok: false, error, correlacionId: '' };
      return cliente.ejecutar(nombre, entrada, opciones);
    },
  };
}
