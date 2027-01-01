import type { FogonYYo } from '../fogon/contrato.ts';
import { usarLectura } from './usarLectura.ts';

/** Lo que lleva gastado de Fogón este mes. Nulo sin local puesto, sin Fogón o si aún no se sabe. */
export function usarLoDeFogonEsteMes(activa = true) {
  const fogon = usarLectura<FogonYYo>('fogon_y_yo', {}, activa);
  return fogon.data?.habla === true ? (fogon.data.queda.gestion ?? null) : null;
}
