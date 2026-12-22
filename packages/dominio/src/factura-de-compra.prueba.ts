import { describe, expect, it } from 'vitest';
import { conciliar } from './compras.ts';
import {
  comoVaLaFactura,
  hastaCuandoSeGuardaLaFactura,
  lineasQueNoCuadran,
  numeroDelPapel,
  queComprasCubre,
  revisarLaFactura,
  textoParaReclamar,
  type CompraParaUnir,
  type FacturaCopiada,
} from './factura-de-compra.ts';

const HOY = '2026-12-22';

const COPIADA: FacturaCopiada = {
  tipo: 'factura',
  numero: 'A-1182',
  fecha: '15/12/2026',
  vence: '14/01/2027',
  albaranes: [
    { numero: '8790', fecha: '02/12/2026', importe: '198,60' },
    { numero: '8803', fecha: '09/12/2026', importe: '259,30' },
  ],
  lineas: [
    { albaran: '8790', texto: 'ENTRECOT', importe: '198,60' },
    { albaran: '8803', texto: 'SOLOMILLO', importe: '111,60' },
    { albaran: '8803', texto: 'POLLO', importe: '147,70' },
  ],
  cargos: [],
  ivas: [{ base: '457,90', cuota: '45,79' }],
  base: '457,90',
  total: '503,69',
};

describe('la factura copiada, comprobada', () => {
  it('en céntimos, con la base que suma con su IVA', () => {
    const f = revisarLaFactura(COPIADA, HOY);
    expect(f).toMatchObject({
      esAbono: false,
      numero: 'A-1182',
      fecha: '2026-12-15',
      venceEl: '2027-01-14',
      baseCentimos: 45_790,
      totalCentimos: 50_369,
      faltan: [],
      suma: true,
    });
    expect(f.albaranes.map((a) => a.importeCentimos)).toEqual([19_860, 25_930]);
  });

  it('una base mal leída no se da por buena: manda la que suma', () => {
    const f = revisarLaFactura({ ...COPIADA, base: '475,90' }, HOY);
    expect(f.baseCentimos).toBe(45_790);
    expect(f.suma).toBe(true);
    const mal = revisarLaFactura(
      { ...COPIADA, base: '475,90', ivas: [{ base: '475,90', cuota: '45,79' }] },
      HOY,
    );
    expect(mal.suma).toBe(false);
  });

  it('lo que cobra por albarán, solo si suma la base: con IVA no se compara', () => {
    const f = revisarLaFactura(
      {
        ...COPIADA,
        lineas: [],
        albaranes: [
          { numero: '8790', fecha: '02/12/2026', importe: '218,46' },
          { numero: '8803', fecha: '09/12/2026', importe: '285,23' },
        ],
      },
      HOY,
    );
    expect(f.albaranes.map((a) => a.importeCentimos)).toEqual([null, null]);
  });

  it('si el papel no pone lo de cada albarán, sale de sus líneas', () => {
    const f = revisarLaFactura(
      { ...COPIADA, albaranes: COPIADA.albaranes.map((a) => ({ ...a, importe: '' })) },
      HOY,
    );
    expect(f.albaranes.map((a) => a.importeCentimos)).toEqual([19_860, 25_930]);
  });

  it('un abono en negativo es un abono, y se guarda en positivo', () => {
    const f = revisarLaFactura(
      {
        ...COPIADA,
        tipo: 'factura',
        albaranes: [],
        lineas: [],
        ivas: [{ base: '-12,40', cuota: '-1,24' }],
        base: '-12,40',
        total: '-13,64',
      },
      HOY,
    );
    expect(f).toMatchObject({ esAbono: true, baseCentimos: 1240, totalCentimos: 1364, suma: true });
  });

  it('dice lo que falta, y una fecha que no ha llegado no vale', () => {
    const f = revisarLaFactura(
      { ...COPIADA, numero: ' ', fecha: '15/12/2027', ivas: [], base: '' },
      HOY,
    );
    expect(f.faltan).toEqual(['numero', 'fecha', 'base']);
  });

  it('los portes van aparte, y si ya van entre las líneas no se cuentan dos veces', () => {
    const conPortes = {
      ...COPIADA,
      cargos: [{ texto: 'PORTES', importe: '6,00' }],
      ivas: [{ base: '463,90', cuota: '46,39' }],
      base: '463,90',
      total: '510,29',
    };
    const f = revisarLaFactura(conPortes, HOY);
    expect(f.cargos).toEqual([{ texto: 'PORTES', importeCentimos: 600 }]);
    expect(f.albaranes.map((a) => a.importeCentimos)).toEqual([19_860, 25_930]);
    const dentro = revisarLaFactura(
      {
        ...conPortes,
        lineas: [...COPIADA.lineas, { albaran: '', texto: 'PORTES', importe: '6,00' }],
      },
      HOY,
    );
    expect(dentro.cargos).toEqual([]);
  });
});

describe('qué compras cubre', () => {
  const compra = (
    id: string,
    numero: string | null,
    fecha: string,
    sumaCentimos: number,
    tipo: 'entrega' | 'devolucion' = 'entrega',
  ): CompraParaUnir => ({ id, numero, fecha, sumaCentimos, tipo });
  const papel = {
    esAbono: false,
    numero: 'A-1182',
    fecha: '2026-12-15',
    baseCentimos: 50_000,
    cargosCentimos: 0,
    albaranes: [] as { numero: string; fecha: string | null; importeCentimos: number | null }[],
  };

  it('por el número, aunque se escriba de otra forma', () => {
    expect(numeroDelPapel('AL-26/008790')).toBe('AL26008790');
    const r = queComprasCubre(
      {
        ...papel,
        albaranes: [
          { numero: 'AL-26/008790', fecha: '2026-12-02', importeCentimos: null },
          { numero: '8803', fecha: '2026-12-09', importeCentimos: null },
          { numero: '8809', fecha: '2026-12-14', importeCentimos: 9620 },
        ],
      },
      [
        compra('a', '8790', '2026-12-02', 100),
        compra('b', '08803', '2026-12-09', 100),
        compra('c', '9999', '2026-12-10', 100),
      ],
    );
    expect(r.marcadas).toEqual(['a', 'b']);
    expect(r.delPapel.map((a) => a.compraId)).toEqual(['a', 'b', null]);
  });

  it('una sin número, por su día; y si pueden ser dos, no se elige', () => {
    const lista = [{ numero: '77', fecha: '2026-12-02', importeCentimos: null }];
    const una = queComprasCubre({ ...papel, albaranes: lista }, [
      compra('a', null, '2026-12-02', 100),
    ]);
    expect(una.marcadas).toEqual(['a']);
    const dos = queComprasCubre({ ...papel, albaranes: lista }, [
      compra('a', null, '2026-12-02', 100),
      compra('b', null, '2026-12-02', 200),
    ]);
    expect(dos.marcadas).toEqual([]);
  });

  it('sin lista: la que suma igual, las del mes, o todas hasta su fecha', () => {
    const compras = [
      compra('nov', '1', '2026-11-20', 30_000),
      compra('d1', '2', '2026-12-02', 20_000),
      compra('d2', '3', '2026-12-09', 30_010),
      compra('tarde', '4', '2026-12-20', 50_000),
    ];
    expect(queComprasCubre({ ...papel, baseCentimos: 20_003 }, compras).marcadas).toEqual(['d1']);
    expect(queComprasCubre({ ...papel, baseCentimos: 50_010 }, compras).marcadas).toEqual([
      'd1',
      'd2',
    ]);
    expect(queComprasCubre({ ...papel, baseCentimos: 90_000 }, compras).marcadas).toEqual([
      'nov',
      'd1',
      'd2',
    ]);
  });

  it('un abono, con lo devuelto; y los portes no estorban', () => {
    const compras = [
      compra('e', '1', '2026-12-02', 50_000),
      compra('d', null, '2026-12-03', 3650, 'devolucion'),
    ];
    expect(
      queComprasCubre({ ...papel, esAbono: true, baseCentimos: 3650 }, compras).marcadas,
    ).toEqual(['d']);
    expect(
      queComprasCubre({ ...papel, baseCentimos: 50_600, cargosCentimos: 600 }, compras).marcadas,
    ).toEqual(['e']);
  });
});

describe('qué producto no cuadra', () => {
  const registradas = [
    { id: '1', producto: 'Solomillo', importeCentimos: 9920 },
    { id: '2', producto: 'Pollo', importeCentimos: 14_770 },
  ];

  it('el único que sobra a cada lado, aunque el nombre no se parezca', () => {
    expect(
      lineasQueNoCuadran(registradas, [
        { albaran: '', texto: 'SOLOM. TERNERA', importeCentimos: 11_160 },
        { albaran: '', texto: 'POLLO CAMPERO', importeCentimos: 14_770 },
      ]),
    ).toEqual([{ id: '1', diceLaFactura: 11_160 }]);
  });

  it('con varios, por el nombre; y sin líneas en el papel, todos', () => {
    expect(
      lineasQueNoCuadran(registradas, [
        { albaran: '', texto: 'POLLO', importeCentimos: 15_000 },
        { albaran: '', texto: 'SOLOMILLO', importeCentimos: 11_160 },
      ]),
    ).toEqual([
      { id: '1', diceLaFactura: 11_160 },
      { id: '2', diceLaFactura: 15_000 },
    ]);
    expect(lineasQueNoCuadran(registradas, []).map((l) => l.diceLaFactura)).toEqual([null, null]);
  });
});

describe('cómo está una factura', () => {
  const f = { esAbono: false, diferenciaCentimos: 0, faltan: [] as string[] };

  it('hasta 5 céntimos cuadra, también en la cuenta que se guarda', () => {
    expect(comoVaLaFactura({ ...f, diferenciaCentimos: 5 }).frase).toBe('Cuadra');
    expect(comoVaLaFactura({ ...f, diferenciaCentimos: -5 }).como).toBe('cuadra');
    expect(comoVaLaFactura({ ...f, diferenciaCentimos: 6 }).frase).toBe('Te cobran 0,06 € de más');
    const albaran = {
      tipo: 'entrega' as const,
      lineas: [{ importeCentimos: 1000, importeFacturadoCentimos: null }],
    };
    expect(conciliar('factura', 1005, [albaran]).estado).toBe('conciliada');
    expect(conciliar('factura', 1006, [albaran]).estado).toBe('con_diferencia');
    // Los portes están explicados: no es que cobren de más.
    expect(conciliar('factura', 1600, [albaran], 600).estado).toBe('conciliada');
    // Un abono que devuelve justo lo que otra cobró de más, sin ninguna devolución.
    expect(conciliar('abono', 1240, [], 1240).estado).toBe('conciliada');
  });

  it('lo que se dice primero es lo que hay que hacer', () => {
    expect(comoVaLaFactura({ ...f, diferenciaCentimos: 9620, faltan: ['8809'] })).toMatchObject({
      como: 'falta_albaran',
      frase: 'Falta un albarán: el 8809',
      reclamaCentimos: 0,
    });
    expect(comoVaLaFactura({ ...f, diferenciaCentimos: null }).como).toBe('sin_compras');
    expect(comoVaLaFactura({ ...f, diferenciaCentimos: 500, sinPrecio: 1 }).como).toBe(
      'sin_precio',
    );
    expect(comoVaLaFactura({ ...f, diferenciaCentimos: 860, resuelta: true }).frase).toBe(
      'Resuelta',
    );
  });

  it('se reclama lo que falta en el local: de más en una factura, de menos en un abono', () => {
    expect(comoVaLaFactura({ ...f, diferenciaCentimos: 1240 }).reclamaCentimos).toBe(1240);
    expect(comoVaLaFactura({ ...f, diferenciaCentimos: -1240 }).reclamaCentimos).toBe(0);
    const abono = comoVaLaFactura({ ...f, esAbono: true, diferenciaCentimos: -300 });
    expect(abono).toMatchObject({ frase: 'Te abonan 3,00 € de menos', reclamaCentimos: 300 });
  });
});

describe('el mensaje para reclamar', () => {
  const r = {
    esAbono: false,
    proveedor: 'Carnes Aranda',
    contacto: null,
    local: 'IKATZ',
    numero: 'A-1182',
    fecha: '2026-12-15',
    baseCentimos: 83_270,
    cargosCentimos: 0,
    sumaCentimos: 82_030,
    reclamaCentimos: 1240,
    albaranes: [],
  };

  it('dice el albarán, lo que cobra y lo que llegó', () => {
    expect(
      textoParaReclamar({
        ...r,
        albaranes: [
          {
            numero: '8803',
            importeCentimos: 25_930,
            como: 'cobra_mas',
            registradoCentimos: 24_690,
          },
        ],
      }),
    ).toBe(
      [
        'Hola, Carnes Aranda:',
        '',
        'La factura A-1182, del 15 de diciembre, cobra 259,30 € por el albarán 8803, y lo que nos llegó suma 246,90 €: son 12,40 € de más, sin IVA.',
        '',
        '¿Nos podéis hacer un abono? Gracias.',
        '',
        'IKATZ',
      ].join('\n'),
    );
  });

  it('una entrega que no ha llegado, y una cobrada dos veces', () => {
    const texto = textoParaReclamar({
      ...r,
      contacto: 'Juan',
      albaranes: [
        { numero: '8809', importeCentimos: 9620, como: 'no_ha_llegado' },
        { numero: '8790', importeCentimos: null, como: 'en_otra', enLaFactura: 'A-1100' },
      ],
    });
    expect(texto).toContain('Hola, Juan:');
    expect(texto).toContain('tiene 2 cosas que no nos cuadran:');
    expect(texto).toContain(
      '· Cobra el albarán 8809, de 96,20 €, y esa entrega no nos ha llegado.',
    );
    expect(texto).toContain('· Cobra el albarán 8790 y ya estaba en la factura A-1100.');
  });

  it('sin saber qué albarán es, por el total', () => {
    expect(textoParaReclamar(r)).toContain(
      'cobra 832,70 €, y lo que nos llegó suma 820,30 €: son 12,40 € de más, sin IVA.',
    );
  });
});

it('el papel se guarda 6 años contados desde que acaba el de la factura', () => {
  expect(hastaCuandoSeGuardaLaFactura('2026-12-15')).toBe('2033-01-01');
});
