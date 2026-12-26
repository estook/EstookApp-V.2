import { sinAcentos } from '@estook/dominio';
import type { UnRestaurante } from './contrato.ts';

/** En qué orden salen los restaurantes y cuáles, con lo que se ha elegido y escrito (0230). */
export type Orden = 'atencion' | 'nombre' | 'ventas' | 'peor';

export const ORDENES: readonly (readonly [Orden, string])[] = [
  ['atencion', 'Primero, los que necesitan atención'],
  ['peor', 'Primero, los que peor van'],
  ['ventas', 'Primero, los que más venden'],
  ['nombre', 'Por su nombre'],
];

/** Las zonas con las que se trabaja, y cuántos hay en cada una: de más a menos. */
export function lasZonas(
  restaurantes: readonly UnRestaurante[],
): readonly (readonly [string, number])[] {
  const cuantos = new Map<string, number>();
  for (const { area } of restaurantes) {
    if (area !== null) cuantos.set(area, (cuantos.get(area) ?? 0) + 1);
  }
  return [...cuantos].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));
}

export function losQueSeVen(
  restaurantes: readonly UnRestaurante[],
  a: { readonly orden: Orden; readonly zona: string | null; readonly texto: string },
): readonly UnRestaurante[] {
  const buscado = sinAcentos(a.texto.trim());
  const porNombre = (x: UnRestaurante, y: UnRestaurante) => x.nombre.localeCompare(y.nombre, 'es');
  const nada = Number.POSITIVE_INFINITY;
  return restaurantes
    .filter((r) => a.zona === null || r.area === a.zona)
    .filter((r) => buscado === '' || sinAcentos(r.nombre).includes(buscado))
    .slice()
    .sort((x, y) => {
      switch (a.orden) {
        case 'atencion':
          return Number(y.atencion.length > 0) - Number(x.atencion.length > 0) || porNombre(x, y);
        case 'ventas':
          return (y.ventas?.valor ?? -1) - (x.ventas?.valor ?? -1) || porNombre(x, y);
        case 'peor': {
          const [cx, cy] = [x.ventas?.cambio ?? nada, y.ventas?.cambio ?? nada];
          return cx === cy ? porNombre(x, y) : cx - cy;
        }
        case 'nombre':
          return porNombre(x, y);
      }
    });
}
