import { describe, expect, it } from 'vitest';
import {
  porQueNoCuadra,
  yaEstariaAlContar,
  type LoQueSeSabeDelNegativo,
  type SalidaAMano,
} from './no-cuadra.ts';
import { fechaOperativa } from './tiempo.ts';

const dia = (d: string) => fechaOperativa(d);

const nada: LoQueSeSabeDelNegativo = {
  hay: -4,
  unidad: 'kg',
  hoy: dia('2026-12-22'),
  pedidos: [],
  salidas: [],
  nuncaContado: false,
  platos: [],
  compras: [],
};

const salida = (cuanto: number, habia: number, id = '1'): SalidaAMano => ({
  movimientoId: id,
  cuanto,
  habia,
  fecha: '2026-12-15',
  hora: '17:20',
  quien: 'Óscar',
});

const plato = (nombre: string, raciones: number, porRacion: number, ahora = porRacion) => ({
  platoId: nombre,
  nombre,
  raciones,
  cuanto: raciones * porRacion,
  ahoraPorRacion: ahora,
});

const pedido = {
  pedidoId: 'p',
  numero: 41,
  proveedor: 'Pescados Norte',
  cuanto: 12,
  llegaba: '2026-12-19',
};

describe('por qué no cuadra un producto (0199, 27)', () => {
  it('sin nada más que mirar, puede estar mal contado', () => {
    expect(porQueNoCuadra(nada)).toEqual({ que: 'contado', yaCorregido: null });
  });

  it('un pedido sin recibir va antes que todo lo demás, y el más viejo primero', () => {
    const lo = {
      ...nada,
      pedidos: [{ ...pedido, numero: 44, llegaba: '2026-12-21' }, pedido],
      salidas: [salida(2000, 5)],
      nuncaContado: true,
    };
    expect(porQueNoCuadra(lo)).toMatchObject({ que: 'pedido', numero: 41 });
  });

  it('una salida enorme, sin la que no estaría en negativo', () => {
    expect(
      porQueNoCuadra({ ...nada, hay: -1991, salidas: [salida(2000, 9), salida(4, 12, '2')] }),
    ).toMatchObject({ que: 'salida', movimientoId: '1', loNormal: 4 });
  });

  it('una salida normal de más de lo que consta no se propone anular: seguramente salió', () => {
    expect(
      porQueNoCuadra({ ...nada, hay: -2, salidas: [salida(5, 3), salida(4, 12, '2')] }).que,
    ).toBe('contado');
  });

  it('sin nada con lo que comparar no se propone anular nada', () => {
    expect(porQueNoCuadra({ ...nada, hay: -5, salidas: [salida(5, 0)] }).que).toBe('contado');
    expect(porQueNoCuadra({ ...nada, hay: -4, salidas: [salida(5, 1)] }).que).toBe('contado');
    expect(porQueNoCuadra({ ...nada, hay: -1988, salidas: [salida(2000, 12)] }).que).toBe('salida');
  });

  it('si anularla no saca al producto del negativo, no es la causa', () => {
    expect(porQueNoCuadra({ ...nada, hay: -5000, salidas: [salida(2000, 9)] }).que).toBe('contado');
  });

  it('un plato que resta muchas veces más que los demás', () => {
    const lo = {
      ...nada,
      hay: -39,
      platos: [plato('A la brasa', 22, 2), plato('Pincho', 30, 0.18), plato('Plato', 10, 0.3)],
    };
    expect(porQueNoCuadra(lo)).toEqual({
      que: 'escandallo',
      platoId: 'A la brasa',
      plato: 'A la brasa',
      raciones: 22,
      porRacion: 2,
      losDemas: [0.18, 0.3],
    });
  });

  it('un gramo de más en una salsa no es un escandallo raro, aunque sea ocho veces otro', () => {
    const lo = { ...nada, platos: [plato('Alioli', 50, 0.04), plato('Aliño', 50, 0.005)] };
    expect(porQueNoCuadra(lo).que).toBe('contado');
  });

  it('un plato él solo: 250 g son normales, dos kilos no, y doce ostras son una ración', () => {
    expect(porQueNoCuadra({ ...nada, platos: [plato('Uno', 20, 0.25)] }).que).toBe('contado');
    expect(porQueNoCuadra({ ...nada, platos: [plato('Uno', 20, 2)] }).que).toBe('escandallo');
    expect(porQueNoCuadra({ ...nada, unidad: 'ud', platos: [plato('Ostras', 20, 12)] }).que).toBe(
      'contado',
    );
  });

  it('con el escandallo ya corregido toca contar: lo restado de más no vuelve solo', () => {
    expect(porQueNoCuadra({ ...nada, platos: [plato('A la brasa', 22, 2, 0.2)] })).toEqual({
      que: 'contado',
      yaCorregido: 'A la brasa',
    });
  });

  it('se compra cada semana y hace trece días que no entra', () => {
    const compras = ['2026-11-25', '2026-12-02', '2026-12-09'].map(dia);
    expect(porQueNoCuadra({ ...nada, compras })).toEqual({
      que: 'compra',
      cadaCuantos: 7,
      hace: 13,
    });
  });

  it('con dos compras no se sabe cada cuánto, y dentro de plazo no se dice nada', () => {
    expect(porQueNoCuadra({ ...nada, compras: ['2026-11-25', '2026-12-02'].map(dia) }).que).toBe(
      'contado',
    );
    expect(
      porQueNoCuadra({
        ...nada,
        compras: ['2026-12-02', '2026-12-09', '2026-12-16'].map(dia),
      }).que,
    ).toBe('contado');
  });

  it('lo que nunca se ha contado se dice antes que nada de lo vendido', () => {
    const lo = { ...nada, nuncaContado: true, platos: [plato('Uno', 20, 2)] };
    expect(porQueNoCuadra(lo).que).toBe('nunca');
  });
});

describe('que nada cuente dos veces', () => {
  it('contado después de llegar, ya estaba; el mismo día, no se da por hecho', () => {
    expect(yaEstariaAlContar(dia('2026-12-19'), dia('2026-12-21'))).toBe(true);
    expect(yaEstariaAlContar(dia('2026-12-21'), dia('2026-12-21'))).toBe(false);
  });
});
