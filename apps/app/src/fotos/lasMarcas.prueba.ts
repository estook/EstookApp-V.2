import { describe, expect, test } from 'vitest';
import { MARCAS, laMarcaDeLaBebida, laMarcaDelNombre, lasDeLaFamilia } from './lasMarcas.ts';

const deNombre = (nombre: string) => laMarcaDelNombre(nombre)?.marca?.id ?? null;
const bebida = (nombre: string, delAlmacen: string | null = null, esBebida = true) =>
  laMarcaDeLaBebida({ nombre, delAlmacen, esBebida });

describe('Cada logo, solo en la bebida de esa marca (0199, punto 24)', () => {
  test.each([
    ['Coca-Cola', 'coca-cola'],
    ['COCA COLA', 'coca-cola'],
    ['Cocacola 33 cl', 'coca-cola'],
    ['Coca-Cola Zero', 'coca-cola-zero'],
    ['Coca-Cola Zero Azúcar', 'coca-cola-zero'],
    ['Coca cola sin azúcar', 'coca-cola-zero'],
    ['Coca-Cola light', 'coca-cola-light'],
    ['Pepsi', 'pepsi'],
    ['Pepsi Zero', 'pepsi-zero'],
    ['Fanta de naranja', 'fanta-naranja'],
    ['Fanta limón', 'fanta-limon'],
    ['Kas Limón', 'kas-limon'],
    ['Kas naranja', 'kas-naranja'],
    ['Sprite', 'sprite'],
    ['7 Up', '7up'],
    ['Seven Up', '7up'],
    ['7up', '7up'],
    ['Tónica Schweppes', 'schweppes'],
    ['Red Bull', 'red-bull'],
    ['Redbull', 'red-bull'],
    ['Nestea', 'nestea'],
    ['Lipton', 'lipton'],
    ['Fuze Tea limón', 'fuze-tea-limon'],
    ['Aquarius', 'aquarius'],
    ['Aquarius de limón', 'aquarius'],
    ['Aquarius naranja', 'aquarius-naranja'],
    ['Estrella Galicia', 'estrella-galicia'],
    ['Estrella Galicia 0,0', 'estrella-galicia'],
    ['1906 Reserva Especial', '1906'],
    ['Estrella Galicia 1906', '1906'],
    ['Tercio Mahou 5 Estrellas', 'mahou'],
    ['Heineken 33cl', 'heineken'],
  ])('«%s» es %s', (nombre, id) => {
    expect(deNombre(nombre)).toBe(id);
  });

  test.each([
    'Brugal con Coca-Cola',
    'Barceló Coca-Cola',
    'Cubata de Coca-Cola',
    'Calimocho (Coca-Cola)',
    'Gin Schweppes',
    'Tinto de verano con Fanta limón',
    'Clara Mahou',
    'Coca-Cola o Fanta naranja',
    'Coca-Cola / Fanta naranja',
    'Estrella Damm',
    'Estrella',
    'Bitter Kas',
    'Tónica',
    'Refresco de cola',
    'Caña',
    'Agua',
    'Zumo de naranja',
    'Kaspar',
  ])('«%s» no lleva ningún logo', (nombre) => {
    expect(laMarcaDelNombre(nombre)).toBeNull();
  });

  test.each([
    ['Fanta', 'Fanta'],
    ['Fanta uva', 'Fanta'],
    ['Kas', 'Kas'],
    ['Fuze Tea maracuyá', 'Fuze Tea'],
    ['Coca-Cola cherry', 'Coca-Cola'],
    ['Pepsi Max', 'Pepsi'],
  ])('«%s» se sabe de quién es, pero no cuál: se pregunta', (nombre, familia) => {
    expect(laMarcaDelNombre(nombre)).toEqual({ familia, marca: null });
  });

  test('la caña sale por el barril del almacén, y se dice', () => {
    expect(bebida('Caña', 'Barril Mahou 50 l')).toMatchObject({
      marca: { id: 'mahou' },
      porque: 'almacen',
    });
    expect(bebida('Coca-Cola', 'Lata cola 33')).toMatchObject({ porque: 'nombre' });
  });

  test('si el nombre dice otra marca, o no se sabe cuál, el almacén no manda', () => {
    expect(bebida('Caña Cruzcampo', 'Barril Mahou 50 l')).toBeNull();
    expect(bebida('Clara', 'Barril Mahou 50 l')).toBeNull();
    expect(bebida('Coca-Cola o Fanta', 'Coca-Cola lata')).toBeNull();
  });

  test('a lo de comer no se le pone ninguno', () => {
    expect(bebida('Pollo a la Coca-Cola', null, false)).toBeNull();
    expect(bebida('Costillas', 'Mahou', false)).toBeNull();
  });

  test('son las 22 de Richi, sin repetir, y cada una está en su familia', () => {
    expect(new Set(MARCAS.map((m) => m.id)).size).toBe(22);
    expect(lasDeLaFamilia('Coca-Cola').map((m) => m.id)).toEqual([
      'coca-cola',
      'coca-cola-light',
      'coca-cola-zero',
    ]);
  });
});
