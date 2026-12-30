import { describe, expect, it } from 'vitest';
import {
  comoSeEscribeLaCalle,
  elNumeroEscrito,
  cuantoSeParece,
  cuantoSeParecenLosPueblos,
  laCalleQueSePropone,
} from './la-calle.ts';

/** Tal como las da el callejero oficial, leídas de él el 30-dic-2026. */
const mayor = {
  tipo: 'CALLE',
  direccion: 'CALLE MAYOR 1, Logroño',
  municipio: 'Logroño',
  numero: 1,
  codigoPostal: '26001',
};

describe('la calle que se propone (0257)', () => {
  it('se lee como se escribe, sin el municipio y con el número detrás de una coma', () => {
    expect(laCalleQueSePropone(mayor, 'mayor 1')).toEqual({
      texto: 'Calle Mayor, 1',
      codigoPostal: '26001',
    });
  });

  it('sin número, la calle sola', () => {
    expect(
      laCalleQueSePropone({ ...mayor, direccion: 'CALLE MAYOR, Logroño', numero: null }, 'mayor')
        ?.texto,
    ).toBe('Calle Mayor');
  });

  it('un portal de esquina, que dice dos números, se queda con el suyo', () => {
    expect(
      laCalleQueSePropone(
        { ...mayor, tipo: 'AVENIDA', direccion: 'AVENIDA PAZ 12 14, Logroño', numero: 12 },
        'paz 12',
      )?.texto,
    ).toBe('Avenida Paz, 12');
  });

  it('en dos idiomas, el que se ha escrito', () => {
    const bilbao = {
      tipo: 'KALEA',
      direccion:
        'KALEA KALE NAGUSIA DON DIEGO LOPEZ HAROKOA/GRAN VIA DON DIEGO LOPEZ DE HARO 2, Bilbao',
      municipio: 'Bilbao',
      numero: 2,
      codigoPostal: '48001',
    };
    expect(laCalleQueSePropone(bilbao, 'gran via 2')?.texto).toBe(
      'Gran Via Don Diego Lopez de Haro, 2',
    );
    expect(laCalleQueSePropone(bilbao, 'kale nagusia 2')?.texto).toBe(
      'Kale Nagusia Don Diego Lopez Harokoa, 2',
    );
  });

  it('el artículo, que el callejero deja al final, vuelve a su sitio', () => {
    expect(
      laCalleQueSePropone(
        {
          ...mayor,
          tipo: 'AVENIDA',
          direccion: 'AVENIDA HABANA LA 3, Arona',
          municipio: 'Arona',
          numero: 3,
        },
        'la habana 3',
      )?.texto,
    ).toBe('Avenida la Habana, 3');
  });

  it('en vasco, «kalea» va detrás', () => {
    expect(
      laCalleQueSePropone(
        {
          ...mayor,
          tipo: 'KALEA',
          direccion: 'KALEA EDUARDO DATO 5, Vitoria-Gasteiz',
          municipio: 'Vitoria-Gasteiz',
          numero: 5,
        },
        'dato 5',
      )?.texto,
    ).toBe('Eduardo Dato Kalea, 5');
  });

  it('las palabras pequeñas, en minúscula; y con guion o apóstrofo, cada parte la suya', () => {
    expect(comoSeEscribeLaCalle('CALLE ALFONSO XII')).toBe('Calle Alfonso XII');
    expect(comoSeEscribeLaCalle('AVINGUDA JAUME III')).toBe('Avinguda Jaume III');
    expect(comoSeEscribeLaCalle('PLAZA DE LA CONSTITUCION')).toBe('Plaza de la Constitucion');
    expect(comoSeEscribeLaCalle("CARRER D'EN BLAY-NET")).toBe("Carrer D'En Blay-Net");
  });
});

describe('lo escrito a mano (0257)', () => {
  it('saca el número del final', () => {
    expect(elNumeroEscrito('mayor 12')).toBe(12);
    expect(elNumeroEscrito('Calle Mayor, 12 B')).toBe(12);
    expect(elNumeroEscrito('Calle 2 de Mayo')).toBeNull();
    expect(elNumeroEscrito('mayor')).toBeNull();
  });

  it('un pueblo con sus dos nombres, el de siempre y el oficial', () => {
    expect(cuantoSeParecenLosPueblos('San Sebastián', 'Donostia/San Sebastián')).toBe(3);
    expect(cuantoSeParecenLosPueblos('logrono', 'Logroño')).toBe(3);
    expect(cuantoSeParecenLosPueblos('La Coruña', 'A Coruña')).toBe(2);
    expect(cuantoSeParecenLosPueblos('Vitoria', 'Vitoria-Gasteiz')).toBe(1);
    expect(cuantoSeParecenLosPueblos('Palma de Mallorca', 'Palma')).toBe(1);
    expect(cuantoSeParecenLosPueblos('Vitoria', 'Logroño')).toBe(0);
    expect(cuantoSeParecenLosPueblos('', '')).toBe(0);
  });

  it('cuánto se parece una calle a lo escrito, también a medias y sin contar el número', () => {
    expect(cuantoSeParece('CALLE ALCALA 100, Madrid', 'alcalá 100')).toBe(1);
    expect(cuantoSeParece('CALLE ALCALDE SAINZ 100, Madrid', 'alcala 100')).toBe(0);
    expect(cuantoSeParece('AVENIDA PAZ 31, Logroño', 'avenida de la pa')).toBe(2);
  });
});
