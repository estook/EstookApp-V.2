import { describe, expect, it } from 'vitest';
import {
  TIPOS_DE_BEBIDA_DE_SERIE,
  elTipoDeSerieQueToca,
  laSeccionDelTipo,
  losDeSerieQueFaltan,
} from './tipos-de-bebida.ts';

/** El de serie que se llama así: si no está, la prueba falla aquí y no más abajo. */
function elDeSerie(nombre: string) {
  const tipo = TIPOS_DE_BEBIDA_DE_SERIE.find((t) => t.nombre === nombre);
  if (tipo === undefined) throw new Error(`No hay un tipo de serie «${nombre}»`);
  return tipo;
}

describe('el tipo de una bebida nueva (0190, parte 3)', () => {
  it('cada camino va a su tipo de serie', () => {
    expect(elTipoDeSerieQueToca('cerveza')?.nombre).toBe('Cervezas');
    expect(elTipoDeSerieQueToca('combinado')?.nombre).toBe('Copas y cócteles');
    expect(elTipoDeSerieQueToca('cafe')?.nombre).toBe('Cafés e infusiones');
    expect(elTipoDeSerieQueToca('destilado')?.nombre).toBe('Licores y chupitos');
    // Lo que no se sabe qué es no se adivina: va a «Sin tipo».
    expect(elTipoDeSerieQueToca(null)).toBeNull();
  });

  it('busca la sección del local que hace de ese tipo, aunque se llame algo distinto', () => {
    const cervezas = elDeSerie('Cervezas');
    const cafes = elDeSerie('Cafés e infusiones');
    const delLocal = [{ nombre: 'Cervezas de grifo' }, { nombre: 'Cafes' }, { nombre: 'Postres' }];
    expect(laSeccionDelTipo(cervezas, delLocal)?.nombre).toBe('Cervezas de grifo');
    expect(laSeccionDelTipo(cafes, delLocal)?.nombre).toBe('Cafes');
    // La que se llama igual gana a la que solo empieza igual.
    expect(laSeccionDelTipo(cervezas, [...delLocal, { nombre: 'Cervezas' }])?.nombre).toBe(
      'Cervezas',
    );
    const vinos = elDeSerie('Vinos y cava');
    expect(laSeccionDelTipo(vinos, delLocal)).toBeNull();
  });

  it('los de serie que faltan son los que el local aún no tiene', () => {
    const faltan = losDeSerieQueFaltan([{ nombre: 'Aguas' }, { nombre: 'Refrescos' }]);
    expect(faltan.map((t) => t.nombre)).not.toContain('Aguas');
    expect(faltan).toHaveLength(TIPOS_DE_BEBIDA_DE_SERIE.length - 2);
  });
});
