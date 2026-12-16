import { describe, expect, it } from 'vitest';
import type { MiCarta, UnaSeccion, UnPlato } from './contrato.ts';
import {
  TIPOS_DE_SERIE,
  elParaHaciendaDelTipo,
  esDistintaDeSuTipo,
  lasBebidasPorTipos,
  losDeSerieQueFaltan,
  loQueDejaEnCentimos,
} from './bebidasPorTipos.ts';

const seccion = (id: string, nombre: string, paraHacienda?: UnaSeccion['paraHacienda']) =>
  ({ id, nombre, orden: 0, ...(paraHacienda === undefined ? {} : { paraHacienda }) }) as UnaSeccion;
const bebida = (id: string, seccionId: string | null, categoria?: string, orden = 0): UnPlato =>
  ({
    id,
    nombre: id,
    seccionId,
    orden,
    activo: true,
    ...(categoria === undefined
      ? {}
      : { paraHacienda: { categoria, elegida: false, dudaCon: null, porque: null } }),
  }) as unknown as UnPlato;
const carta = (secciones: UnaSeccion[], platos: UnPlato[]): MiCarta => ({
  puedeEditar: true,
  canales: [],
  secciones,
  platos,
});

describe('lo que te deja una bebida, en euros y sin IVA (0190; lección 337)', () => {
  it('la Fanta de 2,50 € al 10 %, con un coste de 0,72 €, deja 1,55 €', () => {
    // 2,50 € sin el 10 % son 2,27 €; menos 0,72 €, 1,55 €. Nunca un «−3070 %».
    expect(loQueDejaEnCentimos(250, 0.1, 72)).toBe(155);
  });

  it('la caña de la maqueta: 2,20 € y 0,44 € de coste dejan 1,56 €', () => {
    expect(loQueDejaEnCentimos(220, 0.1, 44)).toBe(156);
  });

  it('sin precio, sin coste o sin tipo de IVA no se inventa nada', () => {
    expect(loQueDejaEnCentimos(null, 0.1, 44)).toBeNull();
    expect(loQueDejaEnCentimos(220, null, 44)).toBeNull();
    expect(loQueDejaEnCentimos(220, 0.1, null)).toBeNull();
  });

  it('lo que pierde dinero sale en negativo', () => {
    expect(loQueDejaEnCentimos(110, 0.1, 150)).toBe(-50);
  });
});

describe('las bebidas, por tipos (0190, la parte 2)', () => {
  it('cada tipo con sus bebidas, en su orden; lo que no tiene tipo, aparte', () => {
    const datos = carta(
      [seccion('cervezas', 'Cervezas'), seccion('cafes', 'Cafés e infusiones')],
      [
        bebida('tercio', 'cervezas', 'bebida_alcoholica', 2),
        bebida('cana', 'cervezas', 'bebida_alcoholica', 1),
        bebida('cafe', 'cafes', 'bebida_refrescante'),
        bebida('kombucha', null, 'bebida_refrescante'),
      ],
    );
    const { tipos, sinTipo } = lasBebidasPorTipos(datos);
    expect(tipos.map((t) => [t.seccion.id, t.bebidas.map((b) => b.id)])).toEqual([
      ['cervezas', ['cana', 'tercio']],
      ['cafes', ['cafe']],
    ]);
    expect(sinTipo.map((b) => b.id)).toEqual(['kombucha']);
  });

  it('un tipo es lo que dijo el dueño; sin decirlo, lo que son la mayoría de sus bebidas', () => {
    const cervezas = [
      bebida('a', 'c', 'bebida_alcoholica'),
      bebida('b', 'c', 'bebida_alcoholica'),
      bebida('sin', 'c', 'bebida_refrescante'),
    ];
    expect(elParaHaciendaDelTipo(seccion('c', 'Cervezas'), cervezas)).toBe('bebida_alcoholica');
    expect(elParaHaciendaDelTipo(seccion('c', 'Cervezas', 'bebida_refrescante'), cervezas)).toBe(
      'bebida_refrescante',
    );
    expect(elParaHaciendaDelTipo(seccion('v', 'Vacío'), [])).toBeNull();
  });

  it('el carajillo, con alcohol entre los cafés, se marca; el café, no', () => {
    expect(
      esDistintaDeSuTipo(bebida('carajillo', 'cafes', 'bebida_alcoholica'), 'bebida_refrescante'),
    ).toBe('bebida_alcoholica');
    expect(
      esDistintaDeSuTipo(bebida('cafe', 'cafes', 'bebida_refrescante'), 'bebida_refrescante'),
    ).toBeNull();
    // Lo que es comida (unas patatas en Cervezas) no se marca como bebida distinta.
    expect(
      esDistintaDeSuTipo(bebida('patatas', 'cafes', 'alimento'), 'bebida_refrescante'),
    ).toBeNull();
  });

  it('los de serie que faltan, sin mirar acentos ni mayúsculas', () => {
    expect(TIPOS_DE_SERIE).toHaveLength(8);
    const faltan = losDeSerieQueFaltan([{ nombre: 'cervezas' }, { nombre: 'Cafes e infusiones' }]);
    expect(faltan.map((t) => t.nombre)).not.toContain('Cervezas');
    expect(faltan.map((t) => t.nombre)).not.toContain('Cafés e infusiones');
    expect(faltan).toHaveLength(6);
  });

  it('los cafés, las copas y los licores salen al final; lo demás, con la comida', () => {
    expect(TIPOS_DE_SERIE.filter((t) => t.saleAlFinal).map((t) => t.nombre)).toEqual([
      'Cafés e infusiones',
      'Copas y cócteles',
      'Licores y chupitos',
    ]);
  });
});
