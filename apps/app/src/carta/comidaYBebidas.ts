import type { IconoDeLaSeccion } from '@estook/dominio';
import {
  comoSeVeLaSeccionDeLaCarta,
  type MiCarta,
  type UnaSeccion,
  type UnPlato,
} from './contrato.ts';

/**
 * **La Carta en cuatro** (0190; 0185, maqueta 2): Comida y Bebidas, cada una con lo suyo. Por dentro
 * sigue siendo **un solo catálogo**: el ticket, el almacén y los informes no cambian de sitio; solo
 * se reparte lo que se ve.
 *
 * **Se reparte por secciones, no plato a plato**: una sección no se parte en dos pantallas. Una
 * sección es de bebidas si la mayoría de sus platos lo son (lo que es cada uno para Hacienda,
 * 0185); vacía, lo dice su icono (la cerveza, la copa, el café…). Un plato sin sección va por lo que
 * es él.
 */
export type ParteDeLaCarta = 'comida' | 'bebidas';

/** Lo que se mira en Análisis (0190): una parte, o toda la carta. */
export type LoQueSeAnaliza = ParteDeLaCarta | 'todo';

const ICONOS_DE_BEBER: ReadonlySet<IconoDeLaSeccion> = new Set<IconoDeLaSeccion>([
  'beer',
  'wine',
  'martini',
  'cup-soda',
  'glass-water',
  'coffee',
  'milk',
]);

/** Si un plato es una bebida, por lo que es para Hacienda. Una API de antes no lo dice: comida. */
export function esUnaBebida(plato: Pick<UnPlato, 'paraHacienda'>): boolean {
  return plato.paraHacienda?.categoria.startsWith('bebida_') === true;
}

/** Las secciones que van en Bebidas. */
export function lasSeccionesDeBebidas(carta: MiCarta): ReadonlySet<string> {
  const cuentas = new Map<string, { bebidas: number; todos: number }>();
  for (const plato of carta.platos) {
    if (plato.seccionId === null) continue;
    const cuenta = cuentas.get(plato.seccionId) ?? { bebidas: 0, todos: 0 };
    cuentas.set(plato.seccionId, {
      bebidas: cuenta.bebidas + (esUnaBebida(plato) ? 1 : 0),
      todos: cuenta.todos + 1,
    });
  }
  const deBebidas = new Set<string>();
  for (const seccion of carta.secciones) {
    const cuenta = cuentas.get(seccion.id);
    const esDeBeber =
      cuenta === undefined
        ? ICONOS_DE_BEBER.has(comoSeVeLaSeccionDeLaCarta(seccion).icono)
        : cuenta.bebidas * 2 > cuenta.todos;
    if (esDeBeber) deBebidas.add(seccion.id);
  }
  return deBebidas;
}

/** A qué parte va un plato: la de su sección, o la suya si no tiene. */
export function laParteDelPlato(
  plato: Pick<UnPlato, 'seccionId' | 'paraHacienda'>,
  secciones: readonly Pick<UnaSeccion, 'id'>[],
  deBebidas: ReadonlySet<string>,
): ParteDeLaCarta {
  const seccionId = plato.seccionId;
  if (seccionId !== null && secciones.some((s) => s.id === seccionId)) {
    return deBebidas.has(seccionId) ? 'bebidas' : 'comida';
  }
  return esUnaBebida(plato) ? 'bebidas' : 'comida';
}

/** La carta de una parte: sus secciones y sus platos. */
export function laParteDeLaCarta(carta: MiCarta, parte: ParteDeLaCarta): MiCarta {
  const deBebidas = lasSeccionesDeBebidas(carta);
  return {
    ...carta,
    secciones: carta.secciones.filter(
      (s) => (deBebidas.has(s.id) ? 'bebidas' : 'comida') === parte,
    ),
    platos: carta.platos.filter((p) => laParteDelPlato(p, carta.secciones, deBebidas) === parte),
  };
}

/** Si se mira lo de una sección o un plato, según lo que se analiza (todo, o una parte). */
export function entraEnLoQueSeAnaliza(parte: ParteDeLaCarta, que: LoQueSeAnaliza): boolean {
  return que === 'todo' || que === parte;
}
