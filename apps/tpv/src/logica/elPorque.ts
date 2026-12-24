import type { ErrorDeLaApi } from '@estook/cliente-api';

/** Lo que dice Estook de por qué no: su motivo, si lo da, y si no el del catálogo (0216). */
export function elPorque(error: ErrorDeLaApi): string {
  const porque = error.detalle?.['porque'];
  return typeof porque === 'string' ? porque : error.quePasa;
}
