import { describe, expect, it } from 'vitest';
import {
  CON_SU_JUSTIFICANTE,
  elJustificanteSinInternet,
  esLoCobradoSinInternet,
  esLoDejadoSinInternet,
  laDireccionDelJustificante,
  lasLineasConDescuento,
  losImpuestosDe,
  unJustificanteNuevo,
  type LoCobradoSinInternet,
  type LoDejadoSinInternet,
} from './cobro-sin-internet.ts';
import { elDesglose } from './emitir.ts';
import type { FechaOperativa } from './tiempo.ts';
import { elTicketEnPapel, laCajaEnPapel } from './impresion.ts';
import { elTicketDeLaCaja, elTicketDeLaCajaEnPapel } from './sin-envio/sin-internet.ts';
import { elCodigoEscrito } from './pide-tu-factura.ts';

/** M20C · 2 · Cobrar sin internet (decisión 0157; maqueta del 29-nov, pestañas 3 a 5). */
const EMPRESA = {
  local: 'IKATZ',
  nombre: 'Ikatz Restauración, S.L.',
  nif: 'B12345678',
  domicilio: 'Calle Mayor 12, 48001 Bilbao',
};

const COBRO: LoCobradoSinInternet = {
  id: '6b1d2c3e-4f50-4a61-8b72-9c83d4e5f601',
  justificante: 'J-4F7A2C91B0',
  cuentaId: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
  titulo: 'Mesa 9',
  camarero: 'Saioa',
  lineas: [
    { cantidad: 2, nombre: 'Croquetas', importeCentimos: 1800 },
    { cantidad: 1, nombre: 'Lubina a la brasa', importeCentimos: 2400 },
    { cantidad: 2, nombre: 'Caña', importeCentimos: 550 },
  ],
  totalCentimos: 4750,
  pagos: [{ forma: 'efectivo', importe: 4750 }],
  propina: 0,
  propinaAlBote: true,
  liberada: true,
  turnoId: null,
  pendienteId: null,
  cuando: '29/11/2026 21:14',
  cobradoEn: '2026-11-29T20:14:00.000Z',
  aparato: 'Caja 1',
  quien: { id: '9f8e7d6c-5b4a-4392-8170-6f5e4d3c2b1a', nombre: 'Saioa' },
};

describe('el justificante de lo cobrado sin internet', () => {
  it('el código nace en el aparato, con la forma que acepta la base y la página', () => {
    const codigos = new Set(Array.from({ length: 200 }, () => unJustificanteNuevo()));
    expect(codigos.size).toBe(200);
    for (const c of codigos) {
      expect(c).toMatch(CON_SU_JUSTIFICANTE);
      expect(elCodigoEscrito(c)).toBe(c);
    }
    expect(unJustificanteNuevo(() => new Uint8Array([0x4f, 0x7a, 0x2c, 0x91, 0xb0]))).toBe(
      'J-4F7A2C91B0',
    );
    expect(laDireccionDelJustificante('J-4F7A2C91B0')).toBe(
      'https://estook.com/factura/J-4F7A2C91B0',
    );
  });

  it('el papel dice que no es una factura, lleva el código, su QR y el impuesto incluido', () => {
    const papel = elJustificanteSinInternet(COBRO, {
      empresa: EMPRESA,
      impuesto: { regimen: 'iva', tipo: 0.1 },
      pruebas: false,
      abreElCajon: true,
    });
    const textos = papel.piezas.flatMap((p) => (p.tipo === 'texto' ? [p.texto] : []));
    expect(textos).toContain('JUSTIFICANTE PROVISIONAL DE VENTA');
    expect(textos).toContain(' NO ES UNA FACTURA ');
    expect(textos).toContain('J-4F7A2C91B0');
    expect(textos).toContain('Recógelo en estook.com/factura');
    expect(textos).toContain('Mesa 9 · Saioa');
    expect(textos.some((t) => t.startsWith('Sin conexión ahora.'))).toBe(true);
    expect(papel.piezas[0]).toEqual({ tipo: 'cajon' });
    expect(papel.piezas).toContainEqual({
      tipo: 'qr',
      contenido: 'https://estook.com/factura/J-4F7A2C91B0',
      milimetros: 25,
    });
    // Ni número de serie fiscal ni QR tributario: solo el de recogerlo.
    expect(papel.piezas.filter((p) => p.tipo === 'qr')).toHaveLength(1);
    expect(textos).not.toContain('VERI*FACTU');
    const iva = papel.piezas.find(
      (p) => p.tipo === 'dos_columnas' && p.izquierda === 'IVA 10 % incluido',
    );
    expect(iva).toBeDefined();
  });

  it('el impuesto, como lo calculará Estook al emitir el ticket', () => {
    const d = elDesglose(
      COBRO.lineas.map((l) => ({
        nombre: l.nombre,
        cantidad: l.cantidad,
        importe: l.importeCentimos,
        regimen: 'iva' as const,
        tipo: 0.1,
      })),
    );
    expect(losImpuestosDe(COBRO.lineas, { regimen: 'iva', tipo: 0.1 })).toEqual([
      { nombre: 'IVA 10 %', baseCentimos: d.lineas[0]?.base, cuotaCentimos: d.lineas[0]?.cuota },
    ]);
    expect(losImpuestosDe(COBRO.lineas, { regimen: 'igic', tipo: 0.07 })[0]?.nombre).toBe(
      'IGIC 7 %',
    );
  });

  it('reimprimirlo sale igual, con COPIA, y sin abrir el cajón', () => {
    const copia = elJustificanteSinInternet(COBRO, {
      empresa: EMPRESA,
      impuesto: null,
      pruebas: false,
      abreElCajon: false,
      copia: true,
    });
    expect(copia.piezas.some((p) => p.tipo === 'texto' && p.texto === ' COPIA ')).toBe(true);
    expect(copia.piezas.some((p) => p.tipo === 'cajon')).toBe(false);
  });

  it('la caja solo guarda un cobro con su forma: los pagos suman el total', () => {
    expect(esLoCobradoSinInternet(COBRO)).toBe(true);
    expect(esLoCobradoSinInternet({ ...COBRO, justificante: 'J-123' })).toBe(false);
    expect(esLoCobradoSinInternet({ ...COBRO, totalCentimos: 4700 })).toBe(false);
    expect(esLoCobradoSinInternet({ ...COBRO, pagos: [] })).toBe(false);
    const dejado: LoDejadoSinInternet = {
      id: COBRO.id,
      cuentaId: COBRO.cuentaId,
      titulo: 'Mesa 3',
      camarero: 'Mikel',
      lineas: COBRO.lineas,
      totalCentimos: 4750,
      enEfectivo: 2750,
      yaPagado: [{ forma: 'tarjeta', importe: 2000 }],
      que: 'toda',
      lineasIds: [],
      parte: null,
      de: null,
      liberada: true,
      cuando: '29/11/2026 21:20',
      dejadoEn: '2026-11-29T20:20:00.000Z',
      aparato: 'Móvil de Mikel',
      quien: COBRO.quien,
    };
    expect(esLoDejadoSinInternet(dejado)).toBe(true);
    expect(esLoDejadoSinInternet({ ...dejado, enEfectivo: 100 })).toBe(false);
    expect(
      esLoDejadoSinInternet({ ...dejado, yaPagado: [{ forma: 'efectivo', importe: 2000 }] }),
    ).toBe(false);
  });
});

describe('lo consumido en la mesa, sin internet (0220)', () => {
  const consumido = {
    donde: 'mesa',
    platos: [{ cantidad: 2, nombre: 'Croquetas', importeCentimos: 1800 }],
  } as const;

  it('la caja lo guarda con el cobro, y sale en el justificante', () => {
    const lo = { ...COBRO, consumido };
    expect(esLoCobradoSinInternet(lo)).toBe(true);
    const papel = elJustificanteSinInternet(lo, {
      empresa: EMPRESA,
      impuesto: null,
      pruebas: false,
      abreElCajon: false,
    });
    expect(JSON.stringify(papel)).toContain('LO CONSUMIDO EN LA MESA');
    expect(papel.piezas).toContainEqual(
      expect.objectContaining({ tipo: 'dos_columnas', izquierda: '2 Croquetas' }),
    );
  });

  it('con otra forma no entra; y sin él, como un TPV de antes, sí', () => {
    expect(esLoCobradoSinInternet({ ...COBRO, consumido: { donde: 'mesa', platos: [] } })).toBe(
      false,
    );
    expect(esLoCobradoSinInternet(COBRO)).toBe(true);
  });
});

describe('el ticket que se emite otro día', () => {
  it('lleva la fecha de la venta además de la de expedición (Reglamento de facturación, art. 7.1)', () => {
    const papel = elTicketEnPapel({
      empresa: EMPRESA,
      numero: 'T-IKA-2026-000431',
      cuando: '30/11/2026 09:02',
      fechaDeLaOperacion: '29/11/2026',
      donde: 'Mesa 9 · Saioa',
      lineas: COBRO.lineas,
      impuestos: [],
      totalCentimos: 4750,
      qr: 'https://www2.agenciatributaria.gob.es/x',
      pruebas: false,
      copia: false,
    });
    expect(
      papel.piezas.some((p) => p.tipo === 'texto' && p.texto === 'Fecha de la venta: 29/11/2026'),
    ).toBe(true);
  });
});

describe('el descuento sin internet (0173)', () => {
  const CON_DESCUENTO: LoCobradoSinInternet = {
    ...COBRO,
    // 47,50 € con un 10 %: 4,75 € menos, repartidos en proporción y cuadrando al céntimo.
    lineas: lasLineasConDescuento(COBRO.lineas, 475),
    totalCentimos: 4275,
    pagos: [{ forma: 'efectivo', importe: 4275 }],
    descuento: { centimos: 475, como: '10 %' },
  };

  it('las líneas, con la misma cuenta que Estook: lo cobrado suma el total y cada una guarda su carta', () => {
    expect(CON_DESCUENTO.lineas).toEqual([
      { cantidad: 2, nombre: 'Croquetas', importeCentimos: 1620, sinDescuentoCentimos: 1800 },
      {
        cantidad: 1,
        nombre: 'Lubina a la brasa',
        importeCentimos: 2160,
        sinDescuentoCentimos: 2400,
      },
      { cantidad: 2, nombre: 'Caña', importeCentimos: 495, sinDescuentoCentimos: 550 },
    ]);
    expect(CON_DESCUENTO.lineas.reduce((s, l) => s + l.importeCentimos, 0)).toBe(4275);
    // Sin descuento, las mismas líneas, tal cual.
    expect(lasLineasConDescuento(COBRO.lineas, 0)).toEqual(COBRO.lineas);
  });

  it('la caja lo guarda: los pagos suman lo que paga el cliente, y el descuento tiene su forma', () => {
    expect(esLoCobradoSinInternet(CON_DESCUENTO)).toBe(true);
    expect(esLoCobradoSinInternet({ ...CON_DESCUENTO, descuento: { centimos: 0, como: '' } })).toBe(
      false,
    );
    // Una línea de carta más barata que lo cobrado no es un descuento.
    expect(
      esLoCobradoSinInternet({
        ...CON_DESCUENTO,
        lineas: [{ cantidad: 1, nombre: 'Caña', importeCentimos: 500, sinDescuentoCentimos: 400 }],
      }),
    ).toBe(false);
  });

  it('el efectivo dejado con descuento: lo de la carta = lo pagado + el efectivo + el descuento', () => {
    const dejado: LoDejadoSinInternet = {
      id: COBRO.id,
      cuentaId: COBRO.cuentaId,
      titulo: 'Mesa 3',
      camarero: 'Mikel',
      lineas: COBRO.lineas,
      totalCentimos: 4750,
      enEfectivo: 2275,
      yaPagado: [{ forma: 'tarjeta', importe: 2000 }],
      descuento: { centimos: 475, como: '10 %' },
      que: 'toda',
      lineasIds: [],
      parte: null,
      de: null,
      liberada: true,
      cuando: '29/11/2026 21:20',
      dejadoEn: '2026-11-29T20:20:00.000Z',
      aparato: 'Móvil de Mikel',
      quien: COBRO.quien,
    };
    expect(esLoDejadoSinInternet(dejado)).toBe(true);
    // Sin decir el descuento, ya no cuadra: la caja no lo guarda a medias.
    expect(esLoDejadoSinInternet({ ...dejado, descuento: undefined })).toBe(false);
  });

  it('el justificante y el ticket de la caja: cada plato con su precio de carta, «Descuento» y el total', () => {
    const justificante = elJustificanteSinInternet(CON_DESCUENTO, {
      empresa: EMPRESA,
      impuesto: { regimen: 'iva', tipo: 0.1 },
      pruebas: false,
      abreElCajon: false,
    });
    const textos = JSON.stringify(justificante);
    expect(textos).toContain('18,00');
    expect(textos).toContain('Descuento');
    expect(textos).toContain('-4,75');
    expect(textos).toContain('42,75 EUR');

    const ticket = elTicketDeLaCaja({
      lineas: CON_DESCUENTO.lineas,
      totalCentimos: CON_DESCUENTO.totalCentimos,
      impuesto: { regimen: 'iva', tipo: 0.1 },
      serie: 'T-IKA-C-2026-',
      numero: 7,
      fecha: '2026-11-29' as FechaOperativa,
    });
    expect(ticket?.documento.desglose.total).toBe(4275);
    expect(ticket?.lineas[0]).toMatchObject({ importe: 1620, sinDescuento: 1800 });
    const papel = JSON.stringify(
      elTicketDeLaCajaEnPapel({
        empresa: EMPRESA,
        ticket: ticket ?? (null as never),
        cuando: '29/11/2026 21:14',
        donde: 'Mesa 9',
        qr: 'https://www2.agenciatributaria.gob.es/es13/h/qr?x',
        pruebas: false,
        copia: false,
      }),
    );
    expect(papel).toContain('Descuento');
    expect(papel).toContain('-4,75');
  });

  it('el X y el Z dicen cuántos descuentos, cuánto y de quién', () => {
    const z = JSON.stringify(
      laCajaEnPapel({
        local: 'IKATZ',
        caja: 'Caja 1',
        que: 'Z',
        cuando: '29/11/2026 23:48',
        abrio: 'Marcos, 12:02',
        cerro: 'Marcos, 23:48',
        fondo: 15000,
        efectivo: 4275,
        tarjeta: 0,
        bizum: 0,
        cheque: 0,
        movimientos: [],
        deberiaHaber: 19275,
        contado: 19275,
        diferencia: 0,
        datafono: null,
        paraManana: 15000,
        tickets: 1,
        cajonSinVenta: 0,
        copia: false,
        descuentos: {
          cuantos: 1,
          centimos: 475,
          quien: [{ nombre: 'Saioa', cuantos: 1, centimos: 475 }],
        },
      }),
    );
    expect(z).toContain('Descuentos (1)');
    expect(z).toContain('Saioa (1)');
    expect(z).toContain('-4,75');
  });
});
