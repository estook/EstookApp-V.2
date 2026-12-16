import { describe, expect, it } from 'vitest';
import {
  TIPOS_PARA_HACIENDA,
  elGrupoDeLaCategoria,
  laMasAlta,
  laPreguntaDeLaDuda,
  loQueEsElProducto,
  elNombreCortoDelTipo,
  losTiposDelGrupo,
  losEjemplosDelAlmacen,
  loQueEsPorElNombre,
  loQueProponeEstook,
  type LoQueSabeEstookDeUnPlato,
} from './para-hacienda.ts';
import { CATEGORIAS_FISCALES, type CategoriaFiscal } from './vocabulario.ts';

function propone(
  nombre: string,
  seccion: string | null = null,
  delAlmacen: readonly CategoriaFiscal[] = [],
) {
  const plato: LoQueSabeEstookDeUnPlato = { nombre, seccion, delAlmacen };
  return loQueProponeEstook(plato);
}

describe('los seis tipos para Hacienda (0185)', () => {
  it('cada categoría fiscal tiene su tipo, una vez, y al revés', () => {
    expect(TIPOS_PARA_HACIENDA.map((t) => t.categoria).sort()).toEqual(
      [...CATEGORIAS_FISCALES].sort(),
    );
  });

  it('el más alto es el que más paga para llevar', () => {
    expect(laMasAlta('alimento', 'alimento_basico')).toBe('alimento');
    expect(laMasAlta('bebida_refrescante', 'bebida_alcoholica')).toBe('bebida_alcoholica');
    expect(laMasAlta('bebida_refrescante_azucarada', 'bebida_refrescante')).toBe(
      'bebida_refrescante_azucarada',
    );
  });
});

describe('lo que propone Estook', () => {
  it('la comida es comida elaborada, aunque se guise con vino (lo que lleva solo cuenta en las bebidas)', () => {
    expect(propone('Croquetas de jamón', 'Entrantes')).toMatchObject({
      categoria: 'alimento',
      dudaCon: null,
    });
    expect(
      propone('Carrilleras al vino tinto', 'Principales', ['alimento', 'bebida_alcoholica']),
    ).toMatchObject({
      categoria: 'alimento',
      dudaCon: null,
    });
    expect(propone('Bocadillo de calamares', 'Bocadillos').categoria).toBe('alimento');
  });

  it('el pan sin nada más va al 4 % para llevar; con tomate o tostado ya es comida (A28)', () => {
    expect(propone('Barra de pan', 'Panes')).toMatchObject({
      categoria: 'alimento_basico',
      dudaCon: null,
    });
    expect(propone('Pan de masa madre')).toMatchObject({ categoria: 'alimento_basico' });
    expect(propone('Pan con tomate', 'Desayunos').categoria).toBe('alimento');
    expect(propone('Pan tostado con aceite').categoria).toBe('alimento');
  });

  it('la tabla de quesos se pregunta, y mientras va como comida elaborada (la más alta)', () => {
    expect(propone('Tabla de quesos', 'Entrantes')).toEqual({
      categoria: 'alimento',
      dudaCon: 'alimento_basico',
      porque: 'Puede venderse sin elaborar',
    });
    expect(propone('Tarta de queso', 'Postres')).toMatchObject({
      categoria: 'alimento',
      dudaCon: null,
    });
  });

  it('una bebida con alcohol, por poco que lleve: también la cerveza sin alcohol (A29)', () => {
    expect(propone('Caña', 'Cervezas')).toMatchObject({
      categoria: 'bebida_alcoholica',
      dudaCon: null,
    });
    expect(propone('Cerveza sin alcohol', 'Bebidas')).toMatchObject({
      categoria: 'bebida_alcoholica',
      dudaCon: null,
    });
    expect(propone('Tercio 0,0', 'Bebidas', ['bebida_alcoholica']).categoria).toBe(
      'bebida_alcoholica',
    );
    expect(propone('Vino de la casa')).toMatchObject({ categoria: 'bebida_alcoholica' });
    expect(propone('Carajillo', 'Cafés').categoria).toBe('bebida_alcoholica');
    expect(propone('Gin-tonic Tanqueray', 'Copas').categoria).toBe('bebida_alcoholica');
  });

  it('los refrescos con azúcar o edulcorante, también los zero, al 21 % para llevar (A30)', () => {
    expect(propone('Coca-Cola', 'Refrescos')).toMatchObject({
      categoria: 'bebida_refrescante_azucarada',
      dudaCon: null,
    });
    expect(propone('Coca-Cola Zero', 'Bebidas').categoria).toBe('bebida_refrescante_azucarada');
    expect(propone('Tónica Schweppes', 'Bebidas').categoria).toBe('bebida_refrescante_azucarada');
  });

  it('el agua, el café, el zumo natural, la horchata y el granizado, al 10 % (A30, V1511-21)', () => {
    for (const nombre of [
      'Agua 50 cl',
      'Café con leche',
      'Té verde',
      'Zumo de naranja natural',
      'Horchata',
      'Granizado de limón',
      'Batido de fresa',
      'Cola Cao',
    ]) {
      expect(propone(nombre, 'Bebidas'), nombre).toMatchObject({
        categoria: 'bebida_refrescante',
        dudaCon: null,
      });
    }
  });

  it('la limonada se pregunta (¿lleva azúcar?), y la kombucha también (¿lleva alcohol?)', () => {
    expect(propone('Limonada de la casa', 'Bebidas')).toMatchObject({
      categoria: 'bebida_refrescante_azucarada',
      dudaCon: 'bebida_refrescante',
    });
    expect(propone('Kombucha de jengibre', 'Bebidas')).toMatchObject({
      categoria: 'bebida_alcoholica',
      dudaCon: 'bebida_refrescante',
    });
  });

  it('el té frío se pregunta: el de botella lleva azúcar (A30, V0090-21); el té caliente, no', () => {
    for (const nombre of ['Té helado', 'Té frío al limón', 'Ice tea de melocotón', 'Iced tea']) {
      expect(propone(nombre, 'Bebidas'), nombre).toMatchObject({
        categoria: 'bebida_refrescante_azucarada',
        dudaCon: 'bebida_refrescante',
      });
    }
    expect(propone('Té verde', 'Bebidas')).toMatchObject({
      categoria: 'bebida_refrescante',
      dudaCon: null,
    });
  });

  it('una bebida que no se sabe qué lleva se pregunta, y mientras, con alcohol', () => {
    expect(propone('La especial de la casa', 'Cócteles')).toMatchObject({
      categoria: 'bebida_alcoholica',
      dudaCon: 'bebida_refrescante',
    });
  });

  it('lo que lleva del almacén manda en las bebidas', () => {
    expect(propone('Botellín de la casa', 'Bebidas', ['bebida_alcoholica']).categoria).toBe(
      'bebida_alcoholica',
    );
    expect(
      propone('Refresco de naranja', 'Bebidas', ['bebida_refrescante_azucarada']).categoria,
    ).toBe('bebida_refrescante_azucarada');
    // Sin sección, pero todo lo que lleva es de beber: es una bebida.
    expect(
      propone('Sangría', null, ['bebida_alcoholica', 'bebida_refrescante_azucarada']).categoria,
    ).toBe('bebida_alcoholica');
  });

  it('una bebida por su nombre en una sección de comer se pregunta, por si acaso', () => {
    expect(propone('Caña', 'Raciones')).toMatchObject({
      categoria: 'bebida_alcoholica',
      dudaCon: 'alimento',
    });
  });

  it('lo que no se come ni se bebe es otro artículo', () => {
    expect(propone('Camiseta IKATZ')).toMatchObject({ categoria: 'otros', dudaCon: null });
    expect(propone('Taza IKATZ')).toMatchObject({ categoria: 'otros', dudaCon: null });
  });

  it('«Chocolate a la taza» y «Taza de café» se beben: no son otro artículo (en la mesa, 10 %)', () => {
    expect(propone('Chocolate a la taza', 'Cafés')).toMatchObject({
      categoria: 'bebida_refrescante',
    });
    expect(propone('Chocolate a la taza')).toMatchObject({ categoria: 'bebida_refrescante' });
    expect(propone('Taza de café')).not.toMatchObject({ categoria: 'otros' });
  });
});

describe('la pregunta de «Por revisar»', () => {
  it('cada duda tiene su pregunta y sus dos botones, el más bajo primero', () => {
    expect(laPreguntaDeLaDuda('alimento', 'alimento_basico').pregunta).toBe(
      '¿Se vende sin más, o preparado?',
    );
    expect(laPreguntaDeLaDuda('bebida_refrescante_azucarada', 'bebida_refrescante')).toEqual({
      pregunta: '¿Lleva azúcar o edulcorante añadido?',
      opciones: [
        { categoria: 'bebida_refrescante', texto: 'Sin azúcar' },
        { categoria: 'bebida_refrescante_azucarada', texto: 'Con azúcar' },
      ],
    });
    expect(laPreguntaDeLaDuda('bebida_alcoholica', 'bebida_refrescante').pregunta).toBe(
      '¿Lleva algo de alcohol?',
    );
    expect(
      laPreguntaDeLaDuda('alimento', 'bebida_alcoholica').opciones.map((o) => o.texto),
    ).toEqual(['Comida elaborada', 'Bebida con alcohol']);
  });
});

describe('el almacén en tres grupos (0185, 1 · 3)', () => {
  it('cada categoría de serie, en su grupo', () => {
    for (const comida of ['Verduras y hortalizas', 'Carnes', 'Aceites y grasas', 'Lácteos']) {
      expect(elGrupoDeLaCategoria(comida), comida).toBe('comida');
    }
    for (const bebida of [
      'Aguas',
      'Refrescos',
      'Zumos',
      'Cervezas',
      'Vinos y cava',
      'Licores y destilados',
      'Café e infusiones',
      'Bebidas sin alcohol',
      'Bebidas con alcohol',
    ]) {
      expect(elGrupoDeLaCategoria(bebida), bebida).toBe('bebida');
    }
    expect(elGrupoDeLaCategoria('Limpieza y desechables')).toBe('otro_articulo');
  });

  it('a mano, «¿Qué es?» solo se propone si el nombre lo dice claro (el fallo 2)', () => {
    expect(loQueEsPorElNombre('Ron Bacardí')).toBe('bebida');
    expect(loQueEsPorElNombre('Coca-Cola Zero')).toBe('bebida');
    expect(loQueEsPorElNombre('Lejía')).toBe('otro_articulo');
    expect(loQueEsPorElNombre('Servilletas 30x30')).toBe('otro_articulo');
    // Lo que no se sabe no se adivina: antes era «comida» sin preguntar.
    expect(loQueEsPorElNombre('Producto nuevo')).toBeNull();
    expect(loQueEsPorElNombre('Leche entera')).toBeNull();
  });

  const es = (
    queEs: 'comida' | 'bebida' | 'otro_articulo',
    categoria: string | null,
    nombre: string,
  ) => loQueEsElProducto({ queEs, categoria, nombre });

  it('una bebida: lo dice su categoría, y si no, su nombre', () => {
    expect(es('bebida', 'Cervezas', 'Mahou Clásica barril')).toEqual({
      categoria: 'bebida_alcoholica',
      porque: 'Por ser de Cervezas',
    });
    expect(es('bebida', 'Refrescos', 'Fanta Naranja').categoria).toBe(
      'bebida_refrescante_azucarada',
    );
    expect(es('bebida', 'Refrescos', 'Horchata').categoria).toBe('bebida_refrescante');
    expect(es('bebida', 'Aguas', 'Agua con gas').categoria).toBe('bebida_refrescante');
    expect(es('bebida', 'Zumos', 'Zumo de naranja').categoria).toBe('bebida_refrescante');
    // Por poco que lleve (A29), aunque esté en otra categoría.
    expect(es('bebida', 'Bebidas sin alcohol', 'Cerveza sin alcohol').categoria).toBe(
      'bebida_alcoholica',
    );
    expect(es('bebida', 'Bebidas con alcohol', 'Licor de hierbas').categoria).toBe(
      'bebida_alcoholica',
    );
    expect(es('bebida', null, 'Ron').categoria).toBe('bebida_alcoholica');
  });

  it('la comida: el aceite de oliva al 4 % y el de girasol al 10 %, en la misma categoría', () => {
    expect(es('comida', 'Aceites y grasas', 'Aceite de oliva virgen extra')).toEqual({
      categoria: 'alimento_basico',
      porque: 'Es aceite de oliva',
    });
    expect(es('comida', 'Aceites y grasas', 'Aceite de girasol').categoria).toBe('alimento');
  });

  it('la leche, el queso, los huevos, el pan, las frutas y las verduras, al 4 %', () => {
    for (const [categoria, nombre] of [
      ['Lácteos', 'Leche entera'],
      ['Lácteos', 'Queso manchego'],
      ['Huevos', 'Huevo fresco'],
      ['Harinas y panadería', 'Pan de molde'],
      ['Harinas y panadería', 'Harina de trigo'],
      ['Frutas', 'Naranja de zumo'],
      ['Verduras y hortalizas', 'Cebolla blanca'],
      ['Legumbres', 'Garbanzo seco'],
      ['Arroces y pastas', 'Arroz bomba'],
    ] as const) {
      expect(es('comida', categoria, nombre).categoria, nombre).toBe('alimento_basico');
    }
  });

  it('lo elaborado, al 10 %, aunque esté en la categoría de los básicos', () => {
    for (const [categoria, nombre] of [
      ['Lácteos', 'Nata para cocinar'],
      ['Lácteos', 'Yogur natural'],
      ['Huevos', 'Huevo líquido pasteurizado'],
      ['Azúcares y repostería', 'Leche condensada'],
      ['Verduras y hortalizas', 'Champiñón'],
      ['Harinas y panadería', 'Harina de tempura'],
      ['Arroces y pastas', 'Espaguetis'],
      ['Carnes', 'Pechuga de pollo'],
      ['Congelados', 'Guisante congelado'],
    ] as const) {
      expect(es('comida', categoria, nombre).categoria, nombre).toBe('alimento');
    }
  });

  it('otro artículo, siempre al 21 %', () => {
    expect(es('otro_articulo', null, 'Lejía')).toEqual({
      categoria: 'otros',
      porque: 'No se come ni se bebe',
    });
  });
});

describe('el alta del almacén: nombres cortos y tipos de cada grupo (0185, 1 · 3)', () => {
  it('cada tipo tiene su nombre corto, distinto de los demás', () => {
    const nombres = CATEGORIAS_FISCALES.map((c) => elNombreCortoDelTipo(c));
    expect(new Set(nombres).size).toBe(CATEGORIAS_FISCALES.length);
    expect(elNombreCortoDelTipo('bebida_alcoholica')).toBe('Con alcohol');
    expect(elNombreCortoDelTipo('alimento_basico')).toBe('Básico sin elaborar');
  });

  it('cada grupo, solo sus tipos, y entre los tres están los seis', () => {
    expect(losTiposDelGrupo('comida').map((t) => t.categoria)).toEqual([
      'alimento',
      'alimento_basico',
    ]);
    expect(losTiposDelGrupo('bebida').map((t) => t.categoria)).not.toContain('alimento_basico');
    expect(losTiposDelGrupo('otro_articulo').map((t) => t.categoria)).toEqual(['otros']);
    const todos = (['comida', 'bebida', 'otro_articulo'] as const).flatMap((g) =>
      losTiposDelGrupo(g).map((t) => t.categoria),
    );
    expect([...todos].sort()).toEqual([...CATEGORIAS_FISCALES].sort());
  });
});

describe('los ejemplos del almacén (0185, 1 · 3)', () => {
  it('cada tipo tiene los suyos, de lo que se compra y no de platos', () => {
    for (const c of CATEGORIAS_FISCALES) expect(losEjemplosDelAlmacen(c)).not.toBe('');
    expect(losEjemplosDelAlmacen('alimento')).not.toMatch(/hamburguesa|croquetas/i);
    expect(losEjemplosDelAlmacen('alimento_basico')).toMatch(/aceite de oliva/);
  });
});

describe('lo que dice el tipo de bebida (0190, la parte 2)', () => {
  function enSuTipo(
    nombre: string,
    delTipo: CategoriaFiscal | null,
    delAlmacen: readonly CategoriaFiscal[] = [],
  ) {
    return loQueProponeEstook({ nombre, seccion: 'Kombuchas', delAlmacen, delTipo });
  }

  it('sus bebidas lo heredan: una kombucha en un tipo «Sin alcohol» ya no se pregunta', () => {
    expect(enSuTipo('Kombucha de jengibre', null).dudaCon).not.toBeNull();
    expect(enSuTipo('Kombucha de jengibre', 'bebida_refrescante')).toEqual({
      categoria: 'bebida_refrescante',
      dudaCon: null,
      porque: 'Lo dice su tipo de bebida',
    });
  });

  it('una marca sin «cerveza» en el nombre va con su tipo, «Con alcohol»', () => {
    expect(enSuTipo('La Virgen Jamonera', 'bebida_alcoholica').categoria).toBe('bebida_alcoholica');
  });

  it('el carajillo, en «Cafés e infusiones», sigue con alcohol: lleva brandy', () => {
    expect(enSuTipo('Carajillo', 'bebida_refrescante').categoria).toBe('bebida_alcoholica');
    expect(enSuTipo('Café especial', 'bebida_refrescante', ['bebida_alcoholica']).categoria).toBe(
      'bebida_alcoholica',
    );
  });

  it('sin tipo dicho, todo sigue como hasta hoy', () => {
    for (const nombre of ['Caña', 'Coca-Cola', 'Agua mineral', 'Croquetas']) {
      expect(loQueProponeEstook({ nombre, seccion: null, delAlmacen: [], delTipo: null })).toEqual(
        propone(nombre),
      );
    }
  });

  it('lo que no se bebe no hereda nada de un tipo', () => {
    expect(
      loQueProponeEstook({
        nombre: 'Croquetas',
        seccion: null,
        delAlmacen: [],
        delTipo: 'alimento',
      }),
    ).toEqual(propone('Croquetas'));
  });
});
