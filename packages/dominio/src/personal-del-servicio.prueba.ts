import { describe, expect, it } from 'vitest';
import {
  comidasOCenas,
  deCadaCien,
  loQueDicenLosNumeros,
  type UnServicioDelPersonal,
} from './personal-del-servicio.ts';

const uno = (
  dia: number,
  cual: 'comidas' | 'cenas',
  deCien: number,
  mas: Partial<UnServicioDelPersonal> = {},
): UnServicioDelPersonal => ({
  dia,
  cual,
  veces: 4,
  vendido: 100_000,
  coste: deCien * 1000,
  tarda: 14,
  ...mas,
});

describe('lo que se lleva el personal en cada servicio', () => {
  it('se parte a las cinco, y lo de después de medianoche sigue siendo la cena', () => {
    expect(comidasOCenas(16, 5)).toBe('comidas');
    expect(comidasOCenas(17, 5)).toBe('cenas');
    expect(comidasOCenas(1, 5)).toBe('cenas');
    expect(comidasOCenas(9, 5)).toBe('comidas');
  });

  it('sin ventas no se sabe', () => {
    expect(deCadaCien({ vendido: 0, coste: 100 })).toBeNull();
  });

  it('dice dónde sobra gente, con los días juntos', () => {
    const [dicho] = loQueDicenLosNumeros(
      [uno(1, 'cenas', 46), uno(3, 'cenas', 52), uno(7, 'cenas', 49), uno(6, 'comidas', 27)],
      [],
    );
    expect(dicho?.titulo).toBe('Sobra gente en las cenas de lunes, miércoles y domingo');
    expect(dicho?.debajo).toBe('Pasan de 40 € de cada 100. En los demás servicios, 27 €.');
  });

  it('un servicio que solo se ha dado una vez no dice nada', () => {
    expect(loQueDicenLosNumeros([uno(1, 'cenas', 60, { veces: 1 })], [])).toEqual([]);
  });

  it('el más justo se dice solo si además la cocina tarda ahí más que en ninguno', () => {
    const servicios = [uno(1, 'cenas', 30), uno(5, 'cenas', 28), uno(6, 'cenas', 20)];
    expect(loQueDicenLosNumeros(servicios, [])).toEqual([]);
    const lento = [...servicios.slice(0, 2), uno(6, 'cenas', 20, { tarda: 24 })];
    expect(loQueDicenLosNumeros(lento, [])[0]?.titulo).toBe(
      'Se va muy justo en las cenas de sábado',
    );
  });

  it('quién vende más por hora, con sus horas y frente a los demás', () => {
    const dichos = loQueDicenLosNumeros(
      [],
      [
        { nombre: 'Iván', porHora: 6400, minutos: 1800 },
        { nombre: 'Sara', porHora: 5000, minutos: 6000 },
        { nombre: 'Luis', porHora: 4000, minutos: 6000 },
        // Dos horas sueltas no cuentan.
        { nombre: 'Rosa', porHora: 9000, minutos: 120 },
      ],
    );
    expect(dichos).toEqual([
      {
        titulo: 'Iván vende más por hora que nadie',
        debajo: '64 € a la hora; los demás, 45 € de media.',
      },
    ]);
  });
});
