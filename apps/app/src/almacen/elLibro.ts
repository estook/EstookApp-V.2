import type { MovimientoDelLibro } from './contrato.ts';

export function laHora(instante: string): string {
  return new Date(instante).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

/** Las líneas por día, en el orden en que llegan, que ya es de nuevo a viejo. */
export function agruparPorDia(
  lineas: readonly MovimientoDelLibro[],
): readonly (readonly [string, readonly MovimientoDelLibro[]])[] {
  const dias = new Map<string, MovimientoDelLibro[]>();
  for (const linea of lineas) {
    const delDia = dias.get(linea.fechaOperativa);
    if (delDia === undefined) dias.set(linea.fechaOperativa, [linea]);
    else delDia.push(linea);
  }
  return [...dias.entries()];
}
