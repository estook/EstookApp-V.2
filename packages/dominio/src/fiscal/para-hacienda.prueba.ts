import { describe, expect, it } from 'vitest';
import {
  TIPOS_PARA_HACIENDA,
  laMasAlta,
  laPreguntaDeLaDuda,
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
