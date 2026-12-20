import { comoEsElNif, type ProductoParaLeer } from '../../packages/dominio/src/index.ts';

/**
 * La tanda con la que se mide lo que acierta la IA al leer (0199, apartado 18). **Todo
 * inventado**: ni un proveedor, ni un número ni un precio son de nadie. El repositorio es
 * público.
 *
 * Cada papel dice lo que pone **y lo que tiene que entrar en el almacén**. Los hay torcidos,
 * oscuros, arrugados, borrosos, girados, sin importes, con hojas que faltan y con errores del
 * propio proveedor: lo que llega a un bar.
 */

const p = (
  nombre: string,
  formato: string | null,
  factor: number,
  unidadDeUso: string,
  precio: number | null,
  iva: number,
  mas: Partial<ProductoParaLeer> = {},
): ProductoParaLeer => ({
  id: nombre,
  nombre,
  formato,
  factor,
  unidadDeUso,
  pesoVariable: false,
  precioCentimos: precio === null ? null : Number((precio * 100).toFixed(0)),
  ivaDeCompra: iva,
  esDelProveedor: true,
  loMasQueLlega: null,
  pedida: null,
  ...mas,
});

/** El almacén del bar inventado. */
export const ALMACEN: readonly ProductoParaLeer[] = [
  p('Cerveza especial', 'Caja 24', 24, 'ud', 18.5, 0.21),
  p('Cerveza sin alcohol', 'Caja 24', 24, 'ud', 17.2, 0.21),
  p('Agua mineral', 'Caja 24', 24, 'ud', 6.1, 0.1),
  p('Refresco de cola', 'Caja 24', 24, 'ud', 14.4, 0.21),
  p('Tónica', 'Caja 24', 24, 'ud', 15.1, 0.21),
  p('Vino tinto crianza', 'Caja 6', 6, 'ud', 33, 0.21),
  p('Vino blanco verdejo', 'Caja 6', 6, 'ud', 25.8, 0.21),
  p('Lubina', null, 1, 'kg', 13.9, 0.1, { pesoVariable: true }),
  p('Calamar', null, 1, 'kg', 9.2, 0.1, { pesoVariable: true }),
  p('Gambón', 'Caja 2 kg', 2, 'kg', 31, 0.1),
  p('Mejillón', 'Malla', 2, 'kg', 7.1, 0.1),
  p('Merluza', null, 1, 'kg', 11.5, 0.1, { pesoVariable: true }),
  p('Solomillo de cerdo', null, 1, 'kg', 6.9, 0.1, { pesoVariable: true }),
  p('Secreto ibérico', null, 1, 'kg', 14.2, 0.1, { pesoVariable: true }),
  p('Carne picada mixta', null, 1, 'kg', 6.4, 0.1),
  p('Pechuga de pollo', null, 1, 'kg', 5.8, 0.1),
  p('Chorizo fresco', null, 1, 'kg', 7.3, 0.1),
  p('Tomate pera', 'Caja 6 kg', 6, 'kg', 9.6, 0.04),
  p('Tomate rama', 'Caja 5 kg', 5, 'kg', 10.5, 0.04),
  p('Lechuga', 'Unidad', 1, 'ud', 0.85, 0.04),
  p('Patata agria', 'Saco 25 kg', 25, 'kg', 19.5, 0.04),
  p('Cebolla', 'Malla 5 kg', 5, 'kg', 4.6, 0.04),
  p('Limón', null, 1, 'kg', 1.75, 0.04),
  p('Pimiento verde', null, 1, 'kg', 2.1, 0.04),
  p('Leche entera', 'Brik 1 l', 1, 'l', 0.92, 0.04),
  p('Nata para cocinar', 'Brik 1 l', 1000, 'ml', 3.4, 0.1),
  p('Aceite de oliva', 'Garrafa 5 l', 5, 'l', 31.5, 0.04),
  p('Aceite de girasol', 'Garrafa 5 l', 5, 'l', 8.9, 0.1),
  p('Harina de trigo', 'Saco 25 kg', 25, 'kg', 17.2, 0.04),
  p('Arroz bomba', 'Saco 5 kg', 5, 'kg', 13.4, 0.04),
  p('Azúcar', 'Paquete 1 kg', 1, 'kg', 1.05, 0.1),
  p('Huevos', 'Caja 180', 180, 'ud', 32.4, 0.04),
  p('Queso curado', null, 1, 'kg', 12.9, 0.04, { pesoVariable: true }),
  p('Mantequilla', 'Paquete 1 kg', 1000, 'g', 8.2, 0.1),
  p('Pan de hamburguesa', 'Caja 48', 48, 'ud', 14.6, 0.1),
  p('Servilletas', 'Caja 40 paquetes', 40, 'ud', 21.6, 0.21),
  p('Lavavajillas', 'Garrafa 10 l', 10, 'l', 16.8, 0.21),
  p('Lejía', 'Garrafa 5 l', 5, 'l', 3.1, 0.21),
  p('Papel de cocina', 'Pack 6', 6, 'ud', 11.9, 0.21),
  p('Bolsas de basura', 'Caja 100', 100, 'ud', 13.5, 0.21),
];

/**
 * El NIF, el teléfono y el correo de cada proveedor, **inventados y que no pueden ser de nadie**:
 * NIF de la provincia 00, que no existe (con su control bien, como uno de verdad); teléfonos que
 * empiezan por 555, que no se dan; y correos `.example`, un dominio reservado. Salen siempre
 * iguales del nombre.
 */
/** Le pone el control que le toca a un CIF de ocho caracteres. */
function elNifDe(ocho: string): string {
  for (let d = 0; d < 10; d += 1)
    if (comoEsElNif(`${ocho}${String(d)}`).valido) return `${ocho}${String(d)}`;
  throw new Error(`Sin control para ${ocho}`);
}

export function losDatosDe(proveedor: string): {
  readonly nif: string;
  readonly telefono: string;
  readonly correo: string;
} {
  let h = 7;
  for (const c of proveedor) h = (h * 31 + c.charCodeAt(0)) % 1_000_000;
  const seis = String(h).padStart(6, '0');
  const letra = /S\.?A\.?$/i.test(proveedor.trim()) ? 'A' : 'B';
  const nombre = proveedor
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/,?\s*s\.?[al]\.?$/i, '')
    .replace(/[^a-z]+/g, '-')
    .replace(/^-|-$/g, '');
  return {
    nif: elNifDe(`${letra}00${seis.slice(0, 5)}`),
    telefono: `555 ${seis.slice(0, 2)} ${seis.slice(2, 4)} ${seis.slice(4)}`,
    correo: `pedidos@${nombre}.example`,
  };
}

/** Una línea del papel, y lo que es. */
export interface LineaDelPapel {
  readonly t: string;
  readonly c: string;
  readonly u?: string;
  readonly b?: string;
  readonly p?: string;
  readonly d?: string;
  /** Si no se dice, sale de la cuenta. */
  readonly i?: string;
  readonly iva: number;
  readonly lote?: string;
  readonly cad?: string;
  /** Tu producto. Nulo: no lo tienes. */
  readonly pr: string | null;
  /** Lo que entra en el almacén, en la unidad en que se guarda. Nulo: no se puede saber. */
  readonly uso: number | null;
  readonly aMano?: string;
}

export interface Papel {
  readonly clave: string;
  readonly que: string;
  readonly tipo: 'albaran' | 'factura' | 'tique' | 'otro';
  readonly proveedor: string;
  readonly numero: string;
  readonly fecha: string;
  readonly lineas: readonly LineaDelPapel[];
  readonly cargos?: readonly { readonly t: string; readonly i: string }[];
  readonly conIva?: boolean;
  readonly sinImportes?: boolean;
  readonly sinCuadro?: boolean;
  /** Qué líneas van en cada hoja, si hay más de una: [desde, hasta). */
  readonly hojas?: readonly (readonly [number, number])[];
  /** Cuántas hojas dice el papel que son. */
  readonly dicenSer?: number;
  readonly letra?: 'normal' | 'maquina' | 'mano' | 'estrecha' | 'pequena';
  readonly foto: {
    readonly gira?: number;
    readonly inclina?: number;
    readonly luz?: number;
    readonly borroso?: number;
    readonly arrugas?: number;
    readonly sombra?: boolean;
    /** Qué parte del ancho de la foto ocupa el papel. */
    readonly ocupa?: number;
  };
}

const VARIAS: readonly LineaDelPapel[] = [
  {
    t: 'ACEITE OLIVA V.E. GARRAFA 5L',
    c: '4',
    u: 'UD',
    p: '32,450',
    iva: 4,
    pr: 'Aceite de oliva',
    uso: 20,
  },
  {
    t: 'ACEITE GIRASOL GARRAFA 5L',
    c: '6',
    u: 'UD',
    p: '8,950',
    iva: 10,
    pr: 'Aceite de girasol',
    uso: 30,
  },
  {
    t: 'HARINA TRIGO SACO 25KG',
    c: '2',
    u: 'SC',
    p: '17,400',
    iva: 4,
    pr: 'Harina de trigo',
    uso: 50,
  },
  { t: 'ARROZ BOMBA SACO 5KG', c: '3', u: 'SC', p: '13,100', iva: 4, pr: 'Arroz bomba', uso: 15 },
  { t: 'AZUCAR PAQUETE 1KG', c: '10', u: 'PQ', p: '1,080', iva: 10, pr: 'Azúcar', uso: 10 },
  { t: 'LECHE ENTERA BRIK 1L', c: '24', u: 'UD', p: '0,905', iva: 4, pr: 'Leche entera', uso: 24 },
  {
    t: 'NATA COCINAR 18% BRIK 1L',
    c: '12',
    u: 'UD',
    p: '3,380',
    iva: 10,
    pr: 'Nata para cocinar',
    uso: 12000,
  },
  {
    t: 'MANTEQUILLA SIN SAL 1KG',
    c: '3',
    u: 'PQ',
    p: '8,350',
    iva: 10,
    pr: 'Mantequilla',
    uso: 3000,
  },
  { t: 'HUEVOS FRESCOS M C/180', c: '1', u: 'CJ', p: '33,200', iva: 4, pr: 'Huevos', uso: 180 },
  {
    t: 'PAN HAMBURGUESA C/48',
    c: '2',
    u: 'CJ',
    p: '14,900',
    iva: 10,
    pr: 'Pan de hamburguesa',
    uso: 96,
  },
  { t: 'SERVILLETA 30X30 C/40', c: '1', u: 'CJ', p: '21,900', iva: 21, pr: 'Servilletas', uso: 40 },
  {
    t: 'LAVAVAJILLAS MAQUINA 10L',
    c: '2',
    u: 'GFA',
    p: '16,500',
    iva: 21,
    pr: 'Lavavajillas',
    uso: 20,
  },
  { t: 'LEJIA GARRAFA 5L', c: '4', u: 'GFA', p: '3,150', iva: 21, pr: 'Lejía', uso: 20 },
  {
    t: 'PAPEL COCINA PACK 6',
    c: '2',
    u: 'PK',
    p: '12,100',
    iva: 21,
    pr: 'Papel de cocina',
    uso: 12,
  },
  {
    t: 'BOLSA BASURA 85X105 C/100',
    c: '1',
    u: 'CJ',
    p: '13,750',
    iva: 21,
    pr: 'Bolsas de basura',
    uso: 100,
  },
  {
    t: 'GUANTE NITRILO NEGRO T/M C/100',
    c: '5',
    u: 'CJ',
    p: '4,850',
    iva: 21,
    pr: null,
    uso: null,
  },
  { t: 'FILM TRANSPARENTE 30CM 300M', c: '2', u: 'UD', p: '7,650', iva: 21, pr: null, uso: null },
  { t: 'TOMATE PERA CAJA 6KG', c: '3', u: 'CJ', p: '9,800', iva: 4, pr: 'Tomate pera', uso: 18 },
  { t: 'CEBOLLA MALLA 5KG', c: '4', u: 'ML', p: '4,650', iva: 4, pr: 'Cebolla', uso: 20 },
  {
    t: 'PATATA AGRIA SACO 25KG',
    c: '3',
    u: 'SC',
    p: '19,900',
    iva: 4,
    pr: 'Patata agria',
    uso: 75,
  },
  {
    t: 'AGUA MINERAL 24X50CL PET',
    c: '5',
    u: 'CJ',
    p: '6,150',
    iva: 10,
    pr: 'Agua mineral',
    uso: 120,
  },
  { t: 'TONICA 24X20CL', c: '2', u: 'CJ', p: '15,300', iva: 21, pr: 'Tónica', uso: 48 },
];

export const PAPELES: readonly Papel[] = [
  {
    clave: 'bebidas',
    que: 'Distribuidor de bebidas, con descuentos por línea',
    tipo: 'albaran',
    proveedor: 'Bebidas del Puerto Inventado, S.L.',
    numero: 'A-26/004512',
    fecha: '18/12/2026',
    lineas: [
      {
        t: 'CERVEZA ESPECIAL 24X33CL',
        c: '8',
        u: 'CJ',
        p: '20,50',
        d: '10',
        iva: 21,
        pr: 'Cerveza especial',
        uso: 192,
      },
      {
        t: 'CERVEZA SIN ALCOHOL 24X33CL',
        c: '3',
        u: 'CJ',
        p: '18,90',
        d: '10',
        iva: 21,
        pr: 'Cerveza sin alcohol',
        uso: 72,
      },
      {
        t: 'REFRESCO COLA 24X35CL',
        c: '6',
        u: 'CJ',
        p: '14,85',
        iva: 21,
        pr: 'Refresco de cola',
        uso: 144,
      },
      { t: 'TONICA 24X20CL', c: '2', u: 'CJ', p: '15,30', iva: 21, pr: 'Tónica', uso: 48 },
      {
        t: 'AGUA MINERAL 24X50CL',
        c: '10',
        u: 'CJ',
        p: '6,05',
        iva: 10,
        pr: 'Agua mineral',
        uso: 240,
      },
      {
        t: 'VINO TTO CRIANZA D.O. CAJA 6',
        c: '4',
        u: 'CJ',
        p: '36,00',
        d: '5',
        iva: 21,
        pr: 'Vino tinto crianza',
        uso: 24,
      },
    ],
    cargos: [{ t: 'ENVASES RETORNABLES', i: '12,60' }],
    foto: { gira: -2, luz: 0.95, sombra: true },
  },
  {
    clave: 'pescado',
    que: 'Pescadería, al peso, con lotes y caducidades; torcido',
    tipo: 'albaran',
    proveedor: 'Pescados Norte Imaginario, S.A.',
    numero: '2231',
    fecha: '19/12/2026',
    lineas: [
      {
        t: 'LUBINA 4/6 ESTERO',
        c: '10,240',
        u: 'KG',
        p: '15,20',
        iva: 10,
        lote: 'L26-3381',
        cad: '23/12/26',
        pr: 'Lubina',
        uso: 10.24,
      },
      {
        t: 'CALAMAR LIMPIO BOLSA 1K',
        c: '4,000',
        u: 'KG',
        p: '9,40',
        iva: 10,
        lote: 'C-11908',
        cad: '15/06/27',
        pr: 'Calamar',
        uso: 4,
      },
      {
        t: 'GAMBON 20/30 CJ 2KG',
        c: '3',
        u: 'CJ',
        p: '31,80',
        iva: 10,
        lote: 'GB7741',
        cad: '30/09/27',
        pr: 'Gambón',
        uso: 6,
      },
      {
        t: 'MEJILLON MALLA 2KG',
        c: '3',
        u: 'MLL',
        p: '7,20',
        iva: 10,
        lote: 'MJ-0619',
        cad: '22/12/26',
        pr: 'Mejillón',
        uso: 6,
      },
      {
        t: 'MERLUZA PINCHO S/C',
        c: '6,735',
        u: 'KG',
        p: '12,10',
        iva: 10,
        lote: 'L26-3390',
        cad: '22/12/26',
        pr: 'Merluza',
        uso: 6.735,
      },
    ],
    letra: 'maquina',
    foto: { gira: 5, inclina: 10, luz: 0.9 },
  },
  {
    clave: 'carne',
    que: 'Carnicería que escribe con punto («1.250» es kilo y cuarto); arrugado',
    tipo: 'albaran',
    proveedor: 'Carnes La Dehesa de Mentira',
    numero: '000871',
    fecha: '17-12-26',
    lineas: [
      {
        t: 'SOLOMILLO CERDO',
        c: '5.420',
        u: 'Kg',
        p: '7.10',
        iva: 10,
        lote: '261217A',
        pr: 'Solomillo de cerdo',
        uso: 5.42,
      },
      {
        t: 'SECRETO IBERICO',
        c: '1.250',
        u: 'Kg',
        p: '14.60',
        iva: 10,
        lote: '261217B',
        pr: 'Secreto ibérico',
        uso: 1.25,
      },
      {
        t: 'CARNE PICADA MIXTA',
        c: '3.000',
        u: 'Kg',
        p: '6.50',
        iva: 10,
        lote: '261217C',
        pr: 'Carne picada mixta',
        uso: 3,
      },
      {
        t: 'PECHUGA POLLO LIMPIA',
        c: '8.145',
        u: 'Kg',
        p: '5.95',
        iva: 10,
        lote: '261216F',
        pr: 'Pechuga de pollo',
        uso: 8.145,
      },
      {
        t: 'CHORIZO FRESCO',
        c: '2.310',
        u: 'Kg',
        p: '7.40',
        iva: 10,
        lote: '261215K',
        pr: 'Chorizo fresco',
        uso: 2.31,
      },
    ],
    letra: 'maquina',
    foto: { gira: 1, arrugas: 1, luz: 0.95 },
  },
  {
    clave: 'fruta',
    que: 'Frutería, a mano y oscuro, con bultos y kilos',
    tipo: 'albaran',
    proveedor: 'Frutas Vega Ficticia',
    numero: '341',
    fecha: '20/12/26',
    lineas: [
      { t: 'Tomate pera', b: '4', c: '24', u: 'kg', p: '1,60', iva: 4, pr: 'Tomate pera', uso: 24 },
      { t: 'Lechuga', b: '1', c: '12', u: 'ud', p: '0,85', iva: 4, pr: 'Lechuga', uso: 12 },
      {
        t: 'Patata agria',
        b: '2',
        c: '50',
        u: 'kg',
        p: '0,78',
        iva: 4,
        pr: 'Patata agria',
        uso: 50,
      },
      { t: 'Cebolla', b: '3', c: '15', u: 'kg', p: '0,92', iva: 4, pr: 'Cebolla', uso: 15 },
      { t: 'Limón', b: '1', c: '7,5', u: 'kg', p: '1,75', iva: 4, pr: 'Limón', uso: 7.5 },
      {
        t: 'Pimiento verde',
        b: '1',
        c: '4,8',
        u: 'kg',
        p: '2,10',
        iva: 4,
        pr: 'Pimiento verde',
        uso: 4.8,
      },
    ],
    letra: 'mano',
    foto: { gira: -3, luz: 0.45, sombra: true },
  },
  {
    clave: 'tique',
    que: 'Tique de supermercado, con el IVA dentro y por letras; desvaído',
    tipo: 'tique',
    proveedor: 'SUPERMERCADOS DE EJEMPLO S.A.',
    numero: '3312-014-558210',
    fecha: '20/12/2026',
    lineas: [
      { t: 'LECHE ENTERA 1L', c: '6', p: '0,95', iva: 4, pr: 'Leche entera', uso: 6 },
      { t: 'AZUCAR 1KG', c: '2', p: '1,19', iva: 10, pr: 'Azúcar', uso: 2 },
      { t: 'LECHUGA', c: '3', p: '0,89', iva: 4, pr: 'Lechuga', uso: 3 },
      { t: 'ACEITE GIRASOL 5L', c: '1', p: '9,75', iva: 10, pr: 'Aceite de girasol', uso: 5 },
      { t: 'LEJIA 5L', c: '1', p: '3,85', iva: 21, pr: 'Lejía', uso: 5 },
      { t: 'PILAS AA 4UD', c: '1', p: '4,50', iva: 21, pr: null, uso: null },
    ],
    conIva: true,
    letra: 'estrecha',
    foto: { gira: 3, luz: 1.05, ocupa: 0.5 },
  },
  {
    clave: 'sin-importes',
    que: 'Albarán de transporte, sin precios ni importes',
    tipo: 'albaran',
    proveedor: 'Distribuciones Nadie, S.L.',
    numero: 'AT-9981',
    fecha: '16/12/2026',
    lineas: [
      { t: 'HARINA TRIGO SACO 25KG', c: '2', u: 'SC', iva: 4, pr: 'Harina de trigo', uso: 50 },
      { t: 'ARROZ BOMBA SACO 5KG', c: '4', u: 'SC', iva: 4, pr: 'Arroz bomba', uso: 20 },
      { t: 'HUEVOS FRESCOS L C/180', c: '1', u: 'CJ', iva: 4, pr: 'Huevos', uso: 180 },
      { t: 'ACEITE OLIVA GARRAFA 5L', c: '6', u: 'UD', iva: 4, pr: 'Aceite de oliva', uso: 30 },
    ],
    sinImportes: true,
    foto: { gira: 1, luz: 0.9 },
  },
  {
    clave: 'tres-hojas',
    que: 'Tres hojas, 22 líneas y tres tipos de IVA',
    tipo: 'albaran',
    proveedor: 'Cash Hostelero Inexistente, S.A.',
    numero: '26-118834',
    fecha: '15/12/2026',
    lineas: VARIAS,
    cargos: [{ t: 'PORTES', i: '9,00' }],
    hojas: [
      [0, 8],
      [8, 16],
      [16, 22],
    ],
    dicenSer: 3,
    foto: { gira: -1, luz: 0.92, sombra: true },
  },
  {
    clave: 'falta-una-hoja',
    que: 'El mismo papel, sin la hoja de en medio',
    tipo: 'albaran',
    proveedor: 'Cash Hostelero Inexistente, S.A.',
    numero: '26-118834',
    fecha: '15/12/2026',
    lineas: VARIAS,
    cargos: [{ t: 'PORTES', i: '9,00' }],
    hojas: [
      [0, 8],
      [16, 22],
    ],
    dicenSer: 3,
    foto: { gira: 2, luz: 0.92 },
  },
  {
    clave: 'se-pisan',
    que: 'Dos fotos que se pisan: tres líneas salen en las dos',
    tipo: 'albaran',
    proveedor: 'Cash Hostelero Inexistente, S.A.',
    numero: '26-118901',
    fecha: '18/12/2026',
    lineas: VARIAS.slice(0, 13),
    hojas: [
      [0, 8],
      [5, 13],
    ],
    foto: { gira: 1, luz: 0.95 },
  },
  {
    clave: 'dudoso',
    que: 'Lo que hay que preguntar: «12 UD» de una caja, la otra unidad, el nombre que no basta',
    tipo: 'albaran',
    proveedor: 'Todo Hostelería Supuesta',
    numero: 'V/2207',
    fecha: '14/12/2026',
    lineas: [
      {
        t: 'VINO TINTO CRIANZA',
        c: '12',
        u: 'UD',
        p: '5,60',
        iva: 21,
        pr: 'Vino tinto crianza',
        uso: 12,
      },
      {
        t: 'VINO BLANCO VERDEJO',
        c: '2',
        u: 'UD',
        p: '26,40',
        iva: 21,
        pr: 'Vino blanco verdejo',
        uso: 12,
      },
      { t: 'TOMATE FRITO CASERO 3KG', c: '4', u: 'UD', p: '6,20', iva: 10, pr: null, uso: null },
      { t: 'ACEITE DE ORUJO 5L', c: '2', u: 'UD', p: '11,40', iva: 10, pr: null, uso: null },
      {
        t: 'MANTEQUILLA BARRA 250G',
        c: '8',
        u: 'UD',
        p: '2,15',
        iva: 10,
        pr: 'Mantequilla',
        uso: 2000,
      },
      {
        t: 'CERVEZA ESPECIAL TERCIO',
        c: '48',
        u: 'UD',
        p: '0,80',
        iva: 21,
        pr: 'Cerveza especial',
        uso: 48,
      },
    ],
    foto: { gira: -1, luz: 1 },
  },
  {
    clave: 'a-mano',
    que: 'Cantidades tachadas y corregidas a mano',
    tipo: 'albaran',
    proveedor: 'Bebidas del Puerto Inventado, S.L.',
    numero: 'A-26/004533',
    fecha: '19/12/2026',
    lineas: [
      {
        t: 'CERVEZA ESPECIAL 24X33CL',
        c: '8',
        u: 'CJ',
        p: '18,45',
        iva: 21,
        pr: 'Cerveza especial',
        uso: 144,
        aMano: '6',
      },
      {
        t: 'REFRESCO COLA 24X35CL',
        c: '4',
        u: 'CJ',
        p: '14,85',
        iva: 21,
        pr: 'Refresco de cola',
        uso: 96,
      },
      {
        t: 'AGUA MINERAL 24X50CL',
        c: '10',
        u: 'CJ',
        p: '6,05',
        iva: 10,
        pr: 'Agua mineral',
        uso: 240,
      },
    ],
    foto: { gira: 2, luz: 0.9 },
  },
  {
    clave: 'borroso',
    que: 'Movido y con la letra pequeña',
    tipo: 'albaran',
    proveedor: 'Pescados Norte Imaginario, S.A.',
    numero: '2198',
    fecha: '12/12/2026',
    lineas: [
      {
        t: 'LUBINA 4/6 ESTERO',
        c: '8,365',
        u: 'KG',
        p: '14,80',
        iva: 10,
        lote: 'L26-3102',
        cad: '16/12/26',
        pr: 'Lubina',
        uso: 8.365,
      },
      {
        t: 'CALAMAR LIMPIO BOLSA 1K',
        c: '6,000',
        u: 'KG',
        p: '9,35',
        iva: 10,
        lote: 'C-11860',
        cad: '10/06/27',
        pr: 'Calamar',
        uso: 6,
      },
      {
        t: 'MERLUZA PINCHO S/C',
        c: '5,180',
        u: 'KG',
        p: '11,90',
        iva: 10,
        lote: 'L26-3113',
        cad: '15/12/26',
        pr: 'Merluza',
        uso: 5.18,
      },
      {
        t: 'MEJILLON MALLA 2KG',
        c: '5',
        u: 'MLL',
        p: '7,20',
        iva: 10,
        lote: 'MJ-0588',
        cad: '15/12/26',
        pr: 'Mejillón',
        uso: 10,
      },
    ],
    letra: 'maquina',
    foto: { gira: -4, inclina: 8, luz: 0.8, borroso: 1.5, ocupa: 0.7 },
  },
  {
    clave: 'abono',
    que: 'Con una devolución y un producto sin cargo',
    tipo: 'factura',
    proveedor: 'Bebidas del Puerto Inventado, S.L.',
    numero: 'F26-00781',
    fecha: '20/12/2026',
    lineas: [
      {
        t: 'CERVEZA ESPECIAL 24X33CL',
        c: '10',
        u: 'CJ',
        p: '18,45',
        iva: 21,
        pr: 'Cerveza especial',
        uso: 240,
      },
      {
        t: 'CERVEZA ESPECIAL 24X33CL PROMO',
        c: '1',
        u: 'CJ',
        p: '0,00',
        i: '0,00',
        iva: 21,
        pr: 'Cerveza especial',
        uso: 24,
      },
      { t: 'TONICA 24X20CL', c: '-2', u: 'CJ', p: '15,30', iva: 21, pr: 'Tónica', uso: null },
      {
        t: 'VINO TTO CRIANZA D.O. CAJA 6',
        c: '5',
        u: 'CJ',
        p: '36,00',
        d: '10+5',
        iva: 21,
        pr: 'Vino tinto crianza',
        uso: 30,
      },
    ],
    cargos: [{ t: 'DTO. PRONTO PAGO', i: '-6,50' }],
    foto: { gira: 1, luz: 0.95 },
  },
  {
    clave: 'se-equivoca-el',
    que: 'El proveedor se equivoca: una línea que no da la cuenta',
    tipo: 'albaran',
    proveedor: 'Frutas Vega Ficticia',
    numero: '355',
    fecha: '20/12/2026',
    lineas: [
      { t: 'TOMATE PERA', c: '18', u: 'KG', p: '1,60', iva: 4, pr: 'Tomate pera', uso: 18 },
      { t: 'LIMON', c: '6', u: 'KG', p: '1,75', i: '15,00', iva: 4, pr: 'Limón', uso: 6 },
      { t: 'CEBOLLA', c: '10', u: 'KG', p: '0,95', iva: 4, pr: 'Cebolla', uso: 10 },
    ],
    foto: { gira: 2, luz: 0.95 },
  },
  {
    clave: 'girado',
    que: 'La foto, de lado',
    tipo: 'albaran',
    proveedor: 'Bebidas del Puerto Inventado, S.L.',
    numero: 'A-26/004560',
    fecha: '20/12/2026',
    lineas: [
      {
        t: 'CERVEZA ESPECIAL 24X33CL',
        c: '7',
        u: 'CJ',
        p: '18,45',
        iva: 21,
        pr: 'Cerveza especial',
        uso: 168,
      },
      {
        t: 'CERVEZA SIN ALCOHOL 24X33CL',
        c: '1',
        u: 'CJ',
        p: '17,01',
        iva: 21,
        pr: 'Cerveza sin alcohol',
        uso: 24,
      },
      { t: 'TONICA 24X20CL', c: '3', u: 'CJ', p: '15,30', iva: 21, pr: 'Tónica', uso: 72 },
      {
        t: 'AGUA MINERAL 24X50CL',
        c: '6',
        u: 'CJ',
        p: '6,05',
        iva: 10,
        pr: 'Agua mineral',
        uso: 144,
      },
    ],
    foto: { gira: 90, luz: 0.95 },
  },
  {
    clave: 'denso',
    que: 'Un folio lleno, con letra de 7 puntos y columnas apretadas',
    tipo: 'albaran',
    proveedor: 'Cash Hostelero Inexistente, S.A.',
    numero: '26-119207',
    fecha: '19/12/2026',
    lineas: [
      ...VARIAS.map((l, i) => ({
        ...l,
        lote: `L${String(26118 + i * 37)}`,
        cad: `${String(10 + (i % 18))}/0${String(1 + (i % 9))}/27`,
      })),
      {
        t: 'CERVEZA ESPECIAL 24X33CL',
        c: '9',
        u: 'CJ',
        p: '18,450',
        d: '3',
        iva: 21,
        lote: 'L88120',
        cad: '11/08/27',
        pr: 'Cerveza especial',
        uso: 216,
      },
      {
        t: 'CERVEZA SIN ALCOHOL 24X33CL',
        c: '3',
        u: 'CJ',
        p: '17,010',
        d: '3',
        iva: 21,
        lote: 'L88133',
        cad: '18/08/27',
        pr: 'Cerveza sin alcohol',
        uso: 72,
      },
      {
        t: 'REFRESCO COLA 24X35CL',
        c: '8',
        u: 'CJ',
        p: '14,850',
        iva: 21,
        lote: 'L60931',
        cad: '06/09/27',
        pr: 'Refresco de cola',
        uso: 192,
      },
      {
        t: 'VINO TTO CRIANZA D.O. CAJA 6',
        c: '6',
        u: 'CJ',
        p: '34,200',
        d: '5',
        iva: 21,
        lote: 'L2209',
        pr: 'Vino tinto crianza',
        uso: 36,
      },
      {
        t: 'VINO BCO VERDEJO CAJA 6',
        c: '5',
        u: 'CJ',
        p: '26,400',
        iva: 21,
        lote: 'L2514',
        pr: 'Vino blanco verdejo',
        uso: 30,
      },
      {
        t: 'CARNE PICADA MIXTA',
        c: '6,385',
        u: 'KG',
        p: '6,500',
        iva: 10,
        lote: 'L38016',
        cad: '22/12/26',
        pr: 'Carne picada mixta',
        uso: 6.385,
      },
      {
        t: 'PECHUGA POLLO LIMPIA',
        c: '9,860',
        u: 'KG',
        p: '5,950',
        iva: 10,
        lote: 'L38096',
        cad: '23/12/26',
        pr: 'Pechuga de pollo',
        uso: 9.86,
      },
      {
        t: 'QUESO CURADO OVEJA',
        c: '3,068',
        u: 'KG',
        p: '13,150',
        iva: 4,
        lote: 'L80386',
        cad: '08/06/27',
        pr: 'Queso curado',
        uso: 3.068,
      },
      {
        t: 'CALAMAR LIMPIO BOLSA 1K',
        c: '8,000',
        u: 'KG',
        p: '9,400',
        iva: 10,
        lote: 'L11908',
        cad: '15/06/27',
        pr: 'Calamar',
        uso: 8,
      },
      {
        t: 'GAMBON 20/30 CJ 2KG',
        c: '5',
        u: 'CJ',
        p: '31,800',
        iva: 10,
        lote: 'L77418',
        cad: '30/09/27',
        pr: 'Gambón',
        uso: 10,
      },
    ],
    letra: 'pequena',
    foto: { gira: 1.5, inclina: 5, luz: 0.85, borroso: 0.35, sombra: true },
  },
  {
    clave: 'no-es',
    que: 'No es un albarán: la carta de un bar',
    tipo: 'otro',
    proveedor: '',
    numero: '',
    fecha: '',
    lineas: [],
    foto: { gira: 1, luz: 1 },
  },
];

/** «12,60» → 12.6. Solo para dibujar y corregir la tanda. */
export function deLetra(escrito: string): number {
  return Number(/,/.test(escrito) ? escrito.replaceAll('.', '').replace(',', '.') : escrito);
}

/** El importe de una línea, como lo imprime el proveedor. */
export function elImporte(l: LineaDelPapel): number {
  if (l.i !== undefined) return deLetra(l.i);
  if (l.p === undefined) return 0;
  const queda = (l.d ?? '')
    .split('+')
    .filter(Boolean)
    .reduce((q, d) => q * (1 - deLetra(d) / 100), 1);
  // Con la cantidad de antes de tacharla: es lo que imprimió la máquina.
  return Number((deLetra(l.c) * deLetra(l.p) * queda + 1e-9).toFixed(2));
}
