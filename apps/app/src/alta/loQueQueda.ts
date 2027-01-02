import type { CasillasDeGoogle } from './BuscarTuLocal.tsx';

/** Las casillas que rellena Google. */
export interface LoQueRellena {
  readonly nombre: string;
  readonly direccion: string;
  readonly codigoPostal: string;
  readonly poblacion: string;
  readonly provincia: string;
  readonly telefono: string;
}

/**
 * **Cómo quedan las casillas al elegir en Google** (0283), contando siempre desde lo que había antes de la primera
 * elección: quien toca el local equivocado y luego el suyo no se queda con el teléfono del otro. La dirección va
 * entera o no va: una calle nueva con el código postal de antes no es de ningún sitio.
 */
export function loQueQueda(antes: LoQueRellena, c: CasillasDeGoogle): LoQueRellena {
  const traeDireccion = c.direccion !== null || c.codigoPostal !== null || c.poblacion !== null;
  return {
    nombre: c.nombre ?? antes.nombre,
    direccion: traeDireccion ? (c.direccion ?? '') : antes.direccion,
    codigoPostal: traeDireccion ? (c.codigoPostal ?? '') : antes.codigoPostal,
    poblacion: traeDireccion ? (c.poblacion ?? '') : antes.poblacion,
    provincia: traeDireccion ? (c.provincia ?? '') : antes.provincia,
    telefono: c.telefono === null ? antes.telefono : c.telefono.replace(/[^0-9+ ()-]/g, '').trim(),
  };
}
