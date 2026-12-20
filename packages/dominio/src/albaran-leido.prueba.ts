import { describe, expect, it } from 'vitest';
import {
  revisarLoLeido,
  type LineaCopiada,
  type LoQueHaceFalta,
  type PapelCopiado,
  type ProductoParaLeer,
} from './albaran-leido.ts';
import { laFechaDe, losNumerosDe } from './albaran-numeros.ts';
import { cuantoTrae, loQueTraeElTexto } from './albaran-unidades.ts';

/**
 * La red que hay debajo de la IA (0199, apartado 18): **un error suyo no llega callado al
 * almacén**. Aquí se le meten los errores a mano, uno por uno, y cada uno tiene que salir con
 * su duda. No gasta nada.
 */

const producto = (
  nombre: string,
  formato: string | null,
  factor: number,
  unidadDeUso: string,
  precioCentimos: number | null,
  mas: Partial<ProductoParaLeer> = {},
): ProductoParaLeer => ({
  id: nombre,
  nombre,
  formato,
  factor,
  unidadDeUso,
  pesoVariable: false,
  precioCentimos,
  ivaDeCompra: 0.1,
  esDelProveedor: true,
  loMasQueLlega: null,
  pedida: null,
  ...mas,
});

const CERVEZA = producto('Cerveza especial', 'Caja 24', 24, 'ud', 1850, { ivaDeCompra: 0.21 });
const TOMATE = producto('Tomate pera', 'Caja 6 kg', 6, 'kg', 960);
const LUBINA = producto('Lubina', null, 1, 'kg', 1390, { pesoVariable: true });
const VINO = producto('Vino tinto crianza', 'Caja 6', 6, 'ud', 3300, { ivaDeCompra: 0.21 });
const ACEITE = producto('Aceite de oliva', 'Garrafa 5 l', 5, 'l', 3150);
const TODOS = [CERVEZA, TOMATE, LUBINA, VINO, ACEITE];

const linea = (mas: Partial<LineaCopiada>): LineaCopiada => ({
  pagina: 1,
  texto: '',
  producto: '',
  cantidad: '',
  unidad: '',
  bultos: '',
  precio: '',
  descuento: '',
  importe: '',
  iva: '',
  lote: '',
  caduca: '',
  se_lee: true,
  ...mas,
});

const CERVEZAS = linea({
  texto: 'CERVEZA ESPECIAL 24X33CL',
  cantidad: '8',
  unidad: 'CJ',
  precio: '18,50',
  importe: '148,00',
});
const TOMATES = linea({
  texto: 'TOMATE PERA',
  cantidad: '12,5',
  unidad: 'KG',
  precio: '1,60',
  importe: '20,00',
});

/** Un papel con esas líneas, que suma lo que tiene que sumar si no se dice otra cosa. */
const papel = (lineas: LineaCopiada[], mas: Partial<PapelCopiado> = {}): PapelCopiado => {
  const base = lineas.reduce((a, l) => a + (losNumerosDe(l.importe)[0] ?? 0), 0).toFixed(2);
  return {
    tipo: 'albaran',
    numero: '41',
    fecha: '20/12/2026',
    proveedor: '',
    hojas: '',
    precios_con_iva: 'no_lo_dice',
    lineas,
    cargos: [],
    ivas: [{ tipo: '10', base, cuota: '' }],
    suma_del_papel: '',
    ...mas,
  };
};

const revisar = (p: PapelCopiado, con: Partial<LoQueHaceFalta> = {}) =>
  revisarLoLeido(p, { productos: TODOS, aprendido: [], fotos: 1, hoy: '2026-12-20', ...con });
const unica = (
  l: LineaCopiada,
  con: Partial<LoQueHaceFalta> = {},
  mas: Partial<PapelCopiado> = {},
) => {
  const sale = revisar(papel([l], mas), con).lineas[0];
  if (sale === undefined) throw new Error('No ha salido la línea');
  return sale;
};

describe('lo que está bien entra sin preguntar nada', () => {
  it('cajas y kilos, a como se guarda cada uno, con lo que se paga de verdad', () => {
    const r = revisar(papel([CERVEZAS, TOMATES]));
    expect(r.suma).toBe('cuadra');
    expect(r.dudas).toEqual([]);
    expect(r.lineas.map((l) => l.dudas)).toEqual([[], []]);
    expect(r.lineas[0]).toMatchObject({ formatos: 8, cantidadDeUso: 192, importeCentimos: 14800 });
    // 12,5 kg son dos cajas y pico: no se redondea a dos.
    expect(r.lineas[1]).toMatchObject({ formatos: 2.0833, cantidadDeUso: 12.5 });
  });

  it('un tique lleva el IVA dentro: entra sin él', () => {
    const l = unica(
      linea({
        texto: 'TOMATE PERA',
        cantidad: '6',
        unidad: 'KG',
        precio: '1,76',
        importe: '10,56',
      }),
      {},
      {
        tipo: 'tique',
        ivas: [{ tipo: '10', base: '9,60', cuota: '0,96' }],
        suma_del_papel: '10,56',
      },
    );
    expect(l).toMatchObject({ importeCentimos: 960, dudas: [] });
  });

  it('los descuentos encadenados, y un precio con tres decimales', () => {
    expect(
      unica({ ...CERVEZAS, cantidad: '5', descuento: '10+5', importe: '79,09' }).dudas,
    ).toEqual([]);
    expect(
      unica(
        linea({
          texto: 'CERVEZA ESPECIAL',
          cantidad: '24',
          unidad: 'UD',
          precio: '0,769',
          importe: '18,46',
        }),
      ),
    ).toMatchObject({ dudas: [], formatos: 1 });
  });
});

describe('un error de la IA, con la línea que lo enseña', () => {
  it.each<[string, Partial<LineaCopiada>, string]>([
    ['una cantidad mal leída', { cantidad: '3' }, 'cuenta'],
    ['un precio mal leído', { precio: '13,50' }, 'cuenta'],
    ['un importe mal leído', { importe: '143,00' }, 'cuenta'],
    ['una cantidad que no ha visto', { cantidad: '' }, 'no_se_lee'],
    ['ella misma dice que no se lee', { se_lee: false }, 'no_se_lee'],
    ['le falta el precio para comprobar', { precio: '' }, 'sin_comprobar'],
    ['la coma, de sitio', { precio: '1,850', importe: '14,80' }, 'precio_raro'],
    ['una unidad que no es la tuya', { unidad: 'SC', texto: 'CERVEZA ESPECIAL' }, 'unidad'],
    ['una fecha que ya pasó', { caduca: '20/12/25' }, 'caducidad'],
    ['una devolución', { cantidad: '-8', importe: '-148,00' }, 'devolucion'],
    ['sin cargo', { precio: '0,00', importe: '0,00' }, 'sin_cargo'],
  ])('%s', (_, cambio, duda) => {
    expect(unica({ ...CERVEZAS, ...cambio }).dudas).toContain(duda);
  });

  it('nunca pone un 1: sin cantidad, no hay cantidad', () => {
    const l = unica({ ...CERVEZAS, cantidad: '', importe: '', precio: '' });
    expect(l).toMatchObject({ formatos: null, cantidadDeUso: null });
  });

  it('las cifras, bajadas una fila: el precio del aceite no es el de la lubina', () => {
    // Pasó midiendo: en un papel torcido copió las cifras de la línea de al lado.
    const r = revisar(
      papel([
        linea({
          texto: 'ACEITE DE OLIVA 5L',
          cantidad: '10,240',
          unidad: 'KG',
          precio: '15,20',
          importe: '155,65',
        }),
        linea({ texto: 'LUBINA', cantidad: '4', unidad: 'UD', precio: '32,00', importe: '128,00' }),
      ]),
    );
    expect(r.lineas.every((l) => l.dudas.length > 0)).toBe(true);
  });
});

describe('el papel entero', () => {
  it('si se salta una línea, no suma: lo dice y dice cuánto falta', () => {
    const r = revisar(
      papel([CERVEZAS], { ivas: [{ tipo: '10', base: '168,00', cuota: '16,80' }] }),
    );
    expect(r).toMatchObject({ suma: 'no_cuadra', diferenciaCentimos: 2000 });
    expect(r.dudas).toContain('suma');
  });

  it('los portes y los envases cuentan en la suma, y no son género', () => {
    const r = revisar(
      papel([CERVEZAS], {
        cargos: [
          { texto: 'PORTES', importe: '9,00' },
          { texto: 'ENVASES', importe: '-12,60' },
        ],
        ivas: [{ tipo: '21', base: '144,40', cuota: '30,32' }],
      }),
    );
    expect(r.suma).toBe('cuadra');
    expect(r.lineas).toHaveLength(1);
  });

  it('sin total no dice que cuadra, y sin importes tampoco', () => {
    expect(revisar(papel([CERVEZAS], { ivas: [] })).dudas).toContain('sin_total');
    const sin = revisar(papel([{ ...CERVEZAS, precio: '', importe: '' }], { ivas: [] }));
    expect(sin.dudas).toEqual(['sin_importes']);
    expect(sin.suma).toBe('sin_total');
  });

  it('dice «hoja 1 de 3» y hay una foto', () => {
    expect(revisar(papel([CERVEZAS], { hojas: '3' })).dudas).toContain('faltan_hojas');
    expect(revisar(papel([CERVEZAS], { hojas: '3' }), { fotos: 3 }).dudas).toEqual([]);
  });

  it('dos fotos que se pisan: la línea repetida se pregunta, y las demás no', () => {
    const r = revisar(
      papel([CERVEZAS, TOMATES, { ...TOMATES, pagina: 2 }], {
        ivas: [{ tipo: '10', base: '168,00', cuota: '16,80' }],
      }),
      { fotos: 2 },
    );
    expect(r.suma).toBe('cuadra');
    expect(r.lineas.map((l) => l.dudas)).toEqual([[], [], ['repetida']]);
  });

  it('dos líneas iguales de verdad no son una repetida: la suma las cuenta', () => {
    const r = revisar(papel([TOMATES, TOMATES]));
    expect(r.lineas.flatMap((l) => l.dudas)).toEqual([]);
  });

  it('las filas vacías que a veces rellena no son líneas', () => {
    expect(revisar(papel([CERVEZAS, linea({})])).lineas).toHaveLength(1);
  });
});

describe('qué producto es', () => {
  it.each([
    ['ACEITE DE ORUJO 5L', 'Aceite de oliva'],
    ['TOMATE FRITO', 'Tomate pera'],
  ])('«%s» no es %s', (texto, nombre) => {
    const l = unica({ ...CERVEZAS, texto, producto: nombre, unidad: 'UD' });
    expect(l.dudas).toContain('producto');
  });

  it('si no es ninguno de los tuyos, no se inventa', () => {
    expect(unica({ ...CERVEZAS, texto: 'GUANTE NITRILO' }).productoId).toBeNull();
  });

  it('dos que encajan igual: se pregunta', () => {
    const otro = producto('Tomate rama', 'Caja 5 kg', 5, 'kg', 1050);
    const l = unica({ ...TOMATES, texto: 'TOMATE' }, { productos: [TOMATE, otro] });
    expect(l.dudas).toContain('producto');
  });

  it('lo que ya contestó una persona no se vuelve a preguntar', () => {
    const rara = linea({
      texto: 'CERV. TERCIO RET.',
      cantidad: '2',
      unidad: 'CJ',
      precio: '18,50',
      importe: '37,00',
    });
    const aprendido = [
      { texto: 'cerv tercio ret', unidad: 'cj', productoId: CERVEZA.id, porUnidad: 24 },
    ];
    expect(unica(rara).productoId).toBeNull();
    expect(unica(rara, { aprendido })).toMatchObject({
      dudas: [],
      productoId: CERVEZA.id,
      formatos: 2,
    });
  });
});

describe('cuánto trae', () => {
  const doce = linea({ texto: 'VINO TINTO CRIANZA', cantidad: '12', unidad: 'UD' });

  it('«12 UD» de una caja de 6: lo dice el precio', () => {
    expect(unica({ ...doce, precio: '5,60', importe: '67,20' })).toMatchObject({
      formatos: 2,
      dudas: [],
    });
    expect(unica({ ...doce, precio: '33,50', importe: '402,00' })).toMatchObject({
      formatos: 12,
      dudas: [],
    });
  });

  it('y si no se sabe el precio, se pregunta', () => {
    const l = unica(
      { ...doce, precio: '5,60', importe: '67,20' },
      { productos: [{ ...VINO, precioCentimos: null }] },
    );
    expect(l.dudas).toContain('unidad');
    expect(l).toMatchObject({ formatos: null, puedeTraer: [1, 6] });
  });

  it('tres veces más de lo que ha llegado nunca, se pregunta; si se ha pedido, no', () => {
    const mucho = { ...CERVEZAS, cantidad: '80', importe: '1.480,00' };
    const conHistoria = { ...CERVEZA, loMasQueLlega: 240 };
    expect(unica(mucho, { productos: [conHistoria] }).dudas).toEqual(['cantidad_rara']);
    expect(unica(mucho, { productos: [{ ...conHistoria, pedida: 80 }] }).dudas).toEqual([]);
  });

  it.each<[string, string, number | null]>([
    ['CERVEZA 24X33CL', 'ud', 24],
    ['HUEVOS C/180', 'ud', 180],
    ['SERVILLETA 30X30 C/40', 'ud', 40],
    ['SERVILLETA 30X30', 'ud', null],
    ['GARRAFA 5L', 'l', 5],
    ['AGUA 6X1,5L', 'l', 9],
    ['BOLSA 500 GR', 'kg', 0.5],
    ['BOLSA 1KG', 'ml', null],
  ])('«%s», en %s', (texto, unidad, trae) => {
    expect(loQueTraeElTexto(texto, unidad)).toBe(trae);
  });

  it('«ML» de una malla no son mililitros', () => {
    const cebolla = producto('Cebolla', 'Malla 5 kg', 5, 'kg', 460);
    expect(
      cuantoTrae({ texto: 'CEBOLLA MALLA 5KG', unidad: 'ML', bultos: '' }, cebolla, 4, 465)
        .porUnidad,
    ).toBe(5);
    expect(
      cuantoTrae({ texto: 'CEBOLLA', unidad: 'ML', bultos: '' }, cebolla, 4, 465).porUnidad,
    ).toBeNull();
  });

  it('lo que va a peso y el papel cuenta en piezas, lo dice la báscula', () => {
    expect(cuantoTrae({ texto: 'LUBINA', unidad: 'UD', bultos: '' }, LUBINA, 3, 900)).toEqual({
      porUnidad: null,
      puedeTraer: [],
    });
  });
});

describe('las cifras, como se escriben', () => {
  it.each<[string, readonly number[]]>([
    ['1.250', [1250, 1.25]],
    ['1.250,50', [1250.5]],
    ['1,250.50', [1250.5]],
    ['0.905', [0.905]],
    ['12,00 €', [12]],
    ['-6,50', [-6.5]],
    ['6,50-', [-6.5]],
    ['', []],
    ['s/c', []],
  ])('«%s»', (escrito, numeros) => {
    expect(losNumerosDe(escrito)).toEqual(numeros);
  });

  it('«1.250 Kg» a 14.60 son 1,25 kg: lo decide la cuenta, no un supuesto', () => {
    const l = unica(
      linea({
        texto: 'LUBINA',
        cantidad: '1.250',
        unidad: 'Kg',
        precio: '14.60',
        importe: '18.25',
      }),
    );
    expect(l).toMatchObject({ cantidadDeUso: 1.25, dudas: [] });
    // Y sin cuenta que lo aclare, no se elige.
    expect(
      unica(linea({ texto: 'LUBINA', cantidad: '1.250', unidad: 'Kg' })).cantidadDeUso,
    ).toBeNull();
  });

  it.each<[string, string | null]>([
    ['02/11/26', '2026-11-02'],
    ['2-11-2026', '2026-11-02'],
    ['2026-11-02', '2026-11-02'],
    ['11/2026', '2026-11-30'],
    ['31/02/2026', null],
    ['mañana', null],
  ])('la fecha «%s»', (escrita, fecha) => {
    expect(laFechaDe(escrita)).toBe(fecha);
  });
});
