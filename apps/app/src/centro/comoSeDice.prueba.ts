import { describe, expect, it } from 'vitest';
import {
  comoEstanTodos,
  elDetalleDeLoVendido,
  elDiaEnLetra,
  elTonoDelCambio,
  losDiasEnLetra,
  losDosJuntos,
  quienNoMandaNada,
} from './comoSeDice.ts';
import type { MisRestaurantes, UnRestaurante } from './contrato.ts';
import { lasZonas, losQueSeVen } from './losQueSeVen.ts';

const uno = (nombre: string, a: Partial<UnRestaurante> = {}): UnRestaurante => ({
  id: nombre,
  nombre,
  area: null,
  rol: 'area_manager',
  puesto: 'Area manager',
  ahora: { abierto: true, abreALas: null, mesas: 3, sinNoticiasDesde: null },
  ventas: { valor: 100_000, normal: 100_000, cambio: 0, sinAbrir: false },
  genero: 30,
  personal: 30,
  objetivoDeGenero: 30,
  objetivoDePersonal: 30,
  ve: { genero: true, personal: true },
  avisos: 0,
  atencion: [],
  turnoDeHoy: null,
  proximoTurno: null,
  ...a,
});

const con = (restaurantes: readonly UnRestaurante[], cambio: number | null = 2) =>
  ({
    hoy: '2026-12-25',
    hora: '14:20',
    periodo: 'hoy',
    grupo: {
      ventas: { valor: 200_000, cambio },
      genero: { valor: 31.3, objetivo: 30 },
      personal: { valor: 29, objetivo: 32 },
      de: 'esta_semana',
    },
    restaurantes,
    quienLleva: null,
  }) as MisRestaurantes;

const caido = { abierto: true, abreALas: null, mesas: 1, sinNoticiasDesde: '13:52' };

describe('cómo se dice', () => {
  it('el día y los días, sin el año', () => {
    expect(elDiaEnLetra('2026-12-25')).toBe('Viernes, 25 de diciembre');
    expect(losDiasEnLetra('2026-12-21', '2026-12-25')).toBe(
      'Del lunes 21 al viernes 25 de diciembre',
    );
    expect(losDiasEnLetra('2026-11-30', '2026-12-04')).toBe(
      'Del lunes 30 de noviembre al viernes 4 de diciembre',
    );
    expect(losDiasEnLetra('2026-12-25', '2026-12-25')).toBe('Hoy, viernes 25 de diciembre');
  });

  it('un poco menos no se pinta de rojo: es un día normal', () => {
    expect([4, 0, -3, -9.9, -10, -22].map(elTonoDelCambio)).toEqual([
      'bien',
      null,
      null,
      null,
      'mal',
      'mal',
    ]);
  });

  it('lo vendido, con lo que cabe en cada ancho', () => {
    const datos = con([uno('A'), uno('B')]);
    expect(elDetalleDeLoVendido(datos, 'entero').texto).toBe(
      '+2 % que un viernes normal a esta hora',
    );
    expect(elDetalleDeLoVendido(datos, 'corto').texto).toBe('+2 % que un viernes normal');
    expect(elDetalleDeLoVendido(datos, 'minimo').texto).toBe('+2 % que un viernes');
    expect(elDetalleDeLoVendido(con([uno('A')], null), 'entero').texto).toBe(
      'Todavía no hay con qué comparar',
    );
  });

  it('si una caja no da noticias, no se da por buena la comparación', () => {
    const datos = con([uno('A'), uno('Bar Norte', { ahora: caido })]);
    expect(elDetalleDeLoVendido(datos, 'entero')).toEqual({
      texto: 'Con Bar Norte hasta las 13:52',
      tono: null,
    });
    expect(quienNoMandaNada(datos.restaurantes)?.titulo).toBe(
      'Bar Norte no manda nada desde las 13:52',
    );
    expect(quienNoMandaNada([uno('A')])).toBeNull();
  });

  it('género y personal juntos: bien por debajo del 60 %, y nada si falta uno', () => {
    expect(losDosJuntos(con([]))?.detalle).toEqual({
      texto: 'Lo que se busca: menos del 60 %',
      tono: null,
    });
    const datos = con([]);
    expect(losDosJuntos({ ...datos, grupo: { ...datos.grupo, genero: null } })).toBeNull();
  });

  it('cuántos están abiertos', () => {
    const cerrado = { abierto: false, abreALas: '19:00', mesas: null, sinNoticiasDesde: null };
    expect(comoEstanTodos(con([uno('A'), uno('B'), uno('C', { ahora: cerrado })]))).toContain(
      '2 abiertos y 1 que abre a las 19:00',
    );
    expect(comoEstanTodos(con([uno('A'), uno('B')]))).toContain('Los dos abiertos');
  });
});

describe('cuáles se ven y en qué orden', () => {
  const varios = [
    uno('Paseo', {
      area: 'Valencia',
      ventas: { valor: 1, normal: 2, cambio: -11, sinAbrir: false },
    }),
    uno('Cánovas', {
      area: 'Valencia',
      ventas: { valor: 9, normal: 2, cambio: 4, sinAbrir: false },
    }),
    uno('Elche', {
      area: 'Alicante',
      ventas: { valor: null, normal: 2, cambio: null, sinAbrir: true },
    }),
  ];
  const nombres = (a: Partial<Parameters<typeof losQueSeVen>[1]>) =>
    losQueSeVen(varios, { orden: 'atencion', zona: null, texto: '', ...a }).map((r) => r.nombre);

  it('las zonas, de más a menos', () => {
    expect(lasZonas(varios)).toEqual([
      ['Valencia', 2],
      ['Alicante', 1],
    ]);
  });

  it('se busca sin tildes y se filtra por zona', () => {
    expect(nombres({ texto: 'canovas' })).toEqual(['Cánovas']);
    expect(nombres({ zona: 'Alicante' })).toEqual(['Elche']);
  });

  it('los cuatro órdenes; el que no ha abierto, al final de los que se comparan', () => {
    expect(nombres({})).toEqual(['Paseo', 'Cánovas', 'Elche']);
    expect(nombres({ orden: 'nombre' })).toEqual(['Cánovas', 'Elche', 'Paseo']);
    expect(nombres({ orden: 'ventas' })).toEqual(['Cánovas', 'Paseo', 'Elche']);
    expect(nombres({ orden: 'peor' })).toEqual(['Paseo', 'Cánovas', 'Elche']);
  });
});
