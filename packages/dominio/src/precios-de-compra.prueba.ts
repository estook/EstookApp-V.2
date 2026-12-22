import { describe, expect, it } from 'vitest';
import {
  aQuienSeLeCompra,
  comoHaPasado,
  comoVaLoPactado,
  comoVariacion,
  diferenciaAlMes,
  enSuDia,
  loQueHaCambiadoElPrecio,
  loQueSeCompraAlMes,
  losMesesDeLaGrafica,
  precioDelDia,
  preciosPorMes,
  valeParaAhorrar,
  type PrecioApuntado,
} from './precios-de-compra.ts';
import { fechaOperativa } from './tiempo.ts';

const f = fechaOperativa;
const HOY = f('2026-12-22');
const p = (costeMilesimas: number, desde: string, hasta: string | null = null): PrecioApuntado => ({
  costeMilesimas,
  desde: f(desde),
  hasta: hasta === null ? null : f(hasta),
});

describe('lo que se compra al mes', () => {
  it('reparte lo de tres meses entre tres', () => {
    expect(loQueSeCompraAlMes(90_000, 90)).toBe(30_000);
    expect(loQueSeCompraAlMes(90_000, 400)).toBe(30_000);
  });
  it('una caja comprada anteayer no son quince al mes', () => {
    expect(loQueSeCompraAlMes(5_000, 2)).toBe(5_000);
  });
  it('si se ha devuelto más de lo que se compró, no se compra', () => {
    expect(loQueSeCompraAlMes(-10, 90)).toBe(0);
  });
});

describe('qué ha cambiado un precio frente a hace un mes', () => {
  it('sube: el de entonces contra el de hoy', () => {
    const c = loQueHaCambiadoElPrecio(
      [p(690, '2026-06-01', '2026-12-09'), p(820, '2026-12-10')],
      HOY,
    );
    expect(c).toMatchObject({ antesMilesimas: 690, ahoraMilesimas: 820, desde: '2026-12-10' });
    expect(comoVariacion(c?.variacion ?? 0)).toBe('+19 %');
  });
  it('dos subidas en el mes se cuentan enteras, no solo la última', () => {
    const c = loQueHaCambiadoElPrecio(
      [
        p(690, '2026-06-01', '2026-11-30'),
        p(780, '2026-12-01', '2026-12-14'),
        p(820, '2026-12-15'),
      ],
      HOY,
    );
    expect(c?.antesMilesimas).toBe(690);
  });
  it('lo que subió hace más de un mes ya no es noticia', () => {
    expect(
      loQueHaCambiadoElPrecio([p(690, '2026-06-01', '2026-11-09'), p(820, '2026-11-10')], HOY),
    ).toBeNull();
  });
  it('si se le compra desde hace menos, frente al primero', () => {
    const c = loQueHaCambiadoElPrecio(
      [p(700, '2026-12-05', '2026-12-17'), p(630, '2026-12-18')],
      HOY,
    );
    expect(comoVariacion(c?.variacion ?? 0)).toBe('−10 %');
  });
  it('sube y vuelve a su sitio: no ha cambiado', () => {
    expect(
      loQueHaCambiadoElPrecio(
        [
          p(690, '2026-06-01', '2026-11-30'),
          p(820, '2026-12-01', '2026-12-14'),
          p(690, '2026-12-15'),
        ],
        HOY,
      ),
    ).toBeNull();
  });
  it('lo tecleado mal y corregido el mismo día no es una bajada', () => {
    // El 82,00 se puso y se cambió el mismo día 20: quien lo ve hoy no ha tenido una bajada.
    expect(
      loQueHaCambiadoElPrecio([p(8_200, '2026-12-20', '2026-12-20'), p(820, '2026-12-20')], HOY),
    ).toBeNull();
  });
  it('con un solo precio, o sin ninguno que valga hoy, no hay nada que decir', () => {
    expect(loQueHaCambiadoElPrecio([p(820, '2026-12-20')], HOY)).toBeNull();
    expect(loQueHaCambiadoElPrecio([p(820, '2026-12-01', '2026-12-10')], HOY)).toBeNull();
  });
});

describe('cada precio, en el día de su papel', () => {
  it('tres compras atrasadas registradas hoy no son todas de hoy', () => {
    // Las tres se registran el día 22, con papeles del 1 de noviembre, del 20 y del 15 de diciembre.
    const puestos = enSuDia([
      p(690, '2026-11-01', '2026-12-22'),
      p(780, '2026-12-15', '2026-12-22'),
      p(820, '2026-12-20'),
    ]);
    expect(puestos.map((x) => [x.desde, x.hasta])).toEqual([
      ['2026-11-01', '2026-12-14'],
      ['2026-12-15', '2026-12-19'],
      ['2026-12-20', null],
    ]);
    expect(loQueHaCambiadoElPrecio(puestos, HOY)?.antesMilesimas).toBe(690);
  });
  it('un hueco sin precio sigue siendo un hueco', () => {
    const [primero] = enSuDia([p(690, '2026-06-01', '2026-06-30'), p(820, '2026-12-20')]);
    expect(primero?.hasta).toBe('2026-06-30');
  });
});

describe('en euros al mes', () => {
  it('con su signo, y nada si no se compra', () => {
    // 30 litros al mes, 1,30 € más cada uno.
    expect(diferenciaAlMes(690, 820, 30_000)).toBe(3_900);
    expect(diferenciaAlMes(820, 690, 30_000)).toBe(-3_900);
    expect(diferenciaAlMes(690, 820, 0)).toBeNull();
  });
  it('se escribe con la unidad una sola vez', () => {
    expect(comoHaPasado(690, 820, 'ml')).toBe('6,90 → 8,20 €/l');
    expect(comoVariacion(0.004)).toBe('+0,4 %');
  });
});

describe('a quién se le compra', () => {
  it('al que más, aunque el producto tenga puesto a otro', () => {
    expect(
      aQuienSeLeCompra(
        new Map([
          ['a', 10],
          ['b', 40],
        ]),
        'a',
      ),
    ).toBe('b');
  });
  it('sin compras, el que tiene puesto; y con lo mismo a dos, también', () => {
    expect(aQuienSeLeCompra(new Map(), 'a')).toBe('a');
    expect(
      aQuienSeLeCompra(
        new Map([
          ['b', 10],
          ['a', 10],
        ]),
        'a',
      ),
    ).toBe('a');
  });
  it('un precio que no se ve desde hace más de seis meses no es un ahorro', () => {
    expect(valeParaAhorrar(f('2026-10-01'), HOY)).toBe(true);
    expect(valeParaAhorrar(f('2026-03-01'), HOY)).toBe(false);
  });
});

describe('lo pactado', () => {
  const pactado = { precioCentimos: 2_400, factor: 5_000, costeMilesimas: 480, hasta: null };
  it('por encima, o lo respeta', () => {
    const cobra = (precioCentimos: number) =>
      comoVaLoPactado(
        pactado,
        { precioCentimos, factor: 5_000, costeMilesimas: precioCentimos / 5 },
        HOY,
      );
    expect(cobra(2_600)).toBe('por_encima');
    expect(cobra(2_400)).toBe('lo_respeta');
    expect(comoVaLoPactado(pactado, null, HOY)).toBe('sin_cobrar');
  });
  it('con otra garrafa, por litro: 8 l a 36 € es más barato que 5 l a 24 €', () => {
    expect(
      comoVaLoPactado(pactado, { precioCentimos: 3_600, factor: 8_000, costeMilesimas: 450 }, HOY),
    ).toBe('lo_respeta');
  });
  it('lo que ya se acabó no se reclama', () => {
    expect(
      comoVaLoPactado(
        { ...pactado, hasta: f('2026-12-21') },
        { precioCentimos: 2_600, factor: 5_000, costeMilesimas: 520 },
        HOY,
      ),
    ).toBe('acabado');
  });
});

describe('la gráfica', () => {
  it('son los seis últimos meses, también a principio de año', () => {
    expect(losMesesDeLaGrafica(HOY).map((m) => m.nombre)).toEqual([
      'jul',
      'ago',
      'sep',
      'oct',
      'nov',
      'dic',
    ]);
    expect(losMesesDeLaGrafica(f('2027-01-31')).map((m) => m.dia)).toEqual([
      '2026-08-31',
      '2026-09-30',
      '2026-10-31',
      '2026-11-30',
      '2026-12-31',
      '2027-01-31',
    ]);
  });
  it('cada mes, lo que valía el último día, en €/kg; y nada donde no se compraba', () => {
    const meses = losMesesDeLaGrafica(HOY);
    const precios = [p(1_390, '2026-10-05', '2026-12-09'), p(1_520, '2026-12-10')];
    expect(preciosPorMes(precios, meses, 'g')).toEqual([null, null, null, 13.9, 13.9, 15.2]);
    expect(precioDelDia(precios, f('2026-09-30'))).toBeNull();
  });
});
