import { describe, expect, it } from 'vitest';
import {
  CUENTAS_DE_FABRICA,
  elFicheroDeA3,
  elIvaDeLaCompra,
  elTrimestre,
  elTrimestreDe,
  laHojaDeHolded,
  laHojaDeSage,
  lasHojasDeContasol,
  otroTrimestre,
  porTipos,
  type LoQueVaAlPrograma,
} from './la-gestoria.ts';

const TRIMESTRE: LoQueVaAlPrograma = {
  cuentas: { ...CUENTAS_DE_FABRICA, empresa: '00042' },
  ventas: [
    {
      fecha: '2026-10-03',
      que: 'tickets',
      numero: 'T-BAR-2026-000118',
      nombre: null,
      nif: null,
      bases: [
        { tipo: 0.1, base: 100_000, cuota: 10_000 },
        { tipo: 0.21, base: 10_000, cuota: 2_100 },
      ],
      tickets: { cuantos: 84, ultimo: 'T-BAR-2026-000201' },
      rectifica: null,
    },
    {
      fecha: '2026-10-04',
      que: 'factura',
      numero: 'F-BAR-2026-000007',
      nombre: 'Peña Ñandú, S.L.',
      nif: 'B12345674',
      bases: [{ tipo: 0.1, base: 37_500, cuota: 3_750 }],
      tickets: null,
      rectifica: null,
    },
    {
      fecha: '2026-10-05',
      que: 'abono',
      numero: 'R-BAR-2026-000002',
      nombre: null,
      nif: null,
      bases: [{ tipo: 0.1, base: -1_000, cuota: -100 }],
      tickets: null,
      rectifica: { numero: 'T-BAR-2026-000120', fecha: '2026-10-03' },
    },
  ],
  compras: [
    {
      fecha: '2026-10-06',
      abono: false,
      numero: 'A-1183',
      nombre: 'Carnes Aranda',
      nif: 'B87654321',
      base: 20_000,
      total: 22_000,
      bases: [{ tipo: 0.1, base: 20_000, cuota: 2_000 }],
    },
    // No se sabe su IVA: no va al programa.
    {
      fecha: '2026-10-07',
      abono: false,
      numero: 'X-1',
      nombre: 'Varios',
      nif: null,
      base: 5_000,
      total: null,
      bases: null,
    },
  ],
};

describe('el trimestre', () => {
  it('sabe de qué día a qué día va, y cuál es el de antes', () => {
    expect(elTrimestreDe('2026-12-28')).toMatchObject({
      id: '2026-T4',
      desde: '2026-10-01',
      hasta: '2026-12-31',
    });
    expect(elTrimestre('2028-T1').hasta).toBe('2028-03-31');
    expect(otroTrimestre('2027-T1', -1).id).toBe('2026-T4');
    expect(otroTrimestre('2026-T4', 1).id).toBe('2027-T1');
  });
});

describe('el IVA de una factura de compra', () => {
  it('sale de lo que cubre, y suma justo lo que pone el papel', () => {
    const bases = elIvaDeLaCompra({
      base: 15_001,
      total: 16_902,
      lineas: [
        { tipo: 0.1, importe: 10_000 },
        { tipo: 0.21, importe: 4_000 },
        { tipo: 0.04, importe: 1_001 },
      ],
    });
    // 1.000 + 840 + 40 = 1.880, y el papel cobra 1.901: no cuadra ni es de un solo tipo.
    expect(bases).toBeNull();
    const buena = elIvaDeLaCompra({
      base: 15_001,
      total: 16_882,
      lineas: [
        { tipo: 0.1, importe: 10_000 },
        { tipo: 0.21, importe: 4_000 },
        { tipo: 0.04, importe: 1_001 },
      ],
    });
    expect(buena?.reduce((s, b) => s + b.base, 0)).toBe(15_001);
    expect(buena?.reduce((s, b) => s + b.cuota, 0)).toBe(1_881);
  });

  it('sin saber qué cubre, solo vale si toda va a un tipo', () => {
    expect(elIvaDeLaCompra({ base: 10_000, total: 11_000, lineas: [] })).toEqual([
      { tipo: 0.1, base: 10_000, cuota: 1_000 },
    ]);
    expect(elIvaDeLaCompra({ base: 10_000, total: 10_000, lineas: [] })).toEqual([
      { tipo: 0, base: 10_000, cuota: 0 },
    ]);
    // El 14 % no existe: son dos tipos mezclados, y no se reparte a ojo.
    expect(elIvaDeLaCompra({ base: 10_000, total: 11_400, lineas: [] })).toBeNull();
    // Sin el total del papel no se sabe lo que cobró de IVA.
    expect(elIvaDeLaCompra({ base: 10_000, total: null, lineas: [] })).toBeNull();
    // Un producto sin su tipo: tampoco.
    expect(
      elIvaDeLaCompra({ base: 10_000, total: 11_400, lineas: [{ tipo: null, importe: 10_000 }] }),
    ).toBeNull();
  });

  it('junta por tipos y quita lo que se queda en nada', () => {
    expect(
      porTipos([
        { tipo: 0.21, base: 100, cuota: 21 },
        { tipo: 0.1, base: 500, cuota: 50 },
        { tipo: 0.21, base: -100, cuota: -21 },
      ]),
    ).toEqual([{ tipo: 0.1, base: 500, cuota: 50 }]);
  });
});

// Las posiciones, de «Enlace de entrada en a3asesor eco y a3asesor con» (Wolters Kluwer, 16-ene-2024).
it('un importe que no es un número no llega a ningún fichero', () => {
  expect(() => porTipos([{ tipo: 0.1, base: Number.NaN, cuota: 0 }])).toThrow(TypeError);
});

describe('el fichero de A3', () => {
  const registros = elFicheroDeA3(TRIMESTRE).split('\r\n').slice(0, -1);
  const en = (r: string | undefined, desde: number, largo: number) =>
    (r ?? '').slice(desde - 1, desde - 1 + largo);

  it('todos los registros tienen 510 letras y el salto de línea: 512', () => {
    expect(registros.map((r) => r.length)).toEqual(registros.map(() => 510));
    for (const r of registros) {
      expect(en(r, 1, 1)).toBe('5');
      expect(en(r, 2, 5)).toBe('00042');
      expect(en(r, 509, 2)).toBe('EN');
      // Solo ASCII: una eñe en otra codificación correría todo lo de detrás.
      expect(r).toMatch(/^[\x20-\x7e]+$/);
    }
  });

  it('cada factura: cabecera, sus líneas de IVA y, los tickets y los abonos, sus datos', () => {
    expect(registros.map((r) => en(r, 15, 1)).join('')).toBe('1994' + '19' + '294' + '19');
  });

  it('los tickets de un día van juntos, del primero al último', () => {
    const [cabecera, primera, segunda, deMas] = registros;
    expect(en(cabecera, 7, 8)).toBe('20261003');
    expect(en(cabecera, 16, 12)).toBe('43000000    ');
    expect(en(cabecera, 58, 1)).toBe('1');
    expect(en(cabecera, 59, 10)).toBe('026-000118');
    expect(en(cabecera, 69, 1)).toBe('I');
    expect(en(cabecera, 100, 14)).toBe('+0000001221.00');
    expect(en(cabecera, 253, 60).trim()).toBe('T-BAR-2026-000118');
    expect(en(primera, 16, 8)).toBe('70000000');
    expect(en(primera, 58, 1)).toBe('C');
    expect(en(primera, 69, 1)).toBe('M');
    expect(en(primera, 100, 2)).toBe('01');
    expect(en(primera, 102, 14)).toBe('+0000001000.00');
    expect(en(primera, 116, 5)).toBe('10.00');
    expect(en(primera, 121, 14)).toBe('+0000000100.00');
    expect(en(primera, 173, 3)).toBe('01S');
    expect(en(primera, 228, 8)).toBe('47700000');
    expect(en(segunda, 69, 1)).toBe('U');
    expect(en(deMas, 157, 1)).toBe('J');
    expect(en(deMas, 173, 40).trim()).toBe('T-BAR-2026-000118');
    expect(en(deMas, 213, 40).trim()).toBe('T-BAR-2026-000201');
    expect(en(deMas, 304, 1)).toBe('E');
  });

  it('una factura lleva a su cliente, y un abono que resta va en positivo', () => {
    const factura = registros[4];
    expect(en(factura, 176, 14).trim()).toBe('B12345674');
    expect(en(factura, 190, 40).trim()).toBe('Pena Nandu, S.L.');
    const [cabecera, linea, deMas] = registros.slice(6, 9);
    expect(en(cabecera, 15, 1)).toBe('2');
    expect(en(cabecera, 100, 14)).toBe('+0000000011.00');
    expect(en(cabecera, 237, 8)).toBe('20261003');
    expect(en(linea, 102, 14)).toBe('+0000000010.00');
    expect(en(deMas, 59, 8)).toBe('20261003');
    expect(en(deMas, 67, 60).trim()).toBe('T-BAR-2026-000120');
    expect(en(deMas, 157, 1)).toBe('R');
  });

  it('una compra, a su proveedor; la que no se sabe su IVA, no va', () => {
    const [cabecera, linea] = registros.slice(9);
    expect(en(cabecera, 16, 8)).toBe('40000000');
    expect(en(cabecera, 58, 1)).toBe('2');
    expect(en(cabecera, 176, 14).trim()).toBe('B87654321');
    expect(en(linea, 16, 8)).toBe('60000000');
    expect(en(linea, 192, 8)).toBe('47200000');
    expect(registros).toHaveLength(11);
  });
});

describe('las hojas de los demás', () => {
  it('Sage: sus columnas, y una fila por factura y tipo de IVA', () => {
    const { filas } = laHojaDeSage(TRIMESTRE);
    // Las cinco obligatorias del manual, con su nombre, y dos de las opcionales.
    expect(filas[0]).toEqual([
      'Cuenta',
      'Fecha',
      'Factura',
      'BaseIva',
      'ImporteIva',
      'Contrapartida',
      'Referencia',
    ]);
    expect(filas).toHaveLength(1 + 2 + 1 + 1 + 1);
    expect(filas[1]).toEqual([
      '43000000',
      { fecha: '2026-10-03' },
      'T-BAR-2026-000118',
      { centimos: 100_000 },
      { centimos: 10_000 },
      '70000000',
      '84 tickets del 03/10',
    ]);
  });

  // Las columnas, de GIP.C.01.10 «Instrucciones para la importación…», rev. 9 (Software DELSOL).
  it('Contasol: cada dato en la columna de su letra, y sin cabecera', () => {
    const { repercutido, soportado } = lasHojasDeContasol(TRIMESTRE);
    const col = (l: string) => Array.from(l).reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1;
    const [tickets, factura, abono] = repercutido.filas;
    expect(repercutido.filas).toHaveLength(3);
    expect(tickets?.[col('A')]).toBe(1);
    expect(tickets?.[col('I')]).toEqual({ centimos: 100_000 });
    expect(tickets?.[col('J')]).toEqual({ centimos: 10_000 });
    expect(tickets?.[col('L')]).toBe(10);
    expect(tickets?.[col('M')]).toBe(21);
    expect(tickets?.[col('S')]).toEqual({ centimos: 2_100 });
    expect(tickets?.[col('X')]).toEqual({ centimos: 122_100 });
    // 2 es «asiento resumen de tiques», con cuántos y del primero al último.
    expect(tickets?.[col('AX')]).toBe(2);
    expect(tickets?.[col('BC')]).toBe(84);
    expect(tickets?.[col('BE')]).toBe('T-BAR-2026-000201');
    expect(factura?.[col('G')]).toBe('B12345674');
    expect(factura?.[col('AX')]).toBe(0);
    expect(abono?.[col('AX')]).toBe(4);
    expect(abono?.[col('Y')]).toBe('T-BAR-2026-000120');
    const [compra] = soportado.filas;
    expect(soportado.filas).toHaveLength(1);
    expect(compra?.[col('F')]).toBe('Carnes Aranda');
    expect(compra?.[col('I')]).toBe(0);
    expect(compra?.[col('J')]).toEqual({ centimos: 20_000 });
    expect(compra?.[col('M')]).toBe(10);
    expect(compra?.[col('S')]).toEqual({ centimos: 2_000 });
    expect(compra?.[col('Y')]).toEqual({ centimos: 22_000 });
  });

  it('Holded: cada factura es un asiento que cuadra, sin importes en negativo', () => {
    const [cabecera, ...filas] = laHojaDeHolded(TRIMESTRE).filas;
    expect(cabecera?.slice(0, 6)).toEqual([
      'Número de asiento',
      'Fecha',
      'Nombre de la cuenta contable',
      'Número de la cuenta contable',
      'Debe',
      'Haber',
    ]);
    const suma = (asiento: number, columna: number) =>
      filas
        .filter((f) => f[0] === asiento)
        .reduce((s, f) => {
          const c = f[columna];
          return s + (typeof c === 'object' && c !== null && 'centimos' in c ? c.centimos : 0);
        }, 0);
    for (const n of [1, 2, 3, 4]) expect(suma(n, 4)).toBe(suma(n, 5));
    expect(suma(1, 4)).toBe(122_100);
    // El abono va al revés: el cliente, al haber.
    expect(filas.find((f) => f[0] === 3)?.[5]).toEqual({ centimos: 1_100 });
    expect(new Set(filas.map((f) => f[9]))).toEqual(
      new Set(['Factura emitida', 'Factura recibida']),
    );
  });
});
