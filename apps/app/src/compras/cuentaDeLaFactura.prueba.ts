import { describe, expect, it } from 'vitest';
import type { AlbaranParaLaFactura, LineaDelAlbaran } from './contrato.ts';
import {
  alCorregir,
  alDecirCualEsElBueno,
  alDecirQueNoHaLlegado,
  alMarcar,
  comoSeMandaLaRevision,
  laCuenta,
  laRevisionDeEntrada,
  losQueNoCuadran,
  type DatosDeLaFactura,
} from './cuentaDeLaFactura.ts';

/** Las cuatro compras de la maqueta aprobada: Carnes Aranda, 820,30 €. */
const linea = (id: string, producto: string, importe: number | null): LineaDelAlbaran => ({
  id,
  productoId: `p-${id}`,
  producto,
  unidadDeUso: 'g',
  formato: null,
  pesoVariable: true,
  formatos: null,
  cantidad: 4000,
  pedida: null,
  incidencias: [],
  nota: null,
  lote: null,
  caducaEl: null,
  importeCentimos: importe,
  importeFacturadoCentimos: null,
});
const compra = (
  id: string,
  dia: string,
  lineas: readonly LineaDelAlbaran[],
  mas: Partial<AlbaranParaLaFactura> = {},
): AlbaranParaLaFactura => ({
  id,
  tipo: 'entrega',
  numero: id,
  fecha: `2026-12-${dia}`,
  conIncidencias: false,
  lineas,
  ...mas,
});
const COMPRAS = [
  compra('8790', '02', [linea('1', 'Entrecot', 19_860)]),
  compra('8796', '05', [linea('2', 'Pollo', 15_430)]),
  compra('8803', '09', [linea('3', 'Solomillo', 9920), linea('4', 'Costilla', 14_770)]),
  compra('8807', '12', [linea('5', 'Panceta', 22_050)]),
];
const datos = (base: number, mas: Partial<DatosDeLaFactura> = {}): DatosDeLaFactura => ({
  esAbono: false,
  numero: 'A-1182',
  fecha: '2026-12-15',
  venceEl: null,
  baseCentimos: base,
  totalCentimos: null,
  cargosCentimos: 0,
  ...mas,
});
const lista = (n: string, dia: string, importe: number) => ({
  numero: n,
  fecha: `2026-12-${dia}`,
  importeCentimos: importe,
});
const DEL_PAPEL = [
  lista('8790', '02', 19_860),
  lista('8796', '05', 15_430),
  lista('8803', '09', 24_690),
  lista('8807', '12', 22_050),
];
const NADA = { yaFacturados: [], cobraronDeMas: [] };

describe('Revisar una factura', () => {
  it('la que cuadra no pregunta nada', () => {
    const r = laRevisionDeEntrada(datos(82_030), DEL_PAPEL, [], COMPRAS, null);
    const c = laCuenta(datos(82_030), r, COMPRAS, NADA);
    expect(c.estado.como).toBe('cuadra');
    expect(c.cuantas).toBe(4);
    expect(c.compras.every((x) => x.noCuadra === null)).toBe(true);
    expect(c.faltan).toEqual([]);
  });

  it('señala el albarán que cobra de más, el primero, y su producto con lo que dice el papel', () => {
    const papel = DEL_PAPEL.map((a) =>
      a.numero === '8803' ? { ...a, importeCentimos: 25_930 } : a,
    );
    const lineas = [
      { albaran: '8803', texto: 'SOLOMILLO VACA', importeCentimos: 11_160 },
      { albaran: '8803', texto: 'COSTILLA', importeCentimos: 14_770 },
    ];
    let r = laRevisionDeEntrada(datos(83_270), papel, lineas, COMPRAS, null);
    let c = laCuenta(datos(83_270), r, COMPRAS, NADA);
    expect(c.estado.frase).toMatch(/^Te cobran 12,40\s€ de más$/);
    expect(c.compras[0]).toMatchObject({
      compra: { id: '8803' },
      noCuadra: { cobra: 25_930, registrado: 24_690 },
    });
    const suya = COMPRAS[2] as AlbaranParaLaFactura;
    expect(losQueNoCuadran(r, suya, lineas)).toEqual([{ id: '3', diceLaFactura: 11_160 }]);

    r = alDecirCualEsElBueno(r, suya, 'factura', lineas);
    c = laCuenta(datos(83_270), r, COMPRAS, NADA);
    expect(c.estado.como).toBe('cuadra');
    // Contestado, se sigue viendo: se puede cambiar de idea.
    expect(c.compras[0]?.noCuadra).not.toBeNull();
    expect(comoSeMandaLaRevision(r, COMPRAS).correcciones).toEqual([
      { linea_de_albaran_id: '3', importe_centimos: 11_160 },
    ]);

    r = alDecirCualEsElBueno(r, suya, 'mio', lineas);
    expect(laCuenta(datos(83_270), r, COMPRAS, NADA).estado.reclamaCentimos).toBe(1240);
    expect(comoSeMandaLaRevision(r, COMPRAS).correcciones).toEqual([]);
  });

  it('el albarán que falta: se registra, o no ha llegado y entonces se reclama', () => {
    const papel = [...DEL_PAPEL, lista('8809', '14', 9620)];
    let r = laRevisionDeEntrada(datos(91_650), papel, [], COMPRAS, null);
    expect(laCuenta(datos(91_650), r, COMPRAS, NADA).estado.frase).toBe(
      'Falta un albarán: el 8809',
    );
    r = alDecirQueNoHaLlegado(r, '8809');
    expect(laCuenta(datos(91_650), r, COMPRAS, NADA).estado.reclamaCentimos).toBe(9620);
    // Ya cobrado en otra factura: lo mismo, sin preguntar.
    const otra = { ...NADA, yaFacturados: [{ numero: '08809', factura: 'A-1100' }] };
    r = laRevisionDeEntrada(datos(91_650), papel, [], COMPRAS, null);
    const c = laCuenta(datos(91_650), r, COMPRAS, otra);
    expect(c.faltan[0]?.enLaFactura).toBe('A-1100');
    expect(c.estado.reclamaCentimos).toBe(9620);
  });

  it('una compra sin número que se marca a mano es el albarán que faltaba', () => {
    const papel = [...DEL_PAPEL, lista('8809', '14', 9620)];
    const sueltas = [
      ...COMPRAS,
      compra('x', '13', [linea('9', 'Morcilla', 9000)], { numero: null }),
      compra('y', '13', [linea('10', 'Rabo', 7000)], { numero: null }),
    ];
    let r = laRevisionDeEntrada(datos(91_650), papel, [], sueltas, null);
    r = alMarcar(r, sueltas[4] as AlbaranParaLaFactura, false);
    const c = laCuenta(datos(91_650), r, sueltas, NADA);
    expect(c.faltan).toEqual([]);
    expect(c.compras[0]?.noCuadra).toEqual({ cobra: 9620, registrado: 9000 });
    // Al desmarcarla no se queda con sus correcciones.
    r = alCorregir(r, '9', 9620);
    r = alMarcar(r, sueltas[4] as AlbaranParaLaFactura, false);
    expect(r.correcciones.size).toBe(0);
  });

  it('desde una compra, esa viene marcada; y si el papel es justo de ella, solo ella', () => {
    const r = laRevisionDeEntrada(datos(15_430), [], [], COMPRAS, '8796');
    expect([...r.marcadas]).toEqual(['8796']);
    const s = laRevisionDeEntrada(datos(500), [], [], COMPRAS, '8796');
    expect(s.marcadas.has('8796')).toBe(true);
  });

  it('sin detalle y con una sola compra, lo que cobra es de ella', () => {
    const una = [COMPRAS[1] as AlbaranParaLaFactura];
    const r = laRevisionDeEntrada(datos(16_430, { cargosCentimos: 600 }), [], [], una, null);
    const c = laCuenta(datos(16_430, { cargosCentimos: 600 }), r, una, NADA);
    // Los portes están explicados: solo se pregunta por lo demás.
    expect(c.compras[0]?.noCuadra).toEqual({ cobra: 15_830, registrado: 15_430 });
  });

  it('lo que entró sin precio lo pone la factura', () => {
    const sin = [compra('77', '10', [linea('1', 'Pan', null), linea('2', 'Leche', 300)])];
    const lineas = [
      { albaran: '', texto: 'PAN', importeCentimos: 250 },
      { albaran: '', texto: 'LECHE', importeCentimos: 300 },
    ];
    let r = laRevisionDeEntrada(datos(550), [], lineas, sin, null);
    expect(laCuenta(datos(550), r, sin, NADA).estado.como).toBe('cuadra');
    r = alCorregir(r, '1', null);
    const c = laCuenta(datos(550), r, sin, NADA);
    expect(c.estado.frase).toBe('Falta el precio de 1 producto');
    expect(c.compras[0]).toMatchObject({ sinPrecio: 1, noCuadra: null });
  });

  it('un abono cuenta las devoluciones, o cierra la factura que cobró de más', () => {
    const devuelta = compra('D1', '16', [linea('7', 'Pollo', 3650)], { tipo: 'devolucion' });
    const abono = datos(3650, { esAbono: true, numero: 'AB-1', fecha: '2026-12-18' });
    const r = laRevisionDeEntrada(abono, [], [], [...COMPRAS, devuelta], null);
    expect([...r.marcadas]).toEqual(['D1']);
    expect(laCuenta(abono, r, [...COMPRAS, devuelta], NADA).estado.como).toBe('cuadra');

    const deMas = {
      ...NADA,
      cobraronDeMas: [{ id: 'f1', numero: 'A-1182', fecha: '2026-12-15', deMasCentimos: 1240 }],
    };
    const suyo = datos(1240, { esAbono: true, numero: 'AB-2' });
    const s = laRevisionDeEntrada(suyo, [], [], COMPRAS, null, deMas.cobraronDeMas);
    expect(s.arreglaA).toBe('f1');
    expect(s.marcadas.size).toBe(0);
    expect(laCuenta(suyo, s, COMPRAS, deMas).estado.como).toBe('cuadra');
  });
});
