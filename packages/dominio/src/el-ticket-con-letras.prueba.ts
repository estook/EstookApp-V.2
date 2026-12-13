import { describe, expect, it } from 'vitest';
import {
  esLoCobradoSinInternet,
  losImpuestosDe,
  type LoCobradoSinInternet,
} from './cobro-sin-internet.ts';
import { juntarLasLineas, lineasDeLaFactura, type LineaVendida } from './emitir.ts';
import { elTicketEnPapel, type LineaDelTicket, type PiezaDelPapel } from './impresion.ts';
import {
  comoLineaDelPapel,
  elTicketDeLaCaja,
  losImpuestosDelPapel,
} from './sin-envio/sin-internet.ts';
import type { FechaOperativa } from './tiempo.ts';

/**
 * **El ticket con letras** (0185, 1 · 2; la maqueta, «El ticket»): lo de llevar lleva cada línea con la
 * letra de su tipo y el desglose por tipo; el menú repartido, el menú arriba y sus platos debajo. Lo de
 * la mesa, con un solo tipo, sale como siempre.
 */

const EMPRESA = {
  local: 'IKATZ',
  nombre: 'Ikatz Restauración, S.L.',
  nif: 'B12345678',
  domicilio: 'Calle Mayor 12, 48001 Bilbao',
};

const MENU = { nombre: 'Menú burger', cantidad: 1, grupo: 1 };

/** Lo de llevar de la maqueta: un menú burger repartido, una caña y una barra de pan. */
const LLEVAR: LineaVendida[] = [
  {
    nombre: 'Hamburguesa',
    cantidad: 1,
    importe: 806,
    regimen: 'iva',
    tipo: 0.1,
    letra: 'A',
    menu: MENU,
  },
  {
    nombre: 'Tercio',
    cantidad: 1,
    importe: 194,
    regimen: 'iva',
    tipo: 0.21,
    letra: 'B',
    menu: MENU,
  },
  { nombre: 'Caña', cantidad: 2, importe: 500, regimen: 'iva', tipo: 0.21, letra: 'B' },
  { nombre: 'Barra de pan', cantidad: 1, importe: 120, regimen: 'iva', tipo: 0.04, letra: 'C' },
];

function lasDosColumnas(piezas: readonly PiezaDelPapel[]): string[] {
  return piezas.flatMap((p) => (p.tipo === 'dos_columnas' ? [`${p.izquierda}|${p.derecha}`] : []));
}

function elPapel(
  lineas: readonly LineaDelTicket[],
  impuestos: Parameters<typeof elTicketEnPapel>[0]['impuestos'],
) {
  return lasDosColumnas(
    elTicketEnPapel({
      empresa: EMPRESA,
      numero: 'T-IKA-2026-000124',
      cuando: '14/12/2026 13:42',
      donde: null,
      lineas,
      impuestos,
      totalCentimos: lineas.reduce((s, l) => s + l.importeCentimos, 0),
      qr: 'https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR?nif=B12345678',
      pruebas: false,
      copia: false,
    }).piezas,
  );
}

describe('el ticket en papel', () => {
  it('cada importe con la letra de su tipo, el menú arriba y sus platos debajo', () => {
    const ticket = elTicketDeLaCaja({
      lineas: LLEVAR.map(comoLineaDelPapel).map((l, i) => ({ ...l, tipo: LLEVAR[i]?.tipo ?? 0 })),
      totalCentimos: 1620,
      impuesto: { regimen: 'iva', tipo: 0.1 },
      serie: 'T-IKA-C-2026-',
      numero: 7,
      fecha: '2026-12-14' as FechaOperativa,
    });
    expect(ticket).not.toBeNull();
    const papel = elPapel(
      (ticket?.lineas ?? []).map(comoLineaDelPapel),
      losImpuestosDelPapel(ticket?.lineas ?? [], ticket?.documento.desglose ?? (null as never)),
    );
    expect(papel.slice(0, 5)).toEqual([
      '1 Menú burger|10,00  ',
      '  · Hamburguesa|8,06 A',
      '  · Tercio|1,94 B',
      '2 Caña|5,00 B',
      '1 Barra de pan|1,20 C',
    ]);
    // El desglose, por su letra: A, B y C, cada uno con su base debajo.
    const desglose = papel.slice(papel.findIndex((t) => t.startsWith('A · ')));
    expect(desglose).toEqual([
      'A · IVA 10 % incluido|0,73',
      '    Base|7,33',
      'B · IVA 21 % incluido|1,20',
      '    Base|5,74',
      'C · IVA 4 % incluido|0,05',
      '    Base|1,15',
    ]);
  });

  it('con un solo tipo (lo de la mesa), sin letras, como siempre', () => {
    const papel = elPapel(
      [
        { cantidad: 2, nombre: 'Caña', importeCentimos: 440 },
        { cantidad: 1, nombre: 'Croquetas', importeCentimos: 900 },
      ],
      [{ nombre: 'IVA 10 %', baseCentimos: 1218, cuotaCentimos: 122 }],
    );
    expect(papel).toContain('2 Caña|4,40');
    expect(papel).toContain('IVA 10 % incluido|1,22');
    expect(papel).toContain('Base|12,18');
  });
});

describe('la factura y lo que se junta', () => {
  it('la factura no lleva letras: el plato del menú dice de qué menú es, con su tipo', () => {
    const facturadas = lineasDeLaFactura(LLEVAR);
    expect(facturadas.map((l) => [l.nombre, l.tipo])).toEqual([
      ['Menú burger · Hamburguesa', '10 %'],
      ['Menú burger · Tercio', '21 %'],
      ['Caña', '21 %'],
      ['Barra de pan', '4 %'],
    ]);
  });

  it('al juntar tickets en una factura, sin letras ni menú, y lo de distinto tipo no se junta', () => {
    const juntas = juntarLasLineas([
      ...LLEVAR,
      { nombre: 'Caña', cantidad: 1, importe: 250, regimen: 'iva', tipo: 0.21, letra: 'B' },
      { nombre: 'Caña', cantidad: 1, importe: 250, regimen: 'iva', tipo: 0.1 },
    ]);
    expect(juntas.every((l) => l.letra === undefined && l.menu === undefined)).toBe(true);
    expect(juntas.filter((l) => l.nombre === 'Caña').map((l) => [l.cantidad, l.tipo])).toEqual([
      [3, 0.21],
      [1, 0.1],
    ]);
    expect(juntas.map((l) => l.nombre)).toContain('Menú burger · Hamburguesa');
  });
});

describe('la caja sin internet', () => {
  const COBRO: LoCobradoSinInternet = {
    id: '6b1d2c3e-4f50-4a61-8b72-9c83d4e5f601',
    justificante: 'J-4F7A2C91B0',
    cuentaId: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
    titulo: 'Para llevar',
    camarero: 'Saioa',
    lineas: [
      { cantidad: 1, nombre: 'Hamburguesa', importeCentimos: 1250, tipo: 0.1, letra: 'A' },
      { cantidad: 2, nombre: 'Caña', importeCentimos: 500, tipo: 0.21, letra: 'B' },
    ],
    totalCentimos: 1750,
    pagos: [{ forma: 'efectivo', importe: 1750 }],
    propina: 0,
    propinaAlBote: true,
    liberada: true,
    turnoId: null,
    pendienteId: null,
    cuando: '14/12/2026 13:42',
    cobradoEn: '2026-12-14T12:42:00.000Z',
    aparato: 'Caja 1',
    quien: { id: '9f8e7d6c-5b4a-4392-8170-6f5e4d3c2b1a', nombre: 'Saioa' },
  };

  it('guarda cada línea con su tipo y su letra; lo que no es un tipo ni una letra, no', () => {
    expect(esLoCobradoSinInternet(COBRO)).toBe(true);
    const conLinea = (l: Record<string, unknown>) => ({
      ...COBRO,
      lineas: [{ ...COBRO.lineas[0], ...l }],
    });
    expect(esLoCobradoSinInternet(conLinea({ tipo: 1.21 }))).toBe(false);
    expect(esLoCobradoSinInternet(conLinea({ tipo: -0.1 }))).toBe(false);
    expect(esLoCobradoSinInternet(conLinea({ letra: 'Z' }))).toBe(false);
    expect(esLoCobradoSinInternet(conLinea({ menu: { nombre: '', cantidad: 1, grupo: 1 } }))).toBe(
      false,
    );
    // De un TPV de antes, sin tipo: vale, y va al del local.
    expect(esLoCobradoSinInternet(conLinea({ tipo: undefined, letra: undefined }))).toBe(true);
  });

  it('el desglose del justificante, un tipo por línea con su letra; sin tipo, el del local', () => {
    expect(losImpuestosDe(COBRO.lineas, { regimen: 'iva', tipo: 0.1 })).toEqual([
      { nombre: 'IVA 10 %', baseCentimos: 1136, cuotaCentimos: 114, letra: 'A' },
      { nombre: 'IVA 21 %', baseCentimos: 413, cuotaCentimos: 87, letra: 'B' },
    ]);
    expect(
      losImpuestosDe([{ cantidad: 1, nombre: 'Croquetas', importeCentimos: 900 }], {
        regimen: 'iva',
        tipo: 0.1,
      }),
    ).toEqual([{ nombre: 'IVA 10 %', baseCentimos: 818, cuotaCentimos: 82 }]);
  });

  it('el ticket que firma la caja lleva el tipo de cada línea, no uno para todas', () => {
    const ticket = elTicketDeLaCaja({
      lineas: COBRO.lineas,
      totalCentimos: COBRO.totalCentimos,
      impuesto: { regimen: 'iva', tipo: 0.1 },
      serie: 'T-IKA-C-2026-',
      numero: 8,
      fecha: '2026-12-14' as FechaOperativa,
    });
    expect(ticket?.lineas.map((l) => [l.nombre, l.tipo, l.letra])).toEqual([
      ['Hamburguesa', 0.1, 'A'],
      ['Caña', 0.21, 'B'],
    ]);
    expect(ticket?.documento.desglose.lineas.map((g) => [g.tipo, g.total])).toEqual([
      [0.1, 1250],
      [0.21, 500],
    ]);
    // Lo firmado por la caja dice «Servicio de restauración», como lo guarda la base (0159).
    expect(ticket?.documento.descripcion).toBe('Servicio de restauración');
  });
});
