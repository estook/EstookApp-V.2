import { describe, expect, it } from 'vitest';
import {
  LA_REGLA_DE_SERIE,
  abreAlgunDia,
  elHorarioDeGoogle,
  elHorarioEnCorto,
  elHorarioEsValido,
  elHorarioParaUber,
  juntarPorElNombre,
  loQueTeQueda,
  losCambios,
  precioEnLaPlataforma,
  repartirElTotalDelPedido,
  type HorarioDeLaSemana,
} from './la-carta-en-las-plataformas.ts';

const MAS_15 = { porcentaje: 15, redondeo: 10 } as const;

/** La carta en Uber Eats (M29 · 2, 0190): los números de la maqueta aprobada. */
describe('el precio en la plataforma', () => {
  it('la regla sube el de sala y redondea a 10 céntimos, como en la maqueta', () => {
    expect(precioEnLaPlataforma(950, null, MAS_15).centimos).toBe(1090);
    expect(precioEnLaPlataforma(1450, null, MAS_15).centimos).toBe(1670);
    expect(precioEnLaPlataforma(290, null, MAS_15).centimos).toBe(330);
    expect(precioEnLaPlataforma(1600, null, MAS_15).centimos).toBe(1840);
    expect(precioEnLaPlataforma(280, null, MAS_15).centimos).toBe(320);
  });

  it('el precio escrito a mano manda y queda fijo (en naranja)', () => {
    expect(precioEnLaPlataforma(1200, 1350, MAS_15)).toEqual({ centimos: 1350, aMano: true });
  });

  it('de serie (+ 0 %) es el de sala tal cual, sin redondear', () => {
    expect(precioEnLaPlataforma(995, null, LA_REGLA_DE_SERIE)).toEqual({
      centimos: 995,
      aMano: false,
    });
  });

  it('redondea al medio euro o al euro si se elige', () => {
    expect(precioEnLaPlataforma(950, null, { porcentaje: 15, redondeo: 50 }).centimos).toBe(1100);
    expect(precioEnLaPlataforma(950, null, { porcentaje: 15, redondeo: 100 }).centimos).toBe(1100);
  });

  it('sin precio de sala ni a mano no hay precio', () => {
    expect(precioEnLaPlataforma(null, null, MAS_15).centimos).toBeNull();
  });

  it('lo que te queda es el precio menos la comisión', () => {
    expect(loQueTeQueda(1090, 30)).toBe(763);
    expect(loQueTeQueda(1350, 30)).toBe(945);
    expect(loQueTeQueda(1840, 30)).toBe(1288);
    expect(loQueTeQueda(1090, null)).toBe(1090);
  });

  it('y el envase, que también paga el local: lo mismo en la ficha del plato y en Carta online', () => {
    // La burrata de IKATZ (17-dic): 19,00 € con un 30 % y 0,10 € de envase. La ficha decía 13,20 € y
    // Carta online 13,30 €, porque esta se olvidaba del envase.
    expect(loQueTeQueda(1900, 30, 10)).toBe(1320);
    expect(loQueTeQueda(1900, null, 10)).toBe(1890);
    expect(loQueTeQueda(1900, 30, null)).toBe(1330);
  });
});

const CERRADO: HorarioDeLaSemana = [[], [], [], [], [], [], []];

describe('el horario', () => {
  it('pasa los tramos de Google a la semana (el domingo de Google es el 0)', () => {
    const horario = elHorarioDeGoogle([
      { abre: { dia: 0, hora: 13, minuto: 0 }, cierra: { dia: 0, hora: 16, minuto: 0 } },
      { abre: { dia: 1, hora: 20, minuto: 0 }, cierra: { dia: 1, hora: 23, minuto: 30 } },
      { abre: { dia: 1, hora: 13, minuto: 0 }, cierra: { dia: 1, hora: 16, minuto: 0 } },
    ]);
    expect(horario[0]).toEqual([
      { abre: '13:00', cierra: '16:00' },
      { abre: '20:00', cierra: '23:30' },
    ]);
    expect(horario[6]).toEqual([{ abre: '13:00', cierra: '16:00' }]);
    expect(horario[2]).toEqual([]);
  });

  it('un tramo de Google sin cierre es abierto las 24 horas', () => {
    const horario = elHorarioDeGoogle([{ abre: { dia: 0, hora: 0, minuto: 0 }, cierra: null }]);
    expect(horario.every((d) => d.length === 1 && d[0]?.cierra === '23:59')).toBe(true);
  });

  it('para Uber, un turno que pasa de medianoche se parte en dos días', () => {
    const horario: HorarioDeLaSemana = [
      [],
      [],
      [],
      [],
      [{ abre: '20:00', cierra: '00:30' }],
      [],
      [],
    ];
    expect(elHorarioParaUber(horario)).toEqual([
      { day_of_week: 'friday', time_periods: [{ start_time: '20:00', end_time: '23:59' }] },
      { day_of_week: 'saturday', time_periods: [{ start_time: '00:00', end_time: '00:30' }] },
    ]);
  });

  it('del domingo pasa al lunes, y cerrar a las 00:00 no abre el día siguiente', () => {
    const horario: HorarioDeLaSemana = [
      [],
      [],
      [],
      [],
      [],
      [{ abre: '20:00', cierra: '00:00' }],
      [{ abre: '21:00', cierra: '01:00' }],
    ];
    expect(elHorarioParaUber(horario)).toEqual([
      { day_of_week: 'monday', time_periods: [{ start_time: '00:00', end_time: '01:00' }] },
      { day_of_week: 'saturday', time_periods: [{ start_time: '20:00', end_time: '23:59' }] },
      { day_of_week: 'sunday', time_periods: [{ start_time: '21:00', end_time: '23:59' }] },
    ]);
  });

  it('en corto junta los días seguidos que abren igual', () => {
    const turnos = [
      { abre: '13:00', cierra: '16:00' },
      { abre: '20:00', cierra: '23:30' },
    ];
    const horario: HorarioDeLaSemana = [[], turnos, turnos, turnos, turnos, turnos, turnos];
    expect(elHorarioEnCorto(horario)).toEqual([
      'Lunes cerrado',
      'Mar a dom 13:00–16:00 · 20:00–23:30',
    ]);
    expect(elHorarioEnCorto(CERRADO)).toEqual(['Sin horario']);
  });

  it('se sabe si abre algún día y si el horario se puede guardar', () => {
    expect(abreAlgunDia(CERRADO)).toBe(false);
    expect(elHorarioEsValido(CERRADO)).toBe(true);
    expect(elHorarioEsValido([[{ abre: '25:00', cierra: '16:00' }], [], [], [], [], [], []])).toBe(
      false,
    );
    expect(elHorarioEsValido([[{ abre: '13:00', cierra: '13:00' }], [], [], [], [], [], []])).toBe(
      false,
    );
    expect(elHorarioEsValido([[], [], []])).toBe(false);
  });
});

describe('juntar la carta de Uber con la de Estook por el nombre', () => {
  it('el nombre exacto (sin acentos ni mayúsculas) se junta solo; el parecido, para mirar', () => {
    const juntados = juntarPorElNombre(
      [
        { id: 'u1', nombre: 'Croquetas de jamón' },
        { id: 'u2', nombre: 'Hamburguesa clasica' },
        { id: 'u3', nombre: 'Tarta de queso' },
      ],
      [
        { id: 'e1', nombre: 'CROQUETAS DE JAMON' },
        { id: 'e2', nombre: 'Hamburguesa clásica de la casa' },
        { id: 'e3', nombre: 'Patatas bravas' },
      ],
    );
    expect(juntados).toEqual([
      { deFuera: 'u1', platoId: 'e1', como: 'igual' },
      { deFuera: 'u2', platoId: 'e2', como: 'dudoso' },
      { deFuera: 'u3', platoId: null, como: 'nuevo' },
    ]);
  });

  it('un plato de Estook se junta con uno solo', () => {
    const juntados = juntarPorElNombre(
      [
        { id: 'u1', nombre: 'Café' },
        { id: 'u2', nombre: 'Cafe' },
      ],
      [{ id: 'e1', nombre: 'café' }],
    );
    expect(juntados.filter((j) => j.platoId === 'e1')).toHaveLength(1);
  });
});

describe('qué cambia al subir', () => {
  const plato = (nombre: string, precio: number, iva = 0.1, huella = '') => ({
    nombre,
    precio,
    iva,
    huella,
  });

  it('cuenta lo nuevo, lo que sale, los precios, lo demás y el horario', () => {
    expect(
      losCambios(
        [
          { platoId: 'a', ahora: plato('Nuevo', 500), subido: null },
          { platoId: 'b', ahora: null, subido: plato('Sale', 400) },
          { platoId: 'c', ahora: plato('Sube', 1100), subido: plato('Sube', 1000) },
          { platoId: 'd', ahora: plato('Foto', 900, 0.1, 'otra'), subido: plato('Foto', 900) },
          { platoId: 'e', ahora: plato('Igual', 900), subido: plato('Igual', 900) },
          { platoId: 'f', ahora: null, subido: null },
        ],
        true,
      ),
    ).toEqual([
      { tipo: 'nuevo', platoId: 'a', nombre: 'Nuevo', precio: 500, iva: 0.1 },
      { tipo: 'sale', platoId: 'b', nombre: 'Sale' },
      { tipo: 'precio', platoId: 'c', nombre: 'Sube', antes: 1000, ahora: 1100 },
      { tipo: 'otro', platoId: 'd', nombre: 'Foto' },
      { tipo: 'horario' },
    ]);
  });
});

describe('repartirElTotalDelPedido (0193)', () => {
  it('reparte el total por lo que pesa cada plato, y suma justo el total', () => {
    // 2 hamburguesas de 9,50 y unas patatas de 4,50 en Uber; el pedido, 24,50.
    const partes = repartirElTotalDelPedido(2450, [1900, 450]);
    expect(partes).toEqual([1981, 469]);
    expect(partes.reduce((s, p) => s + p, 0)).toBe(2450);
  });

  it('el céntimo que sobra va al mayor resto; a igual resto, al primero', () => {
    expect(repartirElTotalDelPedido(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(repartirElTotalDelPedido(1001, [1, 1])).toEqual([501, 500]);
  });

  it('sin precios, a partes iguales; lo que no pesa, nada', () => {
    expect(repartirElTotalDelPedido(900, [0, 0, 0])).toEqual([300, 300, 300]);
    expect(repartirElTotalDelPedido(900, [500, 0])).toEqual([900, 0]);
    expect(repartirElTotalDelPedido(900, [])).toEqual([]);
    expect(repartirElTotalDelPedido(-5, [1, 1])).toEqual([0, 0]);
  });
});
