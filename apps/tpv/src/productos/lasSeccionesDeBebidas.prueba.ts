import { describe, expect, it } from 'vitest';
import { lasSeccionesQueSonDeBebidas } from './lasSeccionesDeBebidas.ts';

/** Qué secciones del TPV se cambian en «Bebidas» (0199, parte 2, punto 11). */
type Entrada = Parameters<typeof lasSeccionesQueSonDeBebidas>;
type Carta = NonNullable<Entrada[1]>;

const plato = (id: string, seccionId: string | null, esBebida: boolean) =>
  ({
    id,
    seccionId,
    nombre: id,
    descripcion: null,
    precioCentimos: 100,
    orden: 0,
    activo: true,
    version: 1,
    vinculadoA: null,
    agotado: null,
    paraHacienda: { categoria: esBebida ? 'bebida_alcoholica' : 'comida' },
  }) as unknown as Carta['platos'][number];

const carta: Carta = {
  puedeEditar: true,
  secciones: [
    { id: 's-cervezas', nombre: 'Cervezas' },
    { id: 's-cafes', nombre: 'Cafés e infusiones' },
    { id: 's-entrantes', nombre: 'Entrantes' },
    { id: 's-agua', nombre: 'Aguas' },
  ],
  platos: [
    plato('cana', 's-cervezas', true),
    plato('solo', 's-cafes', true),
    plato('cortado', 's-cafes', true),
    plato('croquetas', 's-entrantes', false),
    plato('agua', 's-agua', true),
  ],
};

const pagina = (
  id: string,
  deLaSeccion: string | null,
  platos: readonly string[],
  deSiempre: string | null = null,
) =>
  ({
    id,
    deLaSeccion,
    deSiempre,
    botones: platos.map((platoId) => ({ platoId })),
  }) as unknown as Entrada[0][number];

describe('las secciones del TPV que son de bebidas', () => {
  it('la que viene de un tipo de bebida, también vacía; la de comida, no', () => {
    const suyas = lasSeccionesQueSonDeBebidas(
      [pagina('cervezas', 'Cervezas', []), pagina('entrantes', 'Entrantes', ['croquetas'])],
      carta,
    );
    expect([...suyas]).toEqual([['cervezas', 's-cervezas']]);
  });

  it('los cafés de siempre, por lo que llevan; «Pan y agua», nunca', () => {
    const suyas = lasSeccionesQueSonDeBebidas(
      [pagina('cafes', null, ['solo', 'cortado'], 'cafes'), pagina('pan', null, ['agua'], 'pan')],
      carta,
    );
    expect([...suyas]).toEqual([['cafes', 's-cafes']]);
  });

  it('una hecha en el TPV: si lleva tanta comida como bebida, es de comida; y vacía, también', () => {
    const suyas = lasSeccionesQueSonDeBebidas(
      [pagina('del-dia', null, ['cana', 'croquetas']), pagina('nueva', null, [])],
      carta,
    );
    expect(suyas.size).toBe(0);
  });

  it('sin la carta (leyéndola, o sin permiso para verla), ninguna: como siempre', () => {
    expect(lasSeccionesQueSonDeBebidas([pagina('cervezas', 'Cervezas', [])], undefined).size).toBe(
      0,
    );
  });
});
